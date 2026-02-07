import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Printer } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Patient = Tables<"patients">;
type BloodResult = Tables<"blood_results">;

export default function PrintablePatientListPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const teamId = searchParams.get("teamId");
  const [patients, setPatients] = useState<Patient[]>([]);
  const [bloodResults, setBloodResults] = useState<Record<string, BloodResult[]>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!teamId) return;
    const fetch = async () => {
      setLoading(true);
      const { data: pts } = await supabase
        .from("patients")
        .select("*")
        .eq("team_id", teamId)
        .is("discharged_at", null)
        .order("ward")
        .order("bed");

      const inpatients = (pts || []).filter((p) => p.ward && p.ward.trim() !== "");
      setPatients(inpatients);

      if (inpatients.length > 0) {
        const ids = inpatients.map((p) => p.id);
        const { data: bloods } = await supabase
          .from("blood_results")
          .select("*")
          .in("patient_id", ids)
          .order("collected_at", { ascending: false });

        const grouped: Record<string, BloodResult[]> = {};
        (bloods || []).forEach((b) => {
          if (!grouped[b.patient_id]) grouped[b.patient_id] = [];
          grouped[b.patient_id].push(b);
        });
        setBloodResults(grouped);
      }
      setLoading(false);
    };
    fetch();
  }, [teamId]);

  const getAge = (p: Patient) => {
    if (p.age != null) return p.age;
    if (!p.date_of_birth) return null;
    return Math.floor((Date.now() - new Date(p.date_of_birth).getTime()) / (1000 * 60 * 60 * 24 * 365.25));
  };

  const getLOS = (p: Patient) => {
    if (!p.date_of_admission) return null;
    return Math.floor((Date.now() - new Date(p.date_of_admission).getTime()) / (1000 * 60 * 60 * 24));
  };

  const getLatestResults = (patientId: string) => {
    const results = bloodResults[patientId] || [];
    const latest: Record<string, BloodResult> = {};
    results.forEach((r) => {
      if (!latest[r.test_name]) latest[r.test_name] = r;
    });
    return Object.values(latest);
  };

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-white text-black">
      {/* Screen-only controls */}
      <div className="print:hidden sticky top-0 z-10 bg-white border-b p-3 flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="h-4 w-4 mr-1" /> Back
        </Button>
        <Button size="sm" onClick={() => window.print()} className="bg-green-600 hover:bg-green-700 text-white">
          <Printer className="h-4 w-4 mr-1" /> Print
        </Button>
        <span className="text-sm text-gray-500 ml-2">{patients.length} patients</span>
      </div>

      {/* Printable content */}
      <div className="p-4 max-w-[1100px] mx-auto">
        <h1 className="text-lg font-bold mb-1 print:text-base">Patient List</h1>
        <p className="text-xs text-gray-500 mb-3">
          Printed: {new Date().toLocaleDateString()} {new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
        </p>

        <table className="w-full text-xs border-collapse border border-gray-300">
          <thead>
            <tr className="bg-gray-100">
              <th className="border border-gray-300 px-2 py-1 text-left">Ward</th>
              <th className="border border-gray-300 px-2 py-1 text-left">Bed</th>
              <th className="border border-gray-300 px-2 py-1 text-left">Name</th>
              <th className="border border-gray-300 px-2 py-1 text-left">Surname</th>
              <th className="border border-gray-300 px-2 py-1 text-left">ID</th>
              <th className="border border-gray-300 px-2 py-1 text-left">Age</th>
              <th className="border border-gray-300 px-2 py-1 text-left">LOS</th>
              <th className="border border-gray-300 px-2 py-1 text-left">Diagnosis</th>
              <th className="border border-gray-300 px-2 py-1 text-left">Latest Investigations</th>
            </tr>
          </thead>
          <tbody>
            {patients.map((p) => {
              const results = getLatestResults(p.id);
              return (
                <tr key={p.id} className="even:bg-gray-50">
                  <td className="border border-gray-300 px-2 py-1 whitespace-nowrap">{p.ward || "—"}</td>
                  <td className="border border-gray-300 px-2 py-1 whitespace-nowrap">{p.bed || "—"}</td>
                  <td className="border border-gray-300 px-2 py-1 font-medium whitespace-nowrap">{p.name}</td>
                  <td className="border border-gray-300 px-2 py-1 whitespace-nowrap">{p.surname || "—"}</td>
                  <td className="border border-gray-300 px-2 py-1 whitespace-nowrap">{p.medical_record_number || "—"}</td>
                  <td className="border border-gray-300 px-2 py-1">{getAge(p) ?? "—"}</td>
                  <td className="border border-gray-300 px-2 py-1">{getLOS(p) != null ? `${getLOS(p)}d` : "—"}</td>
                  <td className="border border-gray-300 px-2 py-1 max-w-[150px]">{p.diagnosis || "—"}</td>
                  <td className="border border-gray-300 px-2 py-1 max-w-[250px]">
                    {results.length === 0 ? (
                      <span className="text-gray-400">—</span>
                    ) : (
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                        {results.map((r) => (
                          <span key={r.id}>
                            <span className="font-medium">{r.test_name}:</span>{" "}
                            {r.result_value ?? "—"}{r.unit ? ` ${r.unit}` : ""}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
