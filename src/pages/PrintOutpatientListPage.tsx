import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Printer } from "lucide-react";
import { format } from "date-fns";

interface OutpatientEntry {
  id: string;
  patient_name: string;
  patient_surname: string | null;
  patient_id_number: string | null;
  reason: string | null;
  comments: string | null;
  list_type: string;
  clinic_date: string | null;
}

function formatDateLabel(dateStr: string): string {
  const date = new Date(dateStr + "T00:00:00");
  return format(date, "EEEE dd/MM/yyyy");
}

export default function PrintOutpatientListPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const teamId = searchParams.get("teamId");
  const clinicDate = searchParams.get("date");
  const teamName = searchParams.get("teamName") || "";

  const [mondayEntries, setMondayEntries] = useState<OutpatientEntry[]>([]);
  const [followUpEntries, setFollowUpEntries] = useState<OutpatientEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!teamId) return;
    const fetchEntries = async () => {
      setLoading(true);
      const { data } = await supabase
        .from("outpatient_list_entries")
        .select("*")
        .eq("team_id", teamId)
        .order("created_at");

      const all = (data as OutpatientEntry[]) || [];
      setMondayEntries(
        all.filter((e) => e.list_type === "monday_clinic" && e.clinic_date === clinicDate)
      );
      setFollowUpEntries(all.filter((e) => e.list_type === "follow_up"));
      setLoading(false);
    };
    fetchEntries();
  }, [teamId, clinicDate]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        Loading...
      </div>
    );
  }

  const dateLabel = clinicDate ? formatDateLabel(clinicDate) : "—";
  const printedAt = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

  return (
    <div className="min-h-screen bg-white text-black">
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 10mm; }
          html, body { height: auto; overflow: visible; margin: 0; padding: 0; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .print-hide { display: none !important; }
        }
      `}</style>

      {/* Screen controls */}
      <div className="print-hide sticky top-0 z-10 bg-background border-b border-border p-3 flex items-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => navigate("/outpatients")}>
          <ArrowLeft className="h-4 w-4 mr-1" /> Back
        </Button>
        <Button size="sm" onClick={() => window.print()} className="bg-green-600 hover:bg-green-700 text-white">
          <Printer className="h-4 w-4 mr-1" /> Print
        </Button>
      </div>

      <div className="p-8 mx-auto max-w-[210mm]">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold">{teamName ? `${teamName} — ` : ""}Outpatient List</h1>
          <p className="text-sm text-gray-500 mt-1">Printed: {printedAt}</p>
        </div>

        {/* Monday Clinic */}
        <section className="mb-8">
          <h2 className="text-lg font-semibold border-b border-gray-300 pb-1 mb-3">{dateLabel}</h2>
          {mondayEntries.length === 0 ? (
            <p className="text-sm text-gray-400 italic">No patients for this clinic.</p>
          ) : (
            <table className="w-full text-sm border-collapse border border-gray-300">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-gray-300 px-2 py-1 text-left">#</th>
                  <th className="border border-gray-300 px-2 py-1 text-left">Name</th>
                  <th className="border border-gray-300 px-2 py-1 text-left">Surname</th>
                  <th className="border border-gray-300 px-2 py-1 text-left">ID Number</th>
                  <th className="border border-gray-300 px-2 py-1 text-left">Reason</th>
                  <th className="border border-gray-300 px-2 py-1 text-left">Comments</th>
                </tr>
              </thead>
              <tbody>
                {mondayEntries.map((e, i) => (
                  <tr key={e.id} className="even:bg-gray-50">
                    <td className="border border-gray-300 px-2 py-1 text-gray-500">{i + 1}</td>
                    <td className="border border-gray-300 px-2 py-1 font-medium">{e.patient_name}</td>
                    <td className="border border-gray-300 px-2 py-1">{e.patient_surname || "—"}</td>
                    <td className="border border-gray-300 px-2 py-1">{e.patient_id_number || "—"}</td>
                    <td className="border border-gray-300 px-2 py-1">{e.reason || "—"}</td>
                    <td className="border border-gray-300 px-2 py-1">{e.comments || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="text-xs text-gray-400 mt-1">{mondayEntries.length} patient(s)</p>
        </section>

        {/* Follow Ups */}
        <section>
          <h2 className="text-lg font-semibold border-b border-gray-300 pb-1 mb-3">Follow Ups</h2>
          {followUpEntries.length === 0 ? (
            <p className="text-sm text-gray-400 italic">No follow-up patients.</p>
          ) : (
            <table className="w-full text-sm border-collapse border border-gray-300">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-gray-300 px-2 py-1 text-left">#</th>
                  <th className="border border-gray-300 px-2 py-1 text-left">Name</th>
                  <th className="border border-gray-300 px-2 py-1 text-left">Surname</th>
                  <th className="border border-gray-300 px-2 py-1 text-left">ID Number</th>
                  <th className="border border-gray-300 px-2 py-1 text-left">Reason</th>
                  <th className="border border-gray-300 px-2 py-1 text-left">Comments</th>
                </tr>
              </thead>
              <tbody>
                {followUpEntries.map((e, i) => (
                  <tr key={e.id} className="even:bg-gray-50">
                    <td className="border border-gray-300 px-2 py-1 text-gray-500">{i + 1}</td>
                    <td className="border border-gray-300 px-2 py-1 font-medium">{e.patient_name}</td>
                    <td className="border border-gray-300 px-2 py-1">{e.patient_surname || "—"}</td>
                    <td className="border border-gray-300 px-2 py-1">{e.patient_id_number || "—"}</td>
                    <td className="border border-gray-300 px-2 py-1">{e.reason || "—"}</td>
                    <td className="border border-gray-300 px-2 py-1">{e.comments || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="text-xs text-gray-400 mt-1">{followUpEntries.length} patient(s)</p>
        </section>
      </div>
    </div>
  );
}
