import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useTeams } from "@/hooks/useTeams";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowLeft, Users } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";
import AddPatientDialog from "@/components/dashboard/AddPatientDialog";
import EditPatientDialog from "@/components/dashboard/EditPatientDialog";
import { useUserRole } from "@/hooks/useUserRole";

type Patient = Tables<"patients">;

export default function PatientListPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { teams, selectedTeam, selectedTeamId, setSelectedTeamId, loading: teamsLoading } = useTeams();
  const { permissions } = useUserRole();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);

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

  const activePatients = patients.filter((p) => !p.discharged_at);
  const inpatients = activePatients.filter((p) => p.ward && p.ward.trim() !== "");
  const outpatients = activePatients.filter((p) => !p.ward || p.ward.trim() === "");

  if (teamsLoading) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <Users className="h-5 w-5 text-primary" />
            <h1 className="text-xl font-bold tracking-tight">Patient List</h1>
          </div>
          <div className="flex items-center gap-2">
            <Select value={selectedTeamId || ""} onValueChange={setSelectedTeamId}>
              <SelectTrigger className="w-44 h-9">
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

      <main className="mx-auto max-w-6xl p-4 space-y-6">
        {loading ? (
          <div className="text-center text-muted-foreground py-12">Loading...</div>
        ) : (
          <>
            {/* Inpatients */}
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <CardTitle className="text-lg">Inpatients</CardTitle>
                  <Badge variant="secondary">{inpatients.length}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                {inpatients.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4">No inpatients.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Name</TableHead>
                          <TableHead>Surname</TableHead>
                          <TableHead>ID</TableHead>
                          <TableHead>Ward</TableHead>
                          <TableHead>Bed</TableHead>
                          <TableHead>Diagnosis</TableHead>
                          <TableHead>DOB</TableHead>
                          <TableHead>Admitted</TableHead>
                          <TableHead></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {inpatients.map((p) => (
                          <TableRow key={p.id} className="cursor-pointer hover:bg-secondary/50" onClick={() => navigate(`/patient/${p.id}`)}>
                            <TableCell className="font-medium">{p.name}</TableCell>
                            <TableCell>{p.surname || "—"}</TableCell>
                            <TableCell className="text-muted-foreground">{p.medical_record_number || "—"}</TableCell>
                            <TableCell><Badge variant="outline">{p.ward}</Badge></TableCell>
                            <TableCell>{p.bed || "—"}</TableCell>
                            <TableCell>{p.diagnosis || "—"}</TableCell>
                            <TableCell className="text-muted-foreground">{p.date_of_birth || "—"}</TableCell>
                            <TableCell className="text-muted-foreground">{p.date_of_admission || "—"}</TableCell>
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

            {/* Outpatients */}
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2">
                  <CardTitle className="text-lg">Outpatients</CardTitle>
                  <Badge variant="secondary">{outpatients.length}</Badge>
                </div>
              </CardHeader>
              <CardContent>
                {outpatients.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4">No outpatients.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Name</TableHead>
                          <TableHead>Surname</TableHead>
                          <TableHead>ID</TableHead>
                          <TableHead>Diagnosis</TableHead>
                          <TableHead>DOB</TableHead>
                          <TableHead></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {outpatients.map((p) => (
                          <TableRow key={p.id} className="cursor-pointer hover:bg-secondary/50" onClick={() => navigate(`/patient/${p.id}`)}>
                            <TableCell className="font-medium">{p.name}</TableCell>
                            <TableCell>{p.surname || "—"}</TableCell>
                            <TableCell className="text-muted-foreground">{p.medical_record_number || "—"}</TableCell>
                            <TableCell>{p.diagnosis || "—"}</TableCell>
                            <TableCell className="text-muted-foreground">{p.date_of_birth || "—"}</TableCell>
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
          </>
        )}
      </main>
    </div>
  );
}
