import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { buildConsultOverviewSource, consultOverviewFields, formatClinicalValue, orderClinicalRows, summaryMatchesSource, type ConsultRecord } from "@/lib/consultOverview";

const fieldLabels: Record<string, string> = Object.fromEntries(consultOverviewFields);
const resultLabels: Record<string, string> = { name: "Test", value: "Result", specimen: "Specimen", organisms: "Organisms & sensitivities", sensitivities: "Sensitivities", status: "Status", type: "Investigation", result: "Report", antibiotic: "Antibiotic", start: "Started", end: "Ended / ongoing", text: "Clinical update" };

function DocumentSection({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="border-t border-border py-5 first:border-t-0">
    <h3 className="mb-3 text-sm font-semibold uppercase text-primary">{title}</h3>
    {children}
  </section>;
}

function ResultList({ title, rows }: { title: string; rows: unknown }) {
  const ordered = orderClinicalRows(rows);
  return <DocumentSection title={title}>
    {ordered.length === 0 ? <p className="text-sm text-muted-foreground">Not recorded.</p> : <div className="divide-y divide-border">
      {ordered.map((row, index) => <div key={index} className="space-y-2 py-3 first:pt-0">
        {(row.date || row.time) && <p className="text-xs font-medium text-muted-foreground">{[row.date, row.time].filter(Boolean).map(String).join(" · ")}</p>}
        <dl className="space-y-2 text-sm">
          {Object.entries(row).filter(([key]) => !["id", "date", "time"].includes(key)).map(([key, value]) => <div key={key} className="grid gap-1 sm:grid-cols-[180px_minmax(0,1fr)]">
            <dt className="text-muted-foreground">{resultLabels[key] || key.replace(/_/g, " ")}</dt>
            <dd className="min-w-0 whitespace-pre-wrap break-words leading-relaxed">{formatClinicalValue(value)}</dd>
          </div>)}
        </dl>
      </div>)}
    </div>}
  </DocumentSection>;
}

export default function ConsultOverview({ consult, canGenerate }: { consult: ConsultRecord; canGenerate: boolean }) {
  const source = buildConsultOverviewSource(consult);
  const [summary, setSummary] = useState<{ source: string; content: string } | null>(null);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const isCurrent = summaryMatchesSource(summary, source);

  const generate = async () => {
    if (generating) return;
    // The desktop client already requests consent immediately before its online call.
    if (!window.idbaseDesktop && !window.confirm("Data protection notice\n\nThe complete consult, including patient details, updates and results, will be sent to an online AI service to prepare a clinical summary. No original records will be changed.\n\nContinue?")) return;
    const capturedSource = JSON.stringify(source);
    setGenerating(true);
    setError("");
    try {
      const { data, error: requestError } = await supabase.functions.invoke("generate-consult-overview", { body: { consult: source } });
      if (requestError) throw requestError;
      if (data?.error) throw new Error(data.error);
      if (typeof data?.content !== "string" || !data.content.trim()) throw new Error("No summary was returned.");
      setSummary({ source: capturedSource, content: data.content });
    } catch {
      setError("The AI summary could not be completed. The full clinical record remains available below.");
    } finally {
      setGenerating(false);
    }
  };

  return <article className="min-w-0" aria-label="Consult clinical overview">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-lg font-semibold">Clinical overview</h2><p className="text-sm text-muted-foreground">{[consult.consult_date, consult.consult_time].filter(Boolean).map(String).join(" · ")}</p></div>
      {canGenerate && <Button variant="outline" size="sm" disabled={generating} onClick={() => void generate()}>
        {generating ? <Loader2 className="mr-2 h-4 w-4 animate-spin motion-reduce:animate-none" /> : <Sparkles className="mr-2 h-4 w-4" />}
        {generating ? "Preparing summary…" : summary ? "Refresh AI summary" : "Prepare AI summary"}
      </Button>}
    </div>
    {(summary || error || generating) && <section className="mb-5 border-l-2 border-primary bg-muted/30 p-4" aria-label="AI clinical synthesis">
      <h3 className="mb-2 text-sm font-semibold">Clinical synthesis · AI draft</h3>
      {generating && <p className="text-sm text-muted-foreground" role="status">Preparing the clinical synthesis…</p>}
      {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
      {summary && !isCurrent && <p className="text-sm text-muted-foreground">The record has changed. The previous AI draft is out of date.</p>}
      {summary && isCurrent && <><div className="space-y-3">{summary.content.split(/\n\s*\n/).map((paragraph, index) => ["Clinical context", "Initial assessment", "Investigations and treatment", "Subsequent course", "Latest documented plan"].includes(paragraph.trim())
        ? <h4 key={index} className="pt-2 text-sm font-semibold">{paragraph}</h4>
        : <p key={index} className="whitespace-pre-wrap break-words text-sm leading-7">{paragraph}</p>)}</div><p className="mt-3 text-xs text-muted-foreground">AI draft — verify against the complete clinical record below before clinical use.</p></>}
    </section>}
    <DocumentSection title="Patient & consultation">
      <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
        {consultOverviewFields.slice(0, 13).map(([field, label]) => <div key={field} className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 whitespace-pre-wrap break-words font-medium">{formatClinicalValue(consult[field])}</dd></div>)}
      </dl>
    </DocumentSection>
    {(["reason", "hpc", "pmh", "parameters", "examination", "impression", "plan"] as const).map(field => <DocumentSection key={field} title={fieldLabels[field]}><p className="whitespace-pre-wrap break-words text-sm leading-7">{formatClinicalValue(consult[field])}</p></DocumentSection>)}
    <ResultList title="Investigations / blood results" rows={consult.investigations} />
    <ResultList title="Microbiology" rows={consult.microbiology} />
    <ResultList title="Radiology" rows={consult.radiology} />
    <ResultList title="Antibiotic treatment" rows={consult.antibiotic_timeline} />
    <ResultList title="Subsequent clinical updates" rows={consult.updates} />
    <DocumentSection title="Reviewed by"><p className="whitespace-pre-wrap break-words text-sm leading-7">{formatClinicalValue(consult.reviewer_name)}{consult.reviewer_title ? ` · ${consult.reviewer_title}` : ""}{consult.reviewer_reg ? `\nRegistration number: ${consult.reviewer_reg}` : ""}</p></DocumentSection>
  </article>;
}
