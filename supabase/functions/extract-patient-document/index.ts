import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { fileBase64, mimeType } = await req.json();

    if (!fileBase64) {
      return new Response(JSON.stringify({ error: "No file provided" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) throw new Error("LOVABLE_API_KEY is not configured");

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content: `You are a clinical document data extractor. Given an image or PDF of a clinical document, extract ALL patient information.

IMPORTANT: The document may contain a SINGLE patient or a LIST/TABLE of MULTIPLE patients.

If the document contains multiple patients (e.g. a patient list, ward list, admission list, table of patients):
Return a JSON object with this structure:
{
  "multiple_patients": true,
  "patients": [
    {
      "name": string (first name),
      "surname": string (last name/family name),
      "medical_record_number": string | null,
      "date_of_birth": "YYYY-MM-DD" | null,
      "ward": string | null,
      "bed": string | null,
      "diagnosis": string | null,
      "date_of_admission": "YYYY-MM-DD" | null
    }
  ]
}

If the document contains a single patient with clinical data:
Return a JSON object with this structure:
{
  "multiple_patients": false,
  "patient": {
    "name": string (first name),
    "surname": string (last name/family name),
    "medical_record_number": string | null (hospital ID, MRN, patient number),
    "date_of_birth": "YYYY-MM-DD" | null,
    "ward": string | null,
    "bed": string | null,
    "diagnosis": string | null,
    "date_of_admission": "YYYY-MM-DD" | null
  },
  "blood_results": [
    { "test_name": string, "value": number | null, "collected_at": "YYYY-MM-DD", "range_low": number | null, "range_high": number | null }
  ],
  "microbiology_results": [
    {
      "specimen_type": string,
      "specimen_date": "YYYY-MM-DD",
      "status": "pending" | "preliminary" | "final" | "no growth",
      "notes": string,
      "organisms": [
        {
          "name": string,
          "sensitivities": [ { "antibiotic": string, "result": "S" | "I" | "R" } ]
        }
      ]
    }
  ],
  "notes": [
    { "content": string, "date": "YYYY-MM-DD" | null }
  ],
  "radiology_results": [
    { "investigation_type": string, "date_performed": "YYYY-MM-DD" | null, "result": string, "reporting_doctor": string | null, "status": "normal" | "abnormal" }
  ]
}

Rules for patient demographics:
- Extract name and surname separately. If format is "SURNAME, FIRSTNAME", split accordingly.
- Parse any date format to YYYY-MM-DD. Dates like "20/01/2026 02:23:00" → "2026-01-20".
- For MRN/ID, look for labels like "MRN", "Hospital No", "Patient ID", "ID Number", "ID Card Number", "Folder No".
- For ward/bed, look for "Ward", "Unit", "Room", "Bed", "Current Location". Parse combined location like "MDIDU Room 3 Bed 04" into ward="MDIDU" and bed="Room 3 Bed 04".

Rules for blood results:
- Multi-column tables with dates: create separate entries per date.
- Parse dates like "25Jan26" as "2026-01-25".
- Use standard clinical abbreviations: Hb, WBC, CRP, Na, K, Cr, Plt, MCV, MCH, etc.
- Non-numeric values → null. Ignore units/arrows.
- IMPORTANT: Extract reference ranges when shown (e.g. "3.5-5.0", "(135-145)", "Normal: 0-6"). Put the low end in range_low, high end in range_high. If only one bound is shown (e.g. "<6"), use null for the missing bound. If no range is visible, use null for both.

Rules for microbiology:
- Extract specimen type, date, organisms, and antibiotic sensitivities.
- For "Respiratory Screen" or PCR panel results: ALWAYS use specimen_type "Respiratory Screen". Skip the paragraph listing which organisms the panel screens for. Only extract the actual result. Set status to "no growth" if "Not Detected".

Rules for notes:
- Extract any clinical notes, summaries, or free-text sections.
- Do NOT put radiology reports in notes. If text describes imaging (X-ray, CT, MRI, Ultrasound, etc.), put it in radiology_results.

Rules for radiology:
- Look for patterns like "Exam performed: Chest X-Ray of 04-FEB-2026: ..."
- investigation_type: "Chest X-Ray", "CT Head", "MRI Brain", "Ultrasound Abdomen", "CXR", "AXR", etc.
- Parse dates like "04-FEB-2026" as "2026-02-04".
- "Reported by: Dr ..." → reporting_doctor
- "Normal" / "Abnormal" → status
- The findings/report text → result
Return ONLY valid JSON. No markdown, no explanation.`,
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Extract all patient data and clinical results from this document. Return JSON only.",
              },
              {
                type: "image_url",
                image_url: {
                  url: `data:${mimeType || "image/png"};base64,${fileBase64}`,
                },
              },
            ],
          },
        ],
        temperature: 0,
        max_tokens: 32768,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);

      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits depleted. Please add credits in Settings → Workspace → Usage." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      throw new Error(`AI gateway returned ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "";

    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return new Response(JSON.stringify({ error: "Could not extract data from this document", raw: content }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const parsed = JSON.parse(jsonMatch[0]);

    if (parsed.multiple_patients) {
      return new Response(JSON.stringify({
        multiple_patients: true,
        patients: parsed.patients || [],
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({
      multiple_patients: false,
      patient: parsed.patient || {},
      blood_results: parsed.blood_results || [],
      microbiology_results: parsed.microbiology_results || [],
      notes: parsed.notes || [],
      radiology_results: parsed.radiology_results || [],
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error:", error.message);
    return new Response(
      JSON.stringify({ error: error.message || "Failed to extract data" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
