import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useTeams } from "@/hooks/useTeams";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowLeft, Users, ArrowUpDown, ChevronUp, ChevronDown } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";
import AddPatientDialog from "@/components/dashboard/AddPatientDialog";
import EditPatientDialog from "@/components/dashboard/EditPatientDialog";
import { useUserRole } from "@/hooks/useUserRole";

type Patient = Tables<"patients">;

const COLUMNS = [
  { key: "ward", label: "Ward" },
  { key: "bed", label: "Bed" },
  { key: "name", label: "Name" },
  { key: "surname", label: "Surname" },
  { key: "id", label: "ID" },
  { key: "age", label: "Age" },
  { key: "los", label: "LOS" },
  { key: "diagnosis", label: "Diagnosis" },
];

export default function PatientListPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { teams, selectedTeamId, setSelectedTeamId, loading: teamsLoading } = useTeams();
  const { permissions } = useUserRole();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortKey, setSortKey] = useState("ward");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const fetchPatients = async () => {
    if (!selectedTeamId) return;
    setLoading(true);
    const { data } = await supabase
      .from("patients")
      .select("*")
      .eq("team_id", selectedTeamId)
      .order("name");
    setPatients(data || []);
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

  const sortedPatients = [...inpatients].sort((a, b) => {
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
  });

  const SortIcon = ({ col }: { col: string }) => {
    if (sortKey !== col) return <ArrowUpDown className="inline ml-1 h-3 w-3 opacity-40" />;
    return sortDir === "asc" ? <ChevronUp className="inline ml-1 h-3 w-3" /> : <ChevronDown className="inline ml-1 h-3 w-3" />;
  };

  if (teamsLoading) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <Button variant="ghost" size="icon" onClick={() => navigate("/")} className="shrink-0">
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <Users className="h-5 w-5 text-primary shrink-0" />
            <h1 className="text-xl font-bold tracking-tight truncate">Patient List</h1>
            <Badge variant="secondary">{inpatients.length}</Badge>
          </div>
          <div className="flex items-center gap-2">
            <Select value={selectedTeamId || ""} onValueChange={setSelectedTeamId}>
              <SelectTrigger className="w-36 h-9">
                <SelectValue placeholder="Select team" />
              </SelectTrigger>
              <SelectContent>
                {teams.map((t) => (
                  <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedTeamId && permissions.canWrite && (
              <AddPatientDialog teamId={selectedTeamId} onAdded={fetchPatients} />
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl p-4">
        {loading ? (
          <div className="text-center text-muted-foreground py-12">Loading...</div>
        ) : (
          <Card>
            <CardContent className={inpatients.length === 0 ? "py-8" : "p-0"}>
              {inpatients.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center">No inpatients.</p>
              ) : (
                <div className="overflow-x-auto -mx-4 sm:mx-0">
                  <Table className="min-w-[700px]">
                    <TableHeader>
                      <TableRow>
                        {COLUMNS.map((col) => (
                          <TableHead
                            key={col.key}
                            className="cursor-pointer select-none whitespace-nowrap hover:text-foreground"
                            onClick={() => toggleSort(col.key)}
                          >
                            {col.label}<SortIcon col={col.key} />
                          </TableHead>
                        ))}
                        <TableHead></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sortedPatients.map((p) => (
                        <TableRow key={p.id} className="cursor-pointer hover:bg-secondary/50" onClick={() => navigate(`/patient/${p.id}`)}>
                          <TableCell className="whitespace-nowrap"><Badge variant="outline">{p.ward}</Badge></TableCell>
                          <TableCell className="whitespace-nowrap">{p.bed || "—"}</TableCell>
                          <TableCell className="font-medium whitespace-nowrap">{p.name}</TableCell>
                          <TableCell className="whitespace-nowrap">{p.surname || "—"}</TableCell>
                          <TableCell className="text-muted-foreground whitespace-nowrap">{p.medical_record_number || "—"}</TableCell>
                          <TableCell className="whitespace-nowrap">{getAge(p) != null ? getAge(p) : "—"}</TableCell>
                          <TableCell className="whitespace-nowrap">{getLOS(p) != null ? `${getLOS(p)}d` : "—"}</TableCell>
                          <TableCell className="max-w-[200px] truncate">{p.diagnosis || "—"}</TableCell>
                          <TableCell onClick={(e) => e.stopPropagation()}>
                            {permissions.canWrite && <EditPatientDialog patient={p} onUpdated={fetchPatients} />}
                          </TableCell>
                        </TableRow>
                      ))}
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
