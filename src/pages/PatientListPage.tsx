import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useTeams } from "@/hooks/useTeams";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Users, ArrowUpDown, ChevronUp, ChevronDown, Printer, TrendingUp, TrendingDown, RefreshCw } from "lucide-react";
import AppHeader from "@/components/AppHeader";
import type { Tables } from "@/integrations/supabase/types";
import AddPatientDialog from "@/components/dashboard/AddPatientDialog";
import EditPatientDialog from "@/components/dashboard/EditPatientDialog";
import { useUserRole } from "@/hooks/useUserRole";

type Patient = Tables<"patients">;
type BloodResult = Tables<"blood_results">;

// Canonical test names to display, with display label and canonical DB name(s) to match
const BLOOD_TESTS: { label: string; names: string[] }[] = [
  { label: "WBC", names: ["WBC", "White Blood Count", "White Cell Count", "WCC", "Leukocytes", "Leucocytes", "White Blood Cells", "Total WBC"] },
  { label: "Neut", names: ["Neutrophils", "Neut", "Neutrophil Count", "Neutrophil"] },
  { label: "Hb", names: ["Hb", "Haemoglobin", "Hemoglobin", "HGB"] },
  { label: "CRP", names: ["CRP", "C-Reactive Protein"] },
  { label: "Cr", names: ["Cr", "Creatinine"] },
  { label: "eGFR", names: ["eGFR", "GFR"] },
  { label: "K", names: ["K", "Potassium"] },
  { label: "Na", names: ["Na", "Sodium"] },
  { label: "ESR", names: ["ESR", "Erythrocyte Sedimentation Rate"] },
  { label: "Trop", names: ["Troponin", "Trop", "Troponin I", "Troponin T", "hsTrop", "hs-Troponin"] },
  { label: "BNP", names: ["Nt-proBNP", "NT-proBNP", "BNP", "proBNP", "NT proBNP"] },
  { label: "D-Dim", names: ["D-Dimer", "D Dimer", "DDimer"] },
];

const SORT_COLUMNS = [
  { key: "ward", label: "Ward" },
  { key: "bed", label: "Bed" },
  { key: "name", label: "Name" },
  { key: "surname", label: "Surname" },
  { key: "id", label: "ID" },
  { key: "age", label: "Age" },
  { key: "los", label: "LOS" },
];

// For each patient × test, hold the last two values sorted by collected_at desc
type TestTrend = { prev: number | null; latest: number | null };
type PatientBloodMap = Record<string, Record<string, TestTrend>>; // patientId → testLabel → trend

function matchTestLabel(testName: string): string | null {
  const lower = testName.toLowerCase();
  for (const t of BLOOD_TESTS) {
    if (t.names.some((n) => n.toLowerCase() === lower)) return t.label;
  }
  return null;
}

function TrendChip({ label, trend }: { label: string; trend: TestTrend | undefined }) {
  if (!trend || trend.latest == null) return null;

  const { prev, latest } = trend;
  const hasPrev = prev != null && prev !== latest;

  let Arrow: React.ReactNode = null;
  if (hasPrev) {
    const up = latest > prev!;
    Arrow = up ? (
      <TrendingUp className="inline h-2.5 w-2.5 shrink-0 text-destructive" />
    ) : (
      <TrendingDown className="inline h-2.5 w-2.5 shrink-0 text-primary" />
    );
  }

  return (
    <span className="inline-flex items-center gap-0.5 rounded border border-border bg-muted/50 px-1.5 py-0.5 text-xs whitespace-nowrap">
      <span className="text-muted-foreground font-medium">{label}:</span>
      {hasPrev && <span className="text-muted-foreground">{prev}</span>}
      {Arrow}
      <span className="font-semibold text-foreground">{latest}</span>
    </span>
  );
}

