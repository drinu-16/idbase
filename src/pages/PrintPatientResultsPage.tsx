import { useEffect, useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ArrowLeft, Printer, Check, ArrowUp, ArrowDown, Minus } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Patient = Tables<"patients">;
type BloodResult = Tables<"blood_results">;

interface TrendedResult {
  testName: string;
  latest: number | null;
  previous: number | null;
}

interface MicroSummary {
  specimenType: string;
  specimenDate: string;
  status: string;
  organisms: {
    name: string;
    sensitivities: { antibiotic: string; result: string }[];
  }[];
}

function TrendArrow({ latest, previous, rangeLow, rangeHigh }: { latest: number | null; previous: number | null; rangeLow?: number | null; rangeHigh?: number | null }) {
  if (latest == null || previous == null) return <Minus className="inline h-3 w-3 text-gray-400" />;

  const isUp = latest > previous;
  const isDown = latest < previous;
  if (!isUp && !isDown) return <Minus className="inline h-3 w-3 text-gray-400" />;

  // Range-aware coloring
  if (rangeLow != null || rangeHigh != null) {
    const latestInRange = (rangeLow == null || latest >= rangeLow) && (rangeHigh == null || latest <= rangeHigh);
    const prevInRange = (rangeLow == null || previous >= rangeLow) && (rangeHigh == null || previous <= rangeHigh);

    if (latestInRange) {
      // Moving into range = good
      return isUp ? <ArrowUp className="inline h-3 w-3 text-green-600" /> : <ArrowDown className="inline h-3 w-3 text-green-600" />;
    }
    const latestDist = rangeLow != null && latest < rangeLow ? rangeLow - latest
      : rangeHigh != null && latest > rangeHigh ? latest - rangeHigh : 0;
    const prevDist = prevInRange ? 0
      : rangeLow != null && previous < rangeLow ? rangeLow - previous
      : rangeHigh != null && previous > rangeHigh ? previous - rangeHigh : 0;

    if (latestDist < prevDist) {
      return isUp ? <ArrowUp className="inline h-3 w-3 text-green-600" /> : <ArrowDown className="inline h-3 w-3 text-green-600" />;
    }
    return isUp ? <ArrowUp className="inline h-3 w-3 text-red-500" /> : <ArrowDown className="inline h-3 w-3 text-red-500" />;
  }

  // No range - default behavior
  if (isUp) return <ArrowUp className="inline h-3 w-3 text-red-500" />;
  return <ArrowDown className="inline h-3 w-3 text-green-600" />;
}

function SensitivityTag({ result }: { result: string }) {
  const color = result === "S" ? "green" : result === "R" ? "red" : result === "I" ? "#b8860b" : "inherit";
  const labels: Record<string, string> = { S: "S", R: "R", I: "I" };
  return <span style={{ fontWeight: 600, color }}>{labels[result] || result}</span>;
}

