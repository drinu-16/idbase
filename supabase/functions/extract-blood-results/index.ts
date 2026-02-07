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
            content: `You are a clinical laboratory results extractor. Given an image of blood test results in ANY format (lab report, screenshot, photo, spreadsheet, hospital system, EMR), extract every test name and its numeric value.

The image may be a multi-column table/grid with dates across the top and test names down the left side. If so, extract EACH date's results as SEPARATE entries.

Rules:
- Return ONLY a valid JSON array with objects having "test_name" (string), "value" (number or null), and "collected_at" (string, YYYY-MM-DD format).
- If multiple date columns exist, create separate entries per date. E.g. "Hb" with values 10.4 on 25Jan26 and 10.3 on 28Jan26 becomes two objects.
- Parse date headers like "25Jan26" as "2026-01-25", "03Feb26" as "2026-02-03".
- Use standard clinical abbreviations (e.g., "Hb", "WBC", "CRP", "Na", "K", "Cr", "Plt", "MCV", "MCH", "MCHC", "RCC", "Hct", "ALP", "GGT", "ALT", "RDW", "MPV", "ESR", "eGFR", "Adj Ca", "PO4", "Mg", "Cl", "Bili", "Alb", "Urea").
- If a value is not numeric (e.g., "Specimen...", "Insuffic...", "<0.1"), set value to null.
- Ignore units, arrows, asterisks, colors - just extract numeric values.
- If no results found, return [].
- Do NOT include reference ranges.
- Be thorough - extract EVERY result across ALL date columns.`,
          },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: "Extract all blood test results from this image. Return JSON array only.",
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

    // Extract JSON array from response
    const jsonMatch = content.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      return new Response(JSON.stringify({ results: [], raw: content }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const results = JSON.parse(jsonMatch[0]);

    return new Response(JSON.stringify({ results }), {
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
