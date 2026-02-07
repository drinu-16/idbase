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
            content: `You are a clinical document data extractor. Given an image or PDF of a patient's clinical document (lab printout, discharge summary, admission form, etc.), extract ALL information.

Return a JSON object with this exact structure:
{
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
    { "test_name": string, "value": number | null, "collected_at": "YYYY-MM-DD" }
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
  ]
}

Rules for patient demographics:
- Extract name and surname separately. If only a full name is visible, put first word as name, rest as surname.
- Parse any date format to YYYY-MM-DD.
- For MRN/ID, look for labels like "MRN", "Hospital No", "Patient ID", "ID Number", "Folder No".
- For ward, look for "Ward", "Unit", "Department".
- For bed, look for "Bed", "Bed No".

Rules for blood results:
- Multi-column tables with dates: create separate entries per date.
- Parse dates like "25Jan26" as "2026-01-25".
- Use standard clinical abbreviations: Hb, WBC, CRP, Na, K, Cr, Plt, MCV, MCH, etc.
- Non-numeric values → null. Ignore units/arrows/reference ranges.

Rules for microbiology:
- Extract specimen type, date, organisms, and antibiotic sensitivities.
- For "Respiratory Screen" or PCR panel results: ALWAYS use specimen_type "Respiratory Screen" (never "Nasal Swab" or other collection method). Skip the paragraph listing which organisms the panel screens for. Only extract the actual result. Set status to "no growth" if "Not Detected".

Rules for notes:
- Extract any clinical notes, summaries, or free-text sections.

Only include sections where data is found. Empty arrays for sections with no data.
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

    return new Response(JSON.stringify({
      patient: parsed.patient || {},
      blood_results: parsed.blood_results || [],
      microbiology_results: parsed.microbiology_results || [],
      notes: parsed.notes || [],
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
