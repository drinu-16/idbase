import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Printer, Copy } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-5">
      <h2 className="text-xs font-bold uppercase tracking-widest text-gray-500 border-b border-gray-300 pb-1 mb-2">{title}</h2>
      {children}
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

export default function PrintOutpatientVisitPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [visit, setVisit] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    supabase.from("outpatient_visits").select("*").eq("id", id).single().then(({ data }) => {
      setVisit(data);
      setLoading(false);
    });
  }, [id]);

  if (loading) return <div className="flex min-h-screen items-center justify-center text-gray-400">Loading…</div>;
  if (!visit) return <div className="flex min-h-screen items-center justify-center text-gray-400">Visit not found.</div>;

  const patientLabel = [visit.patient_name, visit.patient_surname].filter(Boolean).join(" ");

  const copyAsText = () => {
    const lines: string[] = [];
    lines.push("OUTPATIENT VISIT");
    lines.push(`Date: ${format(new Date(visit.created_at), "dd/MM/yyyy")}`);
    lines.push(`Type: ${visit.visit_type === "new" ? "New" : "Follow Up"}`);
    lines.push("");
    lines.push("PATIENT DETAILS");
    lines.push(`Name: ${patientLabel}`);
    if (visit.patient_id_number) lines.push(`ID: ${visit.patient_id_number}`);
    lines.push("");
    if (visit.reason_for_visit) { lines.push("REASON FOR VISIT"); lines.push(visit.reason_for_visit); lines.push(""); }
    if (visit.pmh) { lines.push("PMH"); lines.push(visit.pmh); lines.push(""); }
    if (visit.dh) { lines.push("DH"); lines.push(visit.dh); lines.push(""); }
    if (visit.investigations) { lines.push("INVESTIGATIONS"); lines.push(visit.investigations); lines.push(""); }
    if (visit.observations) { lines.push("OBSERVATIONS"); lines.push(visit.observations); lines.push(""); }
    if (visit.plan) { lines.push("PLAN"); lines.push(visit.plan); lines.push(""); }
    if (visit.reviewer_name || visit.reviewer_reg) {
      lines.push("---");
      if (visit.reviewer_name) lines.push(visit.reviewer_name);
      if (visit.reviewer_reg) lines.push(`Reg: ${visit.reviewer_reg}`);
    }
    navigator.clipboard.writeText(lines.join("\n")).then(() => toast.success("Copied to clipboard")).catch(() => toast.error("Failed to copy"));
  };

  return (
    <div className="min-h-screen bg-white text-black">
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 14mm; }
          html, body { height: auto; overflow: visible; margin: 0; padding: 0; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; font-size: 12px; }
          .print-hide { display: none !important; }
        }
      `}</style>

      <div className="print-hide sticky top-0 z-10 bg-gray-100 border-b border-gray-200 p-3 flex items-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => navigate("/outpatients")}>
          <ArrowLeft className="h-4 w-4 mr-1" /> Back
        </Button>
        <Button size="sm" onClick={() => window.print()} className="bg-green-600 hover:bg-green-700 text-white">
          <Printer className="h-4 w-4 mr-1" /> Print
        </Button>
        <Button size="sm" variant="secondary" onClick={copyAsText}>
          <Copy className="h-4 w-4 mr-1" /> Copy as Text
        </Button>
      </div>

      <div className="p-8 mx-auto max-w-[180mm]">
        <div className="mb-6 border-b-2 border-black pb-3">
          <h1 className="text-xl font-bold uppercase tracking-wide">Outpatient Visit</h1>
          <div className="flex gap-4 text-xs text-gray-500 mt-1">
            <span>Date: {format(new Date(visit.created_at), "dd/MM/yyyy")}</span>
            <span>Type: {visit.visit_type === "new" ? "New" : "Follow Up"}</span>
          </div>
        </div>

        <Section title="Patient Details">
          <div className="grid grid-cols-2 gap-x-6 text-sm">
            <div className="mb-1"><span className="font-semibold text-xs text-gray-500">Name: </span><span>{patientLabel}</span></div>
            {visit.patient_id_number && <div className="mb-1"><span className="font-semibold text-xs text-gray-500">ID: </span><span>{visit.patient_id_number}</span></div>}
          </div>
        </Section>

        <BlockField label="Reason for Visit" value={visit.reason_for_visit} />
        <BlockField label="PMH" value={visit.pmh} />
        <BlockField label="DH" value={visit.dh} />
        <BlockField label="Investigations" value={visit.investigations} />
        <BlockField label="Observations" value={visit.observations} />
        <BlockField label="Plan" value={visit.plan} />

        {(visit.reviewer_name || visit.reviewer_reg) && (
          <div className="mt-8 pt-4 border-t border-gray-300">
            {visit.reviewer_name && <p className="text-sm font-semibold">{visit.reviewer_name}</p>}
            {visit.reviewer_reg && <p className="text-xs text-gray-500">Reg: {visit.reviewer_reg}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
