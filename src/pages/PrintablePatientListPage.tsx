import { useEffect, useState, useMemo } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Printer, Check, ArrowUp, ArrowDown, Minus, RotateCcw } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { useResizableColumns } from "@/hooks/useResizableColumns";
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

  if (rangeLow != null || rangeHigh != null) {
    const latestInRange = (rangeLow == null || latest >= rangeLow) && (rangeHigh == null || latest <= rangeHigh);
    const prevInRange = (rangeLow == null || previous >= rangeLow) && (rangeHigh == null || previous <= rangeHigh);
    if (latestInRange) {
      return isUp ? <ArrowUp className="inline h-3 w-3 text-green-600" /> : <ArrowDown className="inline h-3 w-3 text-green-600" />;
    }
    const latestDist = rangeLow != null && latest < rangeLow ? rangeLow - latest : rangeHigh != null && latest > rangeHigh ? latest - rangeHigh : 0;
    const prevDist = prevInRange ? 0 : rangeLow != null && previous < rangeLow ? rangeLow - previous : rangeHigh != null && previous > rangeHigh ? previous - rangeHigh : 0;
    if (latestDist < prevDist) {
      return isUp ? <ArrowUp className="inline h-3 w-3 text-green-600" /> : <ArrowDown className="inline h-3 w-3 text-green-600" />;
    }
    return isUp ? <ArrowUp className="inline h-3 w-3 text-red-500" /> : <ArrowDown className="inline h-3 w-3 text-red-500" />;
  }

  if (isUp) return <ArrowUp className="inline h-3 w-3 text-red-500" />;
  return <ArrowDown className="inline h-3 w-3 text-green-600" />;
}

function SensitivityTag({ result }: { result: string }) {
  const colors: Record<string, string> = {
    S: "color: green",
    R: "color: red",
    I: "color: #b8860b",
  };
  const labels: Record<string, string> = { S: "S", R: "R", I: "I" };
  return <span style={{ fontWeight: 600, ...(colors[result] ? { color: result === "S" ? "green" : result === "R" ? "red" : "#b8860b" } : {}) }}>{labels[result] || result}</span>;
}

