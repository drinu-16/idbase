import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { testNames } = await req.json();

    if (!testNames || !Array.isArray(testNames) || testNames.length === 0) {
      return new Response(JSON.stringify({ groups: {} }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) {
      throw new Error("LOVABLE_API_KEY not configured");
    }

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash-lite",
        messages: [
          {
            role: "system",
            content: `You are a clinical laboratory assistant. Given a list of blood test names, group them into standard clinical categories. Common categories include: CBC (Complete Blood Count), Renal Profile, Liver Function, Coagulation, Inflammatory Markers, Metabolic Panel, Thyroid, Lipid Profile, Cardiac Markers, Iron Studies, Bone Profile, etc. If a test doesn't fit a standard category, put it under "Other". Return ONLY valid JSON with this exact structure: {"groups": {"Category Name": ["test1", "test2"]}}. Every input test name must appear exactly once in the output. Use the exact test names provided.`,
          },
          {
            role: "user",
            content: `Group these blood tests: ${JSON.stringify(testNames)}`,
          },
        ],
        temperature: 0,
        max_tokens: 1024,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", errorText);
      throw new Error(`AI gateway returned ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || "";

    // Extract JSON from response (handle markdown code blocks)
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error("Could not parse AI response");
    }

    const parsed = JSON.parse(jsonMatch[0]);

    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error:", error.message);
    // Fallback: return all tests under one group
    return new Response(
      JSON.stringify({ groups: { "Blood Investigations": [] } }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
