import { useEffect, useState, useMemo } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Printer, Check, ArrowUp, ArrowDown, Minus } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import type { Tables } from "@/integrations/supabase/types";

type Patient = Tables<"patients">;
type BloodResult = Tables<"blood_results">;

interface TrendedResult {
  testName: string;
  latest: number | null;
  previous: number | null;
}

function TrendArrow({ latest, previous }: { latest: number | null; previous: number | null }) {
  if (latest == null || previous == null) return <Minus className="inline h-3 w-3 text-gray-400" />;
  if (latest > previous) return <ArrowUp className="inline h-3 w-3 text-red-500" />;
  if (latest < previous) return <ArrowDown className="inline h-3 w-3 text-green-600" />;
  return <Minus className="inline h-3 w-3 text-gray-400" />;
}

export default function PrintablePatientListPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const teamId = searchParams.get("teamId");
  const [patients, setPatients] = useState<Patient[]>([]);
  const [bloodResults, setBloodResults] = useState<Record<string, BloodResult[]>>({});
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [teamName, setTeamName] = useState<string>("");
  const [selectedTests, setSelectedTests] = useState<Record<string, Set<string>>>({});

  useEffect(() => {
    if (!teamId) return;
    const fetchData = async () => {
      setLoading(true);
      const { data: team } = await supabase
        .from("teams")
        .select("name")
        .eq("id", teamId)
        .single();
      if (team) setTeamName(team.name);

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

        // Default: all tests selected for each patient
        const defaults: Record<string, Set<string>> = {};
        inpatients.forEach((p) => {
          const tests = new Set<string>();
          (grouped[p.id] || []).forEach((b) => tests.add(b.test_name));
          defaults[p.id] = tests;
        });
        setSelectedTests(defaults);
      }
      setLoading(false);
    };
    fetchData();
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

  // Get all unique test names per patient (sorted by collected_at desc already)
  const getPatientTests = (patientId: string): string[] => {
    const results = bloodResults[patientId] || [];
    const seen = new Set<string>();
    const ordered: string[] = [];
    results.forEach((r) => {
      if (!seen.has(r.test_name)) {
        seen.add(r.test_name);
        ordered.push(r.test_name);
      }
    });
    return ordered;
  };

  // Get trended result: latest + previous for a given test
  const getTrendedResult = (patientId: string, testName: string): TrendedResult => {
    const results = (bloodResults[patientId] || []).filter((r) => r.test_name === testName);
    return {
      testName,
      latest: results[0]?.result_value ?? null,
      previous: results[1]?.result_value ?? null,
    };
  };

  const toggleTest = (patientId: string, testName: string) => {
    setSelectedTests((prev) => {
      const current = new Set(prev[patientId] || []);
      if (current.has(testName)) current.delete(testName);
      else current.add(testName);
      return { ...prev, [patientId]: current };
    });
  };

  const selectedTestsForPatient = (patientId: string): TrendedResult[] => {
    const selected = selectedTests[patientId] || new Set();
    return Array.from(selected).map((t) => getTrendedResult(patientId, t));
  };
  // Dynamic font size: scale down for more patients to fit one page
  const printFontSize = useMemo(() => {
    const count = patients.length;
    if (count <= 10) return "7pt";
    if (count <= 15) return "6.5pt";
    if (count <= 20) return "6pt";
    if (count <= 30) return "5.5pt";
    return "5pt";
  }, [patients.length]);

  const noteSpacing = useMemo(() => {
    const count = patients.length;
    if (count <= 10) return "14px";
    if (count <= 15) return "10px";
    if (count <= 20) return "6px";
    return "4px";
  }, [patients.length]);

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-white text-black">
      {/* Print styles for A4 landscape */}
      <style>{`
        @media print {
          @page { size: A4 landscape; margin: 6mm; }
          html, body { height: auto; overflow: visible; margin: 0; padding: 0; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .print-hide { display: none !important; }
          .print-container { max-width: 100% !important; padding: 0 !important; width: 100% !important; }
          .print-table { font-size: ${printFontSize}; width: 100% !important; table-layout: fixed; }
          .print-table th, .print-table td { padding: 1px 2px; word-wrap: break-word; overflow-wrap: break-word; overflow: hidden; }
          .print-table tbody tr { page-break-inside: avoid; }
          .print-wrapper { width: 100%; }
        }
      `}</style>

      {/* Screen-only controls */}
      <div className="print-hide sticky top-0 z-10 bg-background border-b border-border p-3 flex items-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => { if (ready) setReady(false); else navigate("/patients"); }}>
          <ArrowLeft className="h-4 w-4 mr-1" /> {ready ? "Edit" : "Back"}
        </Button>
        {!ready ? (
          <Button size="sm" onClick={() => setReady(true)} className="bg-green-600 hover:bg-green-700 text-white">
            <Check className="h-4 w-4 mr-1" /> Ready
          </Button>
        ) : (
          <Button size="sm" onClick={() => window.print()} className="bg-green-600 hover:bg-green-700 text-white">
            <Printer className="h-4 w-4 mr-1" /> Print
          </Button>
        )}
        <span className="text-sm text-gray-500 ml-2">{patients.length} patients</span>
        {!ready && <span className="text-xs text-gray-400 ml-2">Toggle investigations per patient, then press Ready</span>}
      </div>

      {/* Content */}
      <div className="p-4 mx-auto print-container" style={{ maxWidth: "1200px" }}>
        <div className="flex items-baseline justify-between mb-0.5">
          <h1 className="text-lg font-bold print:text-sm">
            Patient List for {teamName || "—"}
          </h1>
          <span className="text-sm text-gray-600 font-medium print:text-xs">{patients.length} patients</span>
        </div>
        <p className="text-xs text-gray-500 mb-3">
          {new Date().toLocaleDateString("en-GB", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" })}
        </p>

        <table className="w-full text-xs border-collapse border border-gray-300 print-table">
          <thead>
            <tr className="bg-gray-100">
              <th style={{ width: "5%" }} className="border border-gray-300 px-1 py-1 text-left">Ward</th>
              <th style={{ width: "3%" }} className="border border-gray-300 px-1 py-1 text-left">Bed</th>
              <th style={{ width: "8%" }} className="border border-gray-300 px-1 py-1 text-left">Name</th>
              <th style={{ width: "8%" }} className="border border-gray-300 px-1 py-1 text-left">Surname</th>
              <th style={{ width: "10%" }} className="border border-gray-300 px-1 py-1 text-left">ID</th>
              <th style={{ width: "3%" }} className="border border-gray-300 px-1 py-1 text-left">Age</th>
              <th style={{ width: "3%" }} className="border border-gray-300 px-1 py-1 text-left">LOS</th>
              <th style={{ width: "12%" }} className="border border-gray-300 px-1 py-1 text-left">Diagnosis</th>
              <th style={{ width: "48%" }} className="border border-gray-300 px-1 py-1 text-left">Investigations</th>
            </tr>
          </thead>
          <tbody>
            {patients.map((p) => {
              const allTests = getPatientTests(p.id);
              const selected = selectedTests[p.id] || new Set();
              const trendedResults = selectedTestsForPatient(p.id);

              return (
                <tr key={p.id} className="even:bg-gray-50 align-top" style={{ borderBottom: `${noteSpacing} solid transparent` }}>
                  <td className="border border-gray-300 px-1 py-1 whitespace-nowrap">{p.ward || "—"}</td>
                  <td className="border border-gray-300 px-1 py-1 whitespace-nowrap">{p.bed || "—"}</td>
                  <td className="border border-gray-300 px-1 py-1 font-medium">{p.name}</td>
                  <td className="border border-gray-300 px-1 py-1">{p.surname || "—"}</td>
                  <td className="border border-gray-300 px-1 py-1 text-[10px]">{p.medical_record_number || "—"}</td>
                  <td className="border border-gray-300 px-1 py-1">{getAge(p) ?? "—"}</td>
                  <td className="border border-gray-300 px-1 py-1">{getLOS(p) != null ? `${getLOS(p)}d` : "—"}</td>
                  <td className="border border-gray-300 px-1 py-1">{p.diagnosis || "—"}</td>
                  <td className="border border-gray-300 px-1 py-1">
                    {allTests.length === 0 ? (
                      <span className="text-gray-400">—</span>
                    ) : ready ? (
                      /* Final view: only selected trended results */
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                        {trendedResults.length === 0 ? (
                          <span className="text-gray-400">—</span>
                        ) : (
                          trendedResults.map((t) => (
                            <span key={t.testName} className="whitespace-nowrap">
                              <span className="font-medium">{t.testName}:</span>{" "}
                              {t.previous != null && (
                                <span className="text-gray-400">{t.previous} </span>
                              )}
                              <TrendArrow latest={t.latest} previous={t.previous} />{" "}
                              <span>{t.latest ?? "—"}</span>
                            </span>
                          ))
                        )}
                      </div>
                    ) : (
                      /* Editing view: toggleable checkboxes */
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        {allTests.map((testName) => {
                          const trended = getTrendedResult(p.id, testName);
                          const isSelected = selected.has(testName);
                          return (
                            <label
                              key={testName}
                              className={`print-hide flex items-center gap-1 cursor-pointer rounded px-1 py-0.5 text-xs ${
                                isSelected ? "bg-green-50 border border-green-200" : "bg-gray-50 border border-gray-200 opacity-60"
                              }`}
                            >
                              <Checkbox
                                checked={isSelected}
                                onCheckedChange={() => toggleTest(p.id, testName)}
                                className="h-3 w-3"
                              />
                              <span className="font-medium">{testName}:</span>
                              {trended.previous != null && (
                                <span className="text-gray-400">{trended.previous}</span>
                              )}
                              <TrendArrow latest={trended.latest} previous={trended.previous} />
                              <span>{trended.latest ?? "—"}</span>
                            </label>
                          );
                        })}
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