export default function PrintablePatientListPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const teamId = searchParams.get("teamId");
  const [patients, setPatients] = useState<Patient[]>([]);
  const [bloodResults, setBloodResults] = useState<Record<string, BloodResult[]>>({});
  const [microData, setMicroData] = useState<Record<string, MicroSummary[]>>({});
  const [ranges, setRanges] = useState<Record<string, { low: number | null; high: number | null }>>({});
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [teamName, setTeamName] = useState<string>("");
  const [selectedTests, setSelectedTests] = useState<Record<string, Set<string>>>({});
  const [selectedMicro, setSelectedMicro] = useState<Record<string, Set<number>>>({});
  const [orientation, setOrientation] = useState<"landscape" | "portrait">("landscape");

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

        // Blood results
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

        // Fetch ranges
        const { data: rangeData } = await supabase.from("blood_test_ranges").select("test_name, range_low, range_high");
        const rangeMap: Record<string, { low: number | null; high: number | null }> = {};
        (rangeData || []).forEach((r) => {
          rangeMap[r.test_name] = { low: r.range_low, high: r.range_high };
        });
        setRanges(rangeMap);
        // Default: only key tests selected per patient
        const KEY_PATTERNS = [
          /^(wcc|wbc|white\s*cell)/i,
          /^neutrophils?$/i,
          /^(hb|haemoglobin|hemoglobin)$/i,
          /^(platelets?|plt)$/i,
          /^creatinine$/i,
          /^(k|potassium)$/i,
          /^(na|sodium)$/i,
          /^(egfr|estimated\s*gfr)$/i,
          /^(crp|c-reactive\s*protein)$/i,
        ];
        const isKeyTest = (name: string) => KEY_PATTERNS.some((p) => p.test(name));
        const defaults: Record<string, Set<string>> = {};
        inpatients.forEach((p) => {
          const tests = new Set<string>();
          (grouped[p.id] || []).forEach((b) => {
            if (isKeyTest(b.test_name)) tests.add(b.test_name);
          });
          defaults[p.id] = tests;
        });
        setSelectedTests(defaults);

        // Microbiology data
        const { data: cultures } = await supabase
          .from("microbiology_cultures")
          .select("*")
          .in("patient_id", ids)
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

          const microGrouped: Record<string, MicroSummary[]> = {};
          cultures.forEach((c) => {
            if (!microGrouped[c.patient_id]) microGrouped[c.patient_id] = [];
            const cOrgs = orgsByC[c.id] || [];
            microGrouped[c.patient_id].push({
              specimenType: c.specimen_type,
              specimenDate: c.specimen_date,
              status: c.status,
              organisms: cOrgs.map((o) => ({
                name: o.name,
                sensitivities: sensMap[o.id] || [],
              })),
            });
          });
          setMicroData(microGrouped);

          // Default: no micro selected
          const microDefaults: Record<string, Set<number>> = {};
          inpatients.forEach((p) => {
            microDefaults[p.id] = new Set();
          });
          setSelectedMicro(microDefaults);
        }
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

  const toggleMicro = (patientId: string, idx: number) => {
    setSelectedMicro((prev) => {
      const current = new Set(prev[patientId] || []);
      if (current.has(idx)) current.delete(idx);
      else current.add(idx);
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
    if (count <= 10) return "9pt";
    if (count <= 15) return "8pt";
    if (count <= 20) return "7.5pt";
    if (count <= 30) return "7pt";
    return "6pt";
  }, [patients.length]);

  const noteSpacing = useMemo(() => {
    const count = patients.length;
    if (count <= 10) return "14px";
    if (count <= 15) return "10px";
    if (count <= 20) return "6px";
    return "4px";
  }, [patients.length]);

  const COLUMNS = useMemo(() => [
    { key: "ward", label: "Ward", minWidth: 2 },
    { key: "bed", label: "Bed", minWidth: 2 },
    { key: "name", label: "Name", minWidth: 3 },
    { key: "surname", label: "Surname", minWidth: 3 },
    { key: "id", label: "ID", minWidth: 3 },
    { key: "age", label: "Age", minWidth: 2 },
    { key: "los", label: "LOS", minWidth: 2 },
    { key: "investigations", label: "Investigations", minWidth: 10 },
  ], []);

  const DEFAULT_WIDTHS = useMemo(() => [3, 2, 5, 5, 6, 2, 2, 75], []);
  const { widths, onMouseDown, onDoubleClick, containerRef, tableRef, resetWidths } = useResizableColumns(COLUMNS, DEFAULT_WIDTHS);

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading...</div>;
  }

  const previewMaxWidth = orientation === "landscape" ? "287mm" : "190mm";

  return (
    <div className="min-h-screen bg-white text-black">
      {/* Print styles */}
      <style>{`
        @media print {
          @page { size: A4 ${orientation}; margin: 5mm; }
          html, body { height: auto; overflow: visible; margin: 0; padding: 0; width: 100%; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .print-hide { display: none !important; }
          .print-container { max-width: 100% !important; padding: 0 !important; width: 100% !important; margin: 0 !important; }
          .print-table { font-size: ${printFontSize}; width: 100% !important; table-layout: auto; border-collapse: collapse; color: black !important; }
          .print-table th, .print-table td { padding: 1px 3px; white-space: nowrap; color: black !important; }
          .print-table th:last-child, .print-table td:last-child { width: 99%; white-space: normal; word-wrap: break-word; }
          .print-table tbody tr { page-break-inside: avoid; }
          .print-table span, .print-table svg, .print-table .text-gray-400, .print-table .text-gray-500, .print-table .text-red-500, .print-table .text-green-600 { color: black !important; stroke: black !important; fill: none !important; }
          .resize-handle { display: none !important; }
          * { box-sizing: border-box; }
        }
        /* Preview styles — mirror print look */
        .print-table { table-layout: auto; border-collapse: collapse; color: black; }
        .print-table th, .print-table td { padding: 1px 3px; white-space: nowrap; color: black; }
        .print-table th:last-child, .print-table td:last-child { width: 99%; white-space: normal; word-wrap: break-word; }
        .print-table span, .print-table svg { color: black !important; stroke: black !important; }
        .resize-handle {
          position: absolute; right: -4px; top: 0; bottom: 0; width: 9px;
          cursor: col-resize; z-index: 2; background: transparent; transition: background 0.15s;
        }
        .resize-handle:hover, .resize-handle:active { background: rgba(59,130,246,0.35); border-radius: 2px; }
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
        <Button variant="ghost" size="sm" onClick={resetWidths} className="print-hide" title="Reset column widths">
          <RotateCcw className="h-3.5 w-3.5 mr-1" /> Reset columns
        </Button>
        {/* Orientation toggle */}
        <div className="flex items-center gap-1 ml-2 border rounded px-1">
          <Button
            variant={orientation === "landscape" ? "default" : "ghost"}
            size="sm"
            className="h-6 text-xs px-2"
            onClick={() => setOrientation("landscape")}
          >
            Landscape
          </Button>
          <Button
            variant={orientation === "portrait" ? "default" : "ghost"}
            size="sm"
            className="h-6 text-xs px-2"
            onClick={() => setOrientation("portrait")}
          >
            Portrait
          </Button>
        </div>
        <span className="text-sm text-gray-500 ml-2">{patients.length} patients</span>
        {!ready && <span className="text-xs text-gray-400 ml-2">Drag column borders to resize · Toggle investigations · Press Ready</span>}
      </div>

      {/* A4 preview */}
      <div ref={containerRef} className="p-4 mx-auto print-container" style={{ maxWidth: previewMaxWidth }}>
        <div className="flex items-baseline justify-between mb-0.5">
          <h1 className="text-lg font-bold print:text-sm">
            Patient List for {teamName || "—"}
          </h1>
          <span className="text-sm text-gray-600 font-medium print:text-xs">{patients.length} patients</span>
        </div>
        <p className="text-xs text-gray-500 mb-3">
          {new Date().toLocaleDateString("en-GB", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" })}
        </p>

        <table ref={tableRef} className="w-full text-xs border-collapse border border-gray-300 print-table">
          <thead>
            <tr className="bg-gray-100">
              {COLUMNS.map((col, i) => (
                <th
                  key={col.key}
                  style={{ width: `${widths[i]}%`, position: "relative" }}
                  className="border border-gray-300 px-1 py-1 text-left"
                >
                  {col.label}
                  {i < COLUMNS.length - 1 && (
                    <div className="resize-handle print-hide" onMouseDown={(e) => onMouseDown(i, e)} onDoubleClick={() => onDoubleClick(i)} />
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {patients.map((p) => {
              const allTests = getPatientTests(p.id);
              const selected = selectedTests[p.id] || new Set();
              const trendedResults = selectedTestsForPatient(p.id);
              const patientMicro = microData[p.id] || [];
              const selMicro = selectedMicro[p.id] || new Set();

              return (
                <tr key={p.id} className="even:bg-gray-50 align-top" style={{ borderBottom: `${noteSpacing} solid transparent` }}>
                  <td className="border border-gray-300 px-1 py-1 whitespace-nowrap">{p.ward || "—"}</td>
                  <td className="border border-gray-300 px-1 py-1 whitespace-nowrap">{p.bed ? p.bed.replace(/room\s*\d+\s*/i, "").trim() || p.bed : "—"}</td>
                  <td className="border border-gray-300 px-1 py-1 font-medium">{p.name}</td>
                  <td className="border border-gray-300 px-1 py-1">{p.surname || "—"}</td>
                  <td className="border border-gray-300 px-1 py-1 text-[10px]">{p.medical_record_number || "—"}</td>
                  <td className="border border-gray-300 px-1 py-1">{getAge(p) ?? "—"}</td>
                  <td className="border border-gray-300 px-1 py-1">{getLOS(p) != null ? `${getLOS(p)}d` : "—"}</td>
                  <td className="border border-gray-300 px-1 py-1">
                    {ready ? (
                      /* Final print view */
                      <div className="space-y-1">
                        {/* Blood investigations */}
                        {trendedResults.length > 0 && (
                          <div className="flex flex-wrap gap-x-3 gap-y-0.5">
                            {trendedResults.map((t) => (
                              <span key={t.testName} className="whitespace-nowrap">
                                <span className="font-medium">{t.testName}:</span>{" "}
                                {t.previous != null && (
                                  <span className="text-gray-400">{t.previous} </span>
                                )}
                                <TrendArrow latest={t.latest} previous={t.previous} rangeLow={ranges[t.testName]?.low} rangeHigh={ranges[t.testName]?.high} />{" "}
                                <span>{t.latest ?? "—"}</span>
                              </span>
                            ))}
                          </div>
                        )}
                        {/* Microbiology */}
                        {patientMicro.filter((_, i) => selMicro.has(i)).length > 0 && (
                          <>
                            <hr className="border-t border-gray-300 my-1" />
                            <p className="text-center font-semibold text-[0.85em] italic">Microbiology Results</p>
                            {patientMicro.filter((_, i) => selMicro.has(i)).map((m, i) => (
                              <div key={i} className="text-[0.85em]">
                                <span className="font-medium italic">{m.specimenType}</span>
                                <span className="text-gray-400"> ({new Date(m.specimenDate).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })})</span>
                                {m.organisms.map((org, oi) => (
                                  <span key={oi}>
                                    {" "}<span className="font-medium">{org.name}</span>
                                    {org.sensitivities.length > 0 && (
                                      <span className="text-gray-500">
                                        {" ["}
                                        {org.sensitivities.map((s, si) => (
                                          <span key={si}>
                                            {si > 0 && ", "}
                                            {s.antibiotic} <SensitivityTag result={s.result} />
                                          </span>
                                        ))}
                                        {"]"}
                                      </span>
                                    )}
                                    {oi < m.organisms.length - 1 && ";"}
                                  </span>
                                ))}
                              </div>
                            ))}
                          </>
                        )}
                        {trendedResults.length === 0 && patientMicro.filter((_, i) => selMicro.has(i)).length === 0 && (
                          <span className="text-gray-400">—</span>
                        )}
                      </div>
                    ) : (
                      /* Editing view */
                      <div className="space-y-2">
                        {/* Blood tests */}
                        {allTests.length > 0 && (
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
                        {/* Microbiology toggles */}
                        {patientMicro.length > 0 && (
                          <div className="flex flex-wrap gap-x-3 gap-y-1">
                            {patientMicro.map((m, idx) => {
                              const isSelected = selMicro.has(idx);
                              const orgNames = m.organisms.map((o) => o.name).join(", ");
                              return (
                                <label
                                  key={idx}
                                  className={`print-hide flex items-center gap-1 cursor-pointer rounded px-1 py-0.5 text-xs ${
                                    isSelected ? "bg-purple-50 border border-purple-200" : "bg-gray-50 border border-gray-200 opacity-60"
                                  }`}
                                >
                                  <Checkbox
                                    checked={isSelected}
                                    onCheckedChange={() => toggleMicro(p.id, idx)}
                                    className="h-3 w-3"
                                  />
                                  <span className="font-medium italic">{m.specimenType}</span>
                                  {orgNames && <span className="text-gray-500 truncate max-w-[120px]">{orgNames}</span>}
                                </label>
                              );
                            })}
                          </div>
                        )}
                        {allTests.length === 0 && patientMicro.length === 0 && (
                          <span className="text-gray-400">—</span>
                        )}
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
