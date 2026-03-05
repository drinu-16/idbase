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
    const { imageBase64, mimeType } = await req.json();

    if (!imageBase64) {
      return new Response(JSON.stringify({ error: "No image provided" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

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
            content: `You are a clinical data extractor. Given an image from a hospital/clinical system, extract ALL relevant data.

First, determine what type of clinical data is shown:
- "blood" = laboratory blood test results (FBC, U&E, LFT, CRP, etc.)
- "microbiology" = culture results, organisms, antibiotic sensitivities
- "notes" = clinical notes, ward round notes, discharge summaries, progress notes
- "radiology" = radiology/imaging reports (CT, MRI, X-ray, ultrasound)

Return a JSON object with this structure:
{
  "type": "blood" | "microbiology" | "notes" | "radiology",
  "blood_results": [...],
  "microbiology_results": [...],
  "notes_results": [...],
  "radiology_results": [...]
}

Only populate the array matching the detected type. Leave others as empty arrays.

=== BLOOD RESULTS ===
Array of { "test_name": string, "value": number|null, "collected_at": "YYYY-MM-DD", "range_low": number|null, "range_high": number|null }
- Multi-column tables with dates across top: create separate entries per date.
- Parse dates like "25Jan26" as "2026-01-25".
- Use clinical abbreviations: Hb, WBC, CRP, Na, K, Cr, Plt, MCV, MCH, MCHC, RCC, Hct, ALP, GGT, ALT, RDW, MPV, ESR, eGFR, Adj Ca, PO4, Mg, Cl, Bili, Alb, Urea.
- CRITICAL NAME NORMALISATION: Always use "WBC" regardless of how it appears — "White Blood Count", "White Cell Count", "WCC", "Leukocytes", "Leucocytes", "White Blood Cells", "Total WBC" must ALL be stored as "WBC".
- Non-numeric values → null. Ignore units/arrows/asterisks.
- IMPORTANT: Extract reference ranges when shown (e.g. "3.5-5.0", "(135-145)", "Normal: 0-6"). Put the low end in range_low, high end in range_high. If only one bound is shown (e.g. "<6"), use null for the missing bound. If no range is visible, use null for both.

=== MICROBIOLOGY ===
Array of {
  "specimen_type": string (e.g. "Blood", "Urine", "Sputum", "Wound swab", "CSF", "Respiratory Screen", "Nasal Swab"),
  "specimen_date": "YYYY-MM-DD",
  "status": "pending" | "preliminary" | "final" | "no growth",
  "notes": string (any extra info),
  "organisms": [
    {
      "name": string (e.g. "Staphylococcus aureus", "Escherichia coli"),
      "sensitivities": [
        { "antibiotic": string, "result": "S" | "I" | "R" }
      ]
    }
  ]
}
- For "Respiratory Screen" or PCR panel results: ALWAYS use specimen_type "Respiratory Screen" (never "Nasal Swab" or other collection method). Skip the paragraph listing which organisms the panel screens for. Only extract the actual result (e.g. "Not Detected", organism names if detected). Set status to "no growth" if "Not Detected", or "final" if organisms are found.
- "Nasal Swab" is the collection method, NOT the test type. Do not use it as specimen_type for respiratory screens.

=== NOTES ===
Array of { "content": string, "date": "YYYY-MM-DD" | null }
- Extract the full text content of each note.
- Preserve formatting, line breaks, and structure.

=== RADIOLOGY ===
Array of { "investigation_type": string, "date_performed": "YYYY-MM-DD" | null, "result": string, "reporting_doctor": string | null, "status": "normal" | "abnormal" }

IMPORTANT: Radiology reports may appear as free text in clinical notes. Look for patterns like:
- "Exam performed: Chest X-Ray of 04-FEB-2026: ..." → investigation_type="Chest X-Ray", date_performed="2026-02-04"
- "CT Head", "MRI Brain", "Ultrasound Abdomen", "CXR", "AXR", etc.
- "Reported by: Dr ..." → reporting_doctor
- "Normal" / "Abnormal" at the end → status
- The findings/report text → result
- Parse dates like "04-FEB-2026" as "2026-02-04".
If you detect radiology report text in what looks like notes, classify as type "radiology" and put them in radiology_results, NOT notes_results.

Return ONLY valid JSON. No markdown, no explanation.`,
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Extract all clinical data from this image. Return JSON only.",
              },
              {
                type: "image_url",
                image_url: {
                  url: `data:${mimeType || "image/png"};base64,${imageBase64}`,
                },
              },
            ],
          },
        ],
        temperature: 0,
        max_tokens: 16384,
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

    // Robust JSON extraction with truncation repair
    function repairAndParse(json: string): unknown {
      // Remove trailing incomplete entries (e.g. truncated object in array)
      let repaired = json
        .replace(/,\s*\{[^}]*$/g, "")  // remove last incomplete object in array
        .replace(/,\s*$/g, "")          // remove trailing comma
        .replace(/,\s*}/g, "}")
        .replace(/,\s*]/g, "]")
        .replace(/[\x00-\x1F\x7F]/g, "");

      let braces = 0, brackets = 0;
      for (const char of repaired) {
        if (char === '{') braces++;
        if (char === '}') braces--;
        if (char === '[') brackets++;
        if (char === ']') brackets--;
      }
      while (brackets > 0) { repaired += ']'; brackets--; }
      while (braces > 0) { repaired += '}'; braces--; }
      return JSON.parse(repaired);
    }

    function extractJson(raw: string): any {
      let cleaned = raw.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();
      const start = cleaned.search(/[\{\[]/);
      if (start === -1) return null;
      cleaned = cleaned.substring(start);

      try { return JSON.parse(cleaned); } catch (_e) { /* fall through */ }

      // Try repair
      try { return repairAndParse(cleaned); } catch (e2) {
        console.error("JSON repair failed:", e2);
        return null;
      }
    }

    const parsed = extractJson(content);
    if (!parsed) {
      return new Response(JSON.stringify({ type: "unknown", blood_results: [], microbiology_results: [], notes_results: [], radiology_results: [], raw: content }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Backward compat: if parsed is an array, treat as blood results
    if (Array.isArray(parsed)) {
      return new Response(JSON.stringify({ type: "blood", blood_results: parsed, microbiology_results: [], notes_results: [], radiology_results: [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({
      type: parsed.type || "unknown",
      blood_results: parsed.blood_results || [],
      microbiology_results: parsed.microbiology_results || [],
      notes_results: parsed.notes_results || [],
      radiology_results: parsed.radiology_results || [],
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error:", error.message);
    return new Response(
      JSON.stringify({ error: error.message || "Failed to extract results" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