export default function PrintPatientResultsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [bloodResults, setBloodResults] = useState<BloodResult[]>([]);
  const [microData, setMicroData] = useState<MicroSummary[]>([]);
  const [ranges, setRanges] = useState<Record<string, { low: number | null; high: number | null }>>({});
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [selectedTests, setSelectedTests] = useState<Set<string>>(new Set());
  const [selectedMicro, setSelectedMicro] = useState<Set<number>>(new Set());
  const [testGroups, setTestGroups] = useState<Record<string, string[]> | null>(null);
  const [groupingLoading, setGroupingLoading] = useState(false);

  useEffect(() => {
    if (!id) return;
    const fetchData = async () => {
      setLoading(true);

      const { data: pt } = await supabase.from("patients").select("*").eq("id", id).single();
      if (!pt) { navigate("/"); return; }
      setPatient(pt);

      // Blood results
      const { data: bloods } = await supabase
        .from("blood_results")
        .select("*")
        .eq("patient_id", id)
        .order("collected_at", { ascending: false });
      setBloodResults(bloods || []);

      // Fetch ranges
      const { data: rangeData } = await supabase.from("blood_test_ranges").select("test_name, range_low, range_high");
      const rangeMap: Record<string, { low: number | null; high: number | null }> = {};
      (rangeData || []).forEach((r) => {
        rangeMap[r.test_name] = { low: r.range_low, high: r.range_high };
      });
      setRanges(rangeMap);

      const testNames = new Set<string>();
      (bloods || []).forEach((b) => testNames.add(b.test_name));
      setSelectedTests(testNames);

      // Microbiology
      const { data: cultures } = await supabase
        .from("microbiology_cultures")
        .select("*")
        .eq("patient_id", id)
        .order("specimen_date", { ascending: false });

      if (cultures && cultures.length > 0) {
        const cultureIds = cultures.map((c) => c.id);
        const { data: orgs } = await supabase
          .from("microbiology_organisms")
          .select("*")
          .in("culture_id", cultureIds)
          .order("created_at");

        const orgList = orgs || [];
        const orgIds = orgList.map((o) => o.id);
        let sensMap: Record<string, { antibiotic: string; result: string }[]> = {};
        if (orgIds.length > 0) {
          const { data: sens } = await supabase
            .from("microbiology_sensitivities")
            .select("*")
            .in("organism_id", orgIds)
            .order("antibiotic");
          (sens || []).forEach((s) => {
            if (!sensMap[s.organism_id]) sensMap[s.organism_id] = [];
            sensMap[s.organism_id].push({ antibiotic: s.antibiotic, result: s.result });
          });
        }

        const orgsByC: Record<string, typeof orgList> = {};
        orgList.forEach((o) => {
          if (!orgsByC[o.culture_id]) orgsByC[o.culture_id] = [];
          orgsByC[o.culture_id].push(o);
        });

        const summaries: MicroSummary[] = cultures.map((c) => {
          const cOrgs = orgsByC[c.id] || [];
          return {
            specimenType: c.specimen_type,
            specimenDate: c.specimen_date,
            status: c.status,
            organisms: cOrgs.map((o) => ({
              name: o.name,
              sensitivities: sensMap[o.id] || [],
            })),
          };
        });
        setMicroData(summaries);
        setSelectedMicro(new Set(summaries.map((_, i) => i)));
      }

      setLoading(false);
    };
    fetchData();
  }, [id]);

  // Grouped blood results
  const grouped = useMemo(() => {
    const map: Record<string, { testName: string; results: BloodResult[] }> = {};
    bloodResults.forEach((b) => {
      if (!map[b.test_name]) map[b.test_name] = { testName: b.test_name, results: [] };
      map[b.test_name].results.push(b);
    });
    return Object.values(map);
  }, [bloodResults]);

  const allTestNames = useMemo(() => grouped.map((g) => g.testName), [grouped]);

  const getTrended = (testName: string): TrendedResult => {
    const results = bloodResults.filter((r) => r.test_name === testName);
    return {
      testName,
      latest: results[0]?.result_value ?? null,
      previous: results[1]?.result_value ?? null,
    };
  };

  const toggleTest = (name: string) => {
    setSelectedTests((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name); else next.add(name);
      return next;
    });
  };

  const toggleMicro = (idx: number) => {
    setSelectedMicro((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx); else next.add(idx);
      return next;
    });
  };

  const getAge = (p: Patient) => {
    if (p.age != null) return p.age;
    if (!p.date_of_birth) return null;
    return Math.floor((Date.now() - new Date(p.date_of_birth).getTime()) / (1000 * 60 * 60 * 24 * 365.25));
  };

  const getLOS = (p: Patient) => {
    if (!p.date_of_admission) return null;
    return Math.floor((Date.now() - new Date(p.date_of_admission).getTime()) / (1000 * 60 * 60 * 24));
  };

  const fetchTestGroups = async (names: string[]) => {
    if (names.length === 0) return;
    setGroupingLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("group-blood-tests", {
        body: { testNames: names },
      });
      if (!error && data?.groups) {
        setTestGroups(data.groups);
      }
    } catch (e) {
      console.error("Failed to group tests:", e);
    } finally {
      setGroupingLoading(false);
    }
  };

  const handleReady = async () => {
    const selectedNames = Array.from(selectedTests);
    await fetchTestGroups(selectedNames);
    setReady(true);
  };

  const selectedTrended = useMemo(() => Array.from(selectedTests).map(getTrended), [selectedTests, bloodResults]);
  const selectedMicroItems = useMemo(() => microData.filter((_, i) => selectedMicro.has(i)), [microData, selectedMicro]);

  // Group selected trended results by AI categories
  const groupedTrended = useMemo(() => {
    if (!testGroups || selectedTrended.length === 0) {
      return [{ category: "Blood Investigations", tests: selectedTrended }];
    }
    const result: { category: string; tests: TrendedResult[] }[] = [];
    const placed = new Set<string>();
    for (const [category, names] of Object.entries(testGroups)) {
      const tests = names
        .filter((n) => selectedTests.has(n))
        .map(getTrended);
      if (tests.length > 0) {
        result.push({ category, tests });
        tests.forEach((t) => placed.add(t.testName));
      }
    }
    const remaining = selectedTrended.filter((t) => !placed.has(t.testName));
    if (remaining.length > 0) {
      result.push({ category: "Other", tests: remaining });
    }
    return result;
  }, [testGroups, selectedTrended, selectedTests]);

  if (loading || !patient) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-white text-black print-root">
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 12mm; }
          * { box-sizing: border-box !important; }
          html, body { height: auto; overflow: visible; margin: 0; padding: 0; width: 100%; max-width: 100%; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .print-hide { display: none !important; }
          .print-root { width: 100% !important; max-width: 100% !important; overflow: hidden !important; padding: 0 !important; margin: 0 !important; }
          .print-container { max-width: 100% !important; width: 100% !important; padding: 0 !important; margin: 0 !important; }
          table { font-size: 10px !important; width: 100% !important; max-width: 100% !important; table-layout: fixed !important; word-wrap: break-word !important; overflow-wrap: break-word !important; border-collapse: collapse !important; }
          th, td { padding: 4px 6px !important; overflow: hidden !important; text-overflow: ellipsis !important; }
          .micro-card { padding: 8px !important; }
          .micro-sens-table { margin-left: 0 !important; max-width: 100% !important; }
        }
      `}</style>

      {/* Controls */}
      <div className="print-hide sticky top-0 z-10 bg-background border-b border-border p-3 flex items-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => { if (ready) { setReady(false); setTestGroups(null); } else navigate(`/patient/${id}`); }}>
          <ArrowLeft className="h-4 w-4 mr-1" /> {ready ? "Edit" : "Back"}
        </Button>
        {!ready ? (
          <Button size="sm" onClick={handleReady} disabled={groupingLoading} className="bg-green-600 hover:bg-green-700 text-white">
            {groupingLoading ? "Grouping..." : <><Check className="h-4 w-4 mr-1" /> Ready</>}
          </Button>
        ) : (
          <Button size="sm" onClick={() => window.print()} className="bg-green-600 hover:bg-green-700 text-white">
            <Printer className="h-4 w-4 mr-1" /> Print
          </Button>
        )}
        {!ready && <span className="text-xs text-gray-400 ml-2">Toggle results to include, then press Ready</span>}
      </div>

      {/* Content */}
      <div className="p-6 mx-auto print-container" style={{ maxWidth: "780px" }}>
        {/* Patient header */}
        <div className="mb-4">
          <h1 className="text-lg font-bold">
            {patient.name} {patient.surname || ""}
          </h1>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600 mt-1">
            {patient.medical_record_number && <span>ID: {patient.medical_record_number}</span>}
            {patient.ward && <span>Ward: {patient.ward}</span>}
            {patient.bed && <span>Bed: {patient.bed}</span>}
            {getAge(patient) != null && <span>Age: {getAge(patient)}</span>}
            {getLOS(patient) != null && <span>LOS: {getLOS(patient)}d</span>}
            {patient.diagnosis && <span>Dx: {patient.diagnosis}</span>}
          </div>
          <p className="text-xs text-gray-400 mt-1">
            {new Date().toLocaleDateString("en-GB", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" })}
          </p>
        </div>

        {!ready ? (
          /* Toggle view */
          <div className="space-y-4">
            {/* Blood investigations */}
            {allTestNames.length > 0 && (
              <div>
                <h2 className="text-sm font-semibold mb-2">Blood Investigations</h2>
                <div className="flex flex-wrap gap-2">
                  {allTestNames.map((name) => {
                    const t = getTrended(name);
                    const isSelected = selectedTests.has(name);
                    return (
                      <label
                        key={name}
                        className={`flex items-center gap-1.5 cursor-pointer rounded px-2 py-1 text-xs border ${
                          isSelected ? "bg-green-50 border-green-200" : "bg-gray-50 border-gray-200 opacity-60"
                        }`}
                      >
                        <Checkbox checked={isSelected} onCheckedChange={() => toggleTest(name)} className="h-3 w-3" />
                        <span className="font-medium">{name}:</span>
                        {t.previous != null && <span className="text-gray-400">{t.previous}</span>}
                        <TrendArrow latest={t.latest} previous={t.previous} rangeLow={ranges[name]?.low} rangeHigh={ranges[name]?.high} />
                        <span>{t.latest ?? "—"}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Microbiology */}
            {microData.length > 0 && (
              <div>
                <h2 className="text-sm font-semibold mb-2">Microbiology</h2>
                <div className="flex flex-wrap gap-2">
                  {microData.map((m, idx) => {
                    const isSelected = selectedMicro.has(idx);
                    const orgNames = m.organisms.map((o) => o.name).join(", ");
                    return (
                      <label
                        key={idx}
                        className={`flex items-center gap-1.5 cursor-pointer rounded px-2 py-1 text-xs border ${
                          isSelected ? "bg-purple-50 border-purple-200" : "bg-gray-50 border-gray-200 opacity-60"
                        }`}
                      >
                        <Checkbox checked={isSelected} onCheckedChange={() => toggleMicro(idx)} className="h-3 w-3" />
                        <span className="font-medium italic">{m.specimenType}</span>
                        {orgNames && <span className="text-gray-500 truncate max-w-[150px]">{orgNames}</span>}
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {allTestNames.length === 0 && microData.length === 0 && (
              <p className="text-gray-400 text-sm">No results available for this patient.</p>
            )}
          </div>
        ) : (
          /* Print preview */
          <div className="space-y-6 text-sm">
            {/* Blood investigations grouped by category */}
            {selectedTrended.length > 0 && (
              <div className="space-y-5">
                <h2 className="font-bold text-base mb-1">Blood Investigations</h2>
                {groupedTrended.map((group) => (
                  <div key={group.category}>
                    <h3 className="font-semibold text-sm text-gray-700 mb-1">{group.category}</h3>
                    <table className="w-full text-sm border-collapse border border-gray-300 mb-2">
                      <thead>
                        <tr className="bg-gray-100">
                          <th className="border border-gray-300 px-3 py-2 text-left font-semibold" style={{ width: "30%" }}>Test</th>
                          <th className="border border-gray-300 px-3 py-2 text-right font-semibold" style={{ width: "20%" }}>Previous</th>
                          <th className="border border-gray-300 px-3 py-2 text-center font-semibold" style={{ width: "10%" }}>Trend</th>
                          <th className="border border-gray-300 px-3 py-2 text-right font-semibold" style={{ width: "20%" }}>Latest</th>
                          <th className="border border-gray-300 px-3 py-2 text-center font-semibold" style={{ width: "20%" }}>Range</th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.tests.map((t) => {
                          const range = ranges[t.testName];
                          const rangeStr = range ? `${range.low ?? ''}–${range.high ?? ''}` : '—';
                          const outOfRange = range && t.latest != null && (
                            (range.low != null && t.latest < range.low) || (range.high != null && t.latest > range.high)
                          );
                          return (
                            <tr key={t.testName}>
                              <td className="border border-gray-300 px-3 py-1.5 font-medium">{t.testName}</td>
                              <td className="border border-gray-300 px-3 py-1.5 text-right text-gray-500">{t.previous ?? "—"}</td>
                              <td className="border border-gray-300 px-3 py-1.5 text-center">
                                <TrendArrow latest={t.latest} previous={t.previous} rangeLow={range?.low} rangeHigh={range?.high} />
                              </td>
                              <td className={`border border-gray-300 px-3 py-1.5 text-right font-semibold ${outOfRange ? 'text-red-600' : ''}`}>{t.latest ?? "—"}</td>
                              <td className="border border-gray-300 px-3 py-1.5 text-center text-gray-400 text-xs">{rangeStr}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            )}

            {/* Microbiology - fully fleshed out */}
            {selectedMicroItems.length > 0 && (
              <div>
                <h2 className="font-bold text-base mb-3">Microbiology Results</h2>
                <div className="space-y-5">
                  {selectedMicroItems.map((m, i) => (
                    <div key={i} className="border border-gray-200 rounded p-4 micro-card">
                      <div className="flex items-baseline gap-3 mb-3">
                        <span className="font-bold text-sm">{m.specimenType}</span>
                        <span className="text-gray-500 text-xs">
                          Date: {new Date(m.specimenDate).toLocaleDateString("en-GB", { day: "2-digit", month: "long", year: "numeric" })}
                        </span>
                        <span className="text-xs capitalize px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 font-medium">
                          {m.status}
                        </span>
                      </div>

                      {m.organisms.length === 0 ? (
                        <p className="text-gray-400 text-xs italic">No organisms isolated</p>
                      ) : (
                        <div className="space-y-4">
                          {m.organisms.map((org, oi) => (
                            <div key={oi}>
                              <p className="font-semibold text-sm mb-1.5">
                                {m.organisms.length > 1 ? `${oi + 1}. ` : ""}{org.name}
                              </p>
                              {org.sensitivities.length > 0 ? (
                                <table className="w-full text-xs border-collapse border border-gray-200 ml-2 micro-sens-table" style={{ maxWidth: "400px" }}>
                                  <thead>
                                    <tr className="bg-gray-50">
                                      <th className="border border-gray-200 px-3 py-1.5 text-left font-semibold">Antibiotic</th>
                                      <th className="border border-gray-200 px-3 py-1.5 text-center font-semibold w-32">Sensitivity</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {org.sensitivities.map((s, si) => {
                                      const rowBg = s.result === "S" ? "#f0fdf4"
                                        : s.result === "R" ? "#fef2f2"
                                        : s.result === "I" ? "#fefce8" : "transparent";
                                      return (
                                        <tr key={si} style={{ backgroundColor: rowBg }}>
                                          <td className="border border-gray-200 px-3 py-1.5 font-medium">{s.antibiotic}</td>
                                          <td className="border border-gray-200 px-3 py-1.5 text-center">
                                            <SensitivityTag result={s.result} />
                                            <span className="ml-1 text-gray-500">
                                              ({s.result === "S" ? "Sensitive" : s.result === "R" ? "Resistant" : s.result === "I" ? "Intermediate" : s.result})
                                            </span>
                                          </td>
                                        </tr>
                                      );
                                    })}
                                  </tbody>
                                </table>
                              ) : (
                                <p className="text-gray-400 text-xs italic ml-2">No sensitivities recorded</p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedTrended.length === 0 && selectedMicroItems.length === 0 && (
              <p className="text-gray-400">No results selected.</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
