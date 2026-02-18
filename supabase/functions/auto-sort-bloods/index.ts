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
    const { test_names, overrides } = await req.json();

    if (!test_names || !Array.isArray(test_names) || test_names.length === 0) {
      return new Response(JSON.stringify({ error: "No test names provided" }), {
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
            content: `You are a clinical laboratory data organizer. Given a list of blood test names from a patient's record, do two things:

1. MERGE DUPLICATES: Identify tests that are the same but named differently (e.g. "Plt" and "Platelets", "Cr" and "Creatinine", "Bili" and "Bilirubin", "Hb" and "Haemoglobin"). For each duplicate pair, pick the standard full clinical name as the canonical name.

CRITICAL NAME EQUIVALENCES — these MUST always be merged into a single canonical name:
- "WBC", "White Blood Count", "White Cell Count", "WCC", "Leukocytes", "Leucocytes", "White Blood Cells", "Total WBC" → canonical name: "WBC"

2. GROUP INTO CATEGORIES: Assign each unique test to exactly one clinical category. Use these standard categories:
- "CBC" (Full blood count: WBC, Hb, Plt, MCV, MCH, MCHC, RCC, Hct, RDW, MPV, Neutrophils, Lymphocytes, Monocytes, Eosinophils, Basophils, Reticulocytes)
- "Renal Profile" (Na, K, Urea, Creatinine, eGFR, Cl, CO2, Bicarbonate)
- "Liver Profile" (ALT, AST, ALP, GGT, Bilirubin, Albumin, Total Protein, Direct Bilirubin, Conjugated Bilirubin)
- "Bone Profile" (Calcium, Adj Ca, Phosphate, Magnesium, Vitamin D, PTH)
- "Inflammatory Markers" (CRP, ESR, PCT, Procalcitonin, Ferritin)
- "Coagulation" (INR, PT, APTT, Fibrinogen, D-dimer)
- "Thyroid" (TSH, Free T4, Free T3, T4, T3)
- "Iron Studies" (Iron, Ferritin, TIBC, Transferrin, Transferrin Saturation)
- "Cardiac" (Troponin, BNP, NT-proBNP, CK, CK-MB, LDH)
- "Diabetes" (HbA1c, Glucose, Fructosamine, C-peptide, Insulin)
- "Other" (anything that doesn't fit above)

IMPORTANT - USER OVERRIDES: The user has manually assigned certain tests to specific groups. You MUST respect these assignments exactly. Here are the user's overrides (test_name -> group_name):
${overrides && Object.keys(overrides).length > 0 ? JSON.stringify(overrides) : "None"}
These overrides take priority over your default categorization. Place each overridden test in exactly the group the user specified.

Return JSON:
{
  "renames": { "old_name": "new_canonical_name", ... },
  "groups": { "Category Name": ["test1", "test2", ...], ... }
}

Rules:
- Only include renames where old_name != new_canonical_name
- Use the CANONICAL name (after renaming) in the groups
- Every test must appear in exactly one group
- Empty groups should be omitted
- Return ONLY valid JSON, no markdown`,
          },
          {
            role: "user",
            content: `Here are the test names: ${JSON.stringify(test_names)}`,
          },
        ],
        temperature: 0,
        max_tokens: 4096,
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
      return new Response(JSON.stringify({ error: "Could not parse AI response", raw: content }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const parsed = JSON.parse(jsonMatch[0]);

    return new Response(JSON.stringify({
      renames: parsed.renames || {},
      groups: parsed.groups || {},
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error:", error.message);
    return new Response(
      JSON.stringify({ error: error.message || "Failed to auto-sort" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