export default function PatientListPage() {
  const navigate = useNavigate();
  const { selectedTeamId, loading: teamsLoading } = useTeams();
  const { permissions } = useUserRole();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [bloodMap, setBloodMap] = useState<PatientBloodMap>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sortKey, setSortKey] = useState("ward");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchPatients();
    setRefreshing(false);
  };

  const fetchPatients = async () => {
    if (!selectedTeamId) return;
    setLoading(true);

    const { data: patientData } = await supabase
      .from("patients")
      .select("*")
      .eq("team_id", selectedTeamId)
      .order("name");

    const pts = patientData || [];
    setPatients(pts);

    if (pts.length > 0) {
      const ids = pts.map((p) => p.id);
      // Fetch latest blood results for all patients in one query, ordered newest first
      const { data: bloodData } = await supabase
        .from("blood_results")
        .select("patient_id, test_name, result_value, collected_at")
        .in("patient_id", ids)
        .order("collected_at", { ascending: false });

      // Build map: patientId → testLabel → [latest, penultimate]
      const map: PatientBloodMap = {};
      for (const row of bloodData || []) {
        const label = matchTestLabel(row.test_name);
        if (!label) continue;
        if (!map[row.patient_id]) map[row.patient_id] = {};
        const existing = map[row.patient_id][label];
        if (!existing) {
          map[row.patient_id][label] = { prev: null, latest: row.result_value };
        } else if (existing.prev == null && row.result_value !== existing.latest) {
          map[row.patient_id][label] = { ...existing, prev: row.result_value };
        }
      }
      setBloodMap(map);
    }

    setLoading(false);
  };

  useEffect(() => {
    if (selectedTeamId) fetchPatients();
  }, [selectedTeamId]);

  const inpatients = patients
    .filter((p) => !p.discharged_at)
    .filter((p) => p.ward && p.ward.trim() !== "");

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const getLOS = (p: Patient) => {
    if (!p.date_of_admission) return null;
    return Math.floor((Date.now() - new Date(p.date_of_admission).getTime()) / (1000 * 60 * 60 * 24));
  };

  const getAge = (p: Patient) => {
    if (p.age != null) return p.age;
    if (!p.date_of_birth) return null;
    return Math.floor((Date.now() - new Date(p.date_of_birth).getTime()) / (1000 * 60 * 60 * 24 * 365.25));
  };

  const sortedPatients = useMemo(() => [...inpatients].sort((a, b) => {
    const dir = sortDir === "asc" ? 1 : -1;
    let av: any, bv: any;
    switch (sortKey) {
      case "name": av = a.name?.toLowerCase() || ""; bv = b.name?.toLowerCase() || ""; break;
      case "surname": av = a.surname?.toLowerCase() || ""; bv = b.surname?.toLowerCase() || ""; break;
      case "id": av = a.medical_record_number?.toLowerCase() || ""; bv = b.medical_record_number?.toLowerCase() || ""; break;
      case "ward": av = a.ward?.toLowerCase() || ""; bv = b.ward?.toLowerCase() || ""; break;
      case "bed": av = a.bed?.toLowerCase() || ""; bv = b.bed?.toLowerCase() || ""; break;
      case "diagnosis": av = a.diagnosis?.toLowerCase() || ""; bv = b.diagnosis?.toLowerCase() || ""; break;
      case "age": av = getAge(a) ?? 999; bv = getAge(b) ?? 999; break;
      case "los": av = getLOS(a) ?? -1; bv = getLOS(b) ?? -1; break;
      default: av = a.name?.toLowerCase() || ""; bv = b.name?.toLowerCase() || "";
    }
    if (av < bv) return -1 * dir;
    if (av > bv) return 1 * dir;
    return 0;
  }), [inpatients, sortKey, sortDir]);

  const SortIcon = ({ col }: { col: string }) => {
    if (sortKey !== col) return <ArrowUpDown className="inline ml-1 h-3 w-3 opacity-40" />;
    return sortDir === "asc" ? <ChevronUp className="inline ml-1 h-3 w-3" /> : <ChevronDown className="inline ml-1 h-3 w-3" />;
  };

  if (teamsLoading) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader
        left={
          <>
            <Users className="h-5 w-5 text-primary shrink-0" />
            <h1 className="text-xl font-bold tracking-tight truncate">Patient List</h1>
            <Badge variant="secondary">{inpatients.length}</Badge>
          </>
        }
        right={
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={handleRefresh}
              disabled={refreshing}
            >
              <RefreshCw className={`h-4 w-4 mr-1 ${refreshing ? "animate-spin" : ""}`} />
              {refreshing ? "Refreshing…" : "Refresh"}
            </Button>
            {selectedTeamId && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => navigate(`/patients/print?teamId=${selectedTeamId}`)}
              >
                <Printer className="h-4 w-4 mr-1" /> Print View
              </Button>
            )}
            {selectedTeamId && permissions.canWrite && (
              <AddPatientDialog teamId={selectedTeamId} onAdded={fetchPatients} />
            )}
          </>
        }
      />

      <main className="mx-auto max-w-[1600px] p-4">
        {loading ? (
          <div className="text-center text-muted-foreground py-12">Loading...</div>
        ) : (
          <Card>
            <CardContent className={inpatients.length === 0 ? "py-8" : "p-0"}>
              {inpatients.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center">No inpatients.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table className="min-w-[900px] text-sm">
                    <TableHeader>
                      <TableRow>
                        {SORT_COLUMNS.map((col) => (
                          <TableHead
                            key={col.key}
                            className="cursor-pointer select-none whitespace-nowrap hover:text-foreground px-3 py-2"
                            onClick={() => toggleSort(col.key)}
                          >
                            {col.label}<SortIcon col={col.key} />
                          </TableHead>
                        ))}
                        <TableHead className="px-3 py-2 text-muted-foreground text-xs font-semibold">Investigations</TableHead>
                        <TableHead className="px-2" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sortedPatients.map((p) => {
                        const pBlood = bloodMap[p.id] || {};
                        return (
                          <TableRow
                            key={p.id}
                            className="cursor-pointer hover:bg-secondary/50"
                            onClick={() => navigate(`/patient/${p.id}`)}
                          >
                            <TableCell className="whitespace-nowrap px-3 py-2">
                              <Badge variant="outline">{p.ward}</Badge>
                            </TableCell>
                            <TableCell className="whitespace-nowrap px-3 py-2">{p.bed || "—"}</TableCell>
                            <TableCell className="font-medium whitespace-nowrap px-3 py-2">{p.name}</TableCell>
                            <TableCell className="whitespace-nowrap px-3 py-2">{p.surname || "—"}</TableCell>
                            <TableCell className="text-muted-foreground whitespace-nowrap px-3 py-2">
                              {p.medical_record_number || "—"}
                            </TableCell>
                            <TableCell className="whitespace-nowrap px-3 py-2">
                              {getAge(p) != null ? getAge(p) : "—"}
                            </TableCell>
                            <TableCell className="whitespace-nowrap px-3 py-2">
                              {getLOS(p) != null ? `${getLOS(p)}d` : "—"}
                            </TableCell>
                             {/* Inline investigations list */}
                            <TableCell className="px-3 py-2">
                              <div className="flex flex-wrap gap-1">
                                {BLOOD_TESTS.map((t) =>
                                  pBlood[t.label]?.latest != null ? (
                                    <TrendChip key={t.label} label={t.label} trend={pBlood[t.label]} />
                                  ) : null
                                )}
                                {Object.keys(pBlood).length === 0 && (
                                  <span className="text-xs text-muted-foreground/50">No results</span>
                                )}
                              </div>
                            </TableCell>
                            <TableCell
                              className="px-2 py-2"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {permissions.canWrite && (
                                <EditPatientDialog patient={p} onUpdated={fetchPatients} />
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
