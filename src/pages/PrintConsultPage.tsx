import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Printer, Copy } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

interface AntibioticRow { antibiotic: string; start: string; end: string }
interface MicroRow { date: string; time?: string; specimen: string; organisms: string }
interface InvRow { name: string; value: string; date?: string; time?: string }
interface RadiologyRow { date: string; time?: string; type: string; result: string; status: string }
interface UpdateRow { id: string; text: string; date: string; time: string }

function formatDate(d: string | null) {
  if (!d) return "—";
  try { return format(new Date(d + "T00:00:00"), "dd/MM/yyyy"); } catch { return d; }
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-5">
      <h2 className="text-xs font-bold uppercase tracking-widest text-gray-500 border-b border-gray-300 pb-1 mb-2">{title}</h2>
      {children}
    </div>
  );
}

function Field({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="mb-1">
      <span className="font-semibold text-xs text-gray-500">{label}: </span>
      <span className="text-sm whitespace-pre-wrap">{value}</span>
    </div>
  );
}

function BlockField({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="mb-2">
      <p className="font-semibold text-xs text-gray-500 mb-0.5">{label}</p>
      <p className="text-sm whitespace-pre-wrap">{value}</p>
    </div>
  );
}

export default function PrintConsultPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [consult, setConsult] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    supabase.from("consults").select("*").eq("id", id).single().then(({ data }) => {
      setConsult(data);
      setLoading(false);
    });
  }, [id]);

  if (loading) return (
    <div className="flex min-h-screen items-center justify-center text-gray-400">Loading…</div>
  );
  if (!consult) return (
    <div className="flex min-h-screen items-center justify-center text-gray-400">Consult not found.</div>
  );

  const abxRows: AntibioticRow[] = Array.isArray(consult.antibiotic_timeline) ? consult.antibiotic_timeline : [];
  const microRows: MicroRow[] = Array.isArray(consult.microbiology) ? consult.microbiology : [];
  const invRows: InvRow[] = Array.isArray(consult.investigations) ? consult.investigations : [];
  const radRows: RadiologyRow[] = Array.isArray(consult.radiology) ? consult.radiology : [];
  const updateRows: UpdateRow[] = Array.isArray(consult.updates) ? consult.updates : [];

  const patientLabel = [consult.patient_name, consult.patient_surname].filter(Boolean).join(" ") || "Unknown Patient";
  

  const copyAsText = () => {
    const lines: string[] = [];
    lines.push("ID CONSULT");
    lines.push("");

    // Date / Ward
    const dateLine = [];
    if (consult.consult_date) dateLine.push(`Date: ${formatDate(consult.consult_date)}${consult.consult_time ? ` at ${consult.consult_time}` : ""}`);
    if (consult.ward) dateLine.push(`Ward: ${consult.ward}`);
    if (dateLine.length) { lines.push(dateLine.join("  |  ")); lines.push(""); }

    // Patient Details
    lines.push("PATIENT DETAILS");
    lines.push(`Name: ${patientLabel}`);
    if (consult.patient_id_number) lines.push(`ID Number: ${consult.patient_id_number}`);
    if (consult.age != null) lines.push(`Age: ${consult.age} years`);
    if (consult.sex) lines.push(`Sex: ${consult.sex}`);
    if (consult.diagnosis) lines.push(`Diagnosis: ${consult.diagnosis}`);
    if (consult.caring_team) lines.push(`ID Team: ${consult.caring_team}`);
    if (consult.firm) lines.push(`Firm: ${consult.firm}`);
    lines.push("");

    // History
    if (consult.pmh || consult.hpc) {
      lines.push("HISTORY");
      if (consult.pmh) lines.push(`PMH: ${consult.pmh}`);
      if (consult.hpc) lines.push(`HPC: ${consult.hpc}`);
      lines.push("");
    }

    // Antibiotic Timeline
    const abxFilled = abxRows.filter(r => r.antibiotic);
    if (abxFilled.length) {
      lines.push("ANTIBIOTIC TIMELINE");
      abxFilled.forEach(r => lines.push(`${r.antibiotic}  |  Start: ${r.start || "—"}  |  End: ${r.end || "—"}`));
      lines.push("");
    }

    // Microbiology
    const microFilled = microRows.filter(r => r.specimen || r.organisms);
    if (microFilled.length) {
      lines.push("MICROBIOLOGY");
      microFilled.forEach(r => {
        const parts = [];
        if (r.date) parts.push(r.date);
        if (r.specimen) parts.push(r.specimen);
        lines.push(parts.join(" - "));
        if (r.organisms) lines.push(r.organisms);
        lines.push("");
      });
    }

    // Investigations
    const invFilled = invRows.filter(r => r.name);
    if (invFilled.length) {
      lines.push("INVESTIGATIONS");
      invFilled.forEach(r => {
        const datePart = r.date ? ` (${r.date}${r.time ? ` ${r.time}` : ""})` : "";
        lines.push(`${r.name}: ${r.value}${datePart}`);
      });
      lines.push("");
    }

    // Radiology
    const radFilled = radRows.filter(r => r.type);
    if (radFilled.length) {
      lines.push("RADIOLOGY");
      radFilled.forEach(r => {
        lines.push(`${r.type} (${r.date || "—"}${r.time ? ` ${r.time}` : ""}) - ${r.status}`);
        if (r.result) lines.push(r.result);
        lines.push("");
      });
    }

    // Clinical Assessment
    if (consult.parameters || consult.examination) {
      lines.push("CLINICAL ASSESSMENT");
      if (consult.parameters) lines.push(`Parameters: ${consult.parameters}`);
      if (consult.examination) lines.push(`Examination: ${consult.examination}`);
      lines.push("");
    }

    // Impression & Plan
    if (consult.impression || consult.plan) {
      lines.push("IMPRESSION & PLAN");
      if (consult.impression) lines.push(`Impression: ${consult.impression}`);
      if (consult.plan) lines.push(`Plan: ${consult.plan}`);
      lines.push("");
    }

    // Updates
    const updatesFilled = updateRows.filter(r => r.text);
    if (updatesFilled.length) {
      lines.push("UPDATES");
      updatesFilled.forEach(r => {
        lines.push(`[${r.date}${r.time ? ` ${r.time}` : ""}]`);
        lines.push(r.text);
        lines.push("");
      });
    }

    // Reviewer
    if (consult.reviewer_name) {
      lines.push("REVIEWER");
      lines.push(consult.reviewer_name);
      if (consult.reviewer_title) lines.push(consult.reviewer_title);
      if (consult.reviewer_reg) lines.push(`Reg: ${consult.reviewer_reg}`);
      lines.push("");
    }

    navigator.clipboard.writeText(lines.join("\n")).then(() => {
      toast.success("Copied to clipboard");
    }).catch(() => {
      toast.error("Failed to copy");
    });
  };

  return (
    <div className="min-h-screen bg-white text-black">
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 14mm 14mm 14mm 14mm; }
          html, body { height: auto; overflow: visible; margin: 0; padding: 0; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; font-size: 12px; }
          .print-hide { display: none !important; }
          .page-break { page-break-before: always; }
        }
      `}</style>

      {/* Screen toolbar */}
      <div className="print-hide sticky top-0 z-10 bg-gray-100 border-b border-gray-200 p-3 flex items-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => navigate("/consults")}>
          <ArrowLeft className="h-4 w-4 mr-1" /> Back
        </Button>
        <Button size="sm" onClick={() => window.print()} className="bg-green-600 hover:bg-green-700 text-white">
          <Printer className="h-4 w-4 mr-1" /> Print
        </Button>
        <Button size="sm" variant="secondary" onClick={() => copyAsText()}>
          <Copy className="h-4 w-4 mr-1" /> Copy as Text
        </Button>
      </div>

      <div className="p-8 mx-auto max-w-[180mm]">

        {/* Document Header */}
        <div className="mb-6 border-b-2 border-black pb-3">
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-xl font-bold uppercase tracking-wide">ID Consult</h1>
              {consult.caring_team && (
                <p className="text-sm font-semibold text-gray-700 mt-0.5">{consult.caring_team}</p>
              )}
            </div>
            <div className="text-right text-xs text-gray-500">
              <p>Date: {formatDate(consult.consult_date)}{consult.consult_time ? ` at ${consult.consult_time}` : ""}</p>
            </div>
          </div>
        </div>

        {/* Patient Details */}
        <Section title="Patient Details">
          <div className="grid grid-cols-2 gap-x-6 text-sm">
            <Field label="Name" value={patientLabel} />
            <Field label="ID Number" value={consult.patient_id_number} />
            <Field label="Age" value={consult.age != null ? `${consult.age} years` : null} />
            <Field label="Sex" value={consult.sex} />
            <Field label="Diagnosis" value={consult.diagnosis} />
            <Field label="Firm" value={consult.firm} />
            <Field label="Ward" value={consult.ward} />
          </div>
        </Section>

        {/* Tags - screen only */}
        {(consult.tags?.length > 0) && (
          <div className="print-hide mb-4 flex flex-wrap gap-1.5">
            {consult.tags.map((t: string) => (
              <span key={t} className="text-xs border border-gray-400 rounded px-1.5 py-0.5 text-gray-600">{t}</span>
            ))}
          </div>
        )}

        {/* History */}
        <Section title="History">
          <BlockField label="PMH" value={consult.pmh} />
          <BlockField label="HPC" value={consult.hpc} />
        </Section>

        {/* Antibiotic Timeline */}
        {abxRows.filter(r => r.antibiotic).length > 0 && (
          <Section title="Antibiotic Timeline">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-gray-300">
                  <th className="text-left pb-1 text-xs font-semibold text-gray-600 w-1/2">Antibiotic</th>
                  <th className="text-left pb-1 text-xs font-semibold text-gray-600 w-1/4">Start</th>
                  <th className="text-left pb-1 text-xs font-semibold text-gray-600 w-1/4">End</th>
                </tr>
              </thead>
              <tbody>
                {abxRows.filter(r => r.antibiotic).map((row, i) => (
                  <tr key={i} className="border-b border-gray-100">
                    <td className="py-0.5 text-sm">{row.antibiotic}</td>
                    <td className="py-0.5 text-sm">{row.start || "—"}</td>
                    <td className="py-0.5 text-sm">{row.end || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>
        )}

        {/* Microbiology */}
        {microRows.filter(r => r.specimen || r.organisms).length > 0 && (
          <Section title="Microbiology">
            {microRows.filter(r => r.specimen || r.organisms).map((row, i) => (
              <div key={i} className="mb-3 pl-2 border-l-2 border-gray-300">
                <p className="text-xs text-gray-500 mb-0.5">
                  {row.date && <span className="mr-2">{row.date}</span>}
                  {row.time && <span className="mr-2">{row.time}</span>}
                  <span className="font-semibold text-black">{row.specimen}</span>
                </p>
                <p className="text-sm whitespace-pre-wrap text-gray-800">{row.organisms}</p>
              </div>
            ))}
          </Section>
        )}

        {/* Investigations */}
        {invRows.filter(r => r.name).length > 0 && (
          <Section title="Investigations">
            <div className="grid grid-cols-2 gap-x-6">
              {invRows.filter(r => r.name).map((row, i) => (
                <div key={i} className="flex gap-2 text-sm mb-0.5">
                  <span className="font-semibold text-gray-600 w-20 shrink-0">{row.name}</span>
                  <span>{row.value}</span>
                  {(row.date || row.time) && (
                    <span className="text-xs text-gray-400 ml-auto">{row.date}{row.time ? ` ${row.time}` : ""}</span>
                  )}
                </div>
              ))}
            </div>
          </Section>
        )}

        {/* Radiology */}
        {radRows.filter(r => r.type).length > 0 && (
          <Section title="Radiology">
            {radRows.filter(r => r.type).map((row, i) => (
              <div key={i} className="mb-3 pl-2 border-l-2 border-gray-300">
                <p className="text-xs text-gray-500 mb-0.5">
                  {row.date && <span className="mr-2">{row.date}</span>}
                  {row.time && <span className="mr-2">{row.time}</span>}
                  <span className="font-semibold text-black">{row.type}</span>
                  <span className="ml-2 text-gray-500">({row.status})</span>
                </p>
                <p className="text-sm whitespace-pre-wrap text-gray-800">{row.result}</p>
              </div>
            ))}
          </Section>
        )}

        {/* Clinical Assessment */}
        <Section title="Clinical Assessment">
          <BlockField label="Parameters" value={consult.parameters} />
          <BlockField label="Examination" value={consult.examination} />
        </Section>

        {/* Impression & Plan */}
        <Section title="Impression &amp; Plan">
          {consult.impression && (
            <div className="mb-2">
              <span className="font-semibold text-xs text-gray-500">Impression: </span>
              <span className="text-sm font-semibold">{consult.impression}</span>
            </div>
          )}
          <BlockField label="Plan" value={consult.plan} />
        </Section>

        {/* Updates */}
        {updateRows.filter(r => r.text).length > 0 && (
          <Section title="Updates">
            {updateRows.filter(r => r.text).map((row, i) => (
              <div key={i} className="mb-3 pl-2 border-l-2 border-gray-300">
                <p className="text-xs text-gray-500 mb-0.5 font-semibold">{row.date}{row.time ? ` ${row.time}` : ""}</p>
                <p className="text-sm whitespace-pre-wrap text-gray-800">{row.text}</p>
              </div>
            ))}
          </Section>
        )}

        {/* Reviewer signature block */}
        {consult.reviewer_name && (
          <div className="mt-8 pt-4 border-t border-gray-300">
            <p className="text-sm font-semibold">{consult.reviewer_name}</p>
            {consult.reviewer_title && <p className="text-xs text-gray-600">{consult.reviewer_title}</p>}
            {consult.reviewer_reg && <p className="text-xs text-gray-500">Reg: {consult.reviewer_reg}</p>}
          </div>
        )}

      </div>
    </div>
  );
}
