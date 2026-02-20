import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useTeams } from "@/hooks/useTeams";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Archive, FileText, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import AppHeader from "@/components/AppHeader";
import WriteDischargeLetterDialog from "@/components/discharge/WriteDischargeLetterDialog";
import type { Tables } from "@/integrations/supabase/types";

type Patient = Tables<"patients">;

export default function DischargeArchivePage() {
  const navigate = useNavigate();
  const { teams, selectedTeamId, setSelectedTeamId, loading: teamsLoading } = useTeams();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const fetchDischarged = async () => {
    if (!selectedTeamId) return;
    setLoading(true);
    const { data } = await supabase
      .from("patients")
      .select("*")
      .eq("team_id", selectedTeamId)
      .not("discharged_at", "is", null)
      .order("discharged_at", { ascending: false });
    setPatients(data || []);
    setLoading(false);
  };

  useEffect(() => {
    if (selectedTeamId) fetchDischarged();
  }, [selectedTeamId]);

  const filtered = patients.filter((p) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      p.name?.toLowerCase().includes(q) ||
      p.surname?.toLowerCase().includes(q) ||
      p.medical_record_number?.toLowerCase().includes(q) ||
      p.discharge_type?.toLowerCase().includes(q) ||
      p.diagnosis?.toLowerCase().includes(q)
    );
  });

  const deletePatient = async (e: React.MouseEvent, patient: Patient) => {
    e.stopPropagation();
  };

  const confirmDelete = async (patientId: string) => {
    const { error } = await supabase.from("patients").delete().eq("id", patientId);
    if (error) {
      toast.error("Failed to delete patient: " + error.message);
    } else {
      toast.success("Patient deleted");
      fetchDischarged();
    }
  };

  if (teamsLoading) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader
        left={
          <>
            <Archive className="h-5 w-5 text-primary shrink-0" />
            <h1 className="text-xl font-bold tracking-tight truncate">Discharge Archive</h1>
          </>
        }
        right={null}
      />

      <main className="mx-auto max-w-6xl p-4 space-y-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search discharged patients..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        {loading ? (
          <div className="text-center text-muted-foreground py-12">Loading...</div>
        ) : filtered.length === 0 ? (
          <Card>
            <CardContent className="py-8">
              <p className="text-sm text-muted-foreground text-center">
                {search ? "No matching discharged patients." : "No discharged patients yet."}
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Surname</TableHead>
                      <TableHead>ID</TableHead>
                      <TableHead>Diagnosis</TableHead>
                      <TableHead>Discharge Type</TableHead>
                      <TableHead>Discharged On</TableHead>
                      <TableHead className="w-10"></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((p) => (
                      <TableRow
                        key={p.id}
                        className="cursor-pointer hover:bg-secondary/50"
                        onClick={() => navigate(`/patient/${p.id}`)}
                      >
                        <TableCell className="font-medium">{p.name}</TableCell>
                        <TableCell>{p.surname || "—"}</TableCell>
                        <TableCell className="text-muted-foreground">{p.medical_record_number || "—"}</TableCell>
                        <TableCell>{p.diagnosis || "—"}</TableCell>
                        <TableCell><Badge variant="outline">{p.discharge_type || "—"}</Badge></TableCell>
                        <TableCell className="text-muted-foreground">
                          {p.discharged_at ? new Date(p.discharged_at).toLocaleDateString() : "—"}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                          <WriteDischargeLetterDialog
                            patient={p}
                            trigger={
                              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => e.stopPropagation()}>
                                <FileText className="h-4 w-4 text-muted-foreground hover:text-primary" />
                              </Button>
                            }
                          />
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => e.stopPropagation()}>
                                <Trash2 className="h-4 w-4 text-muted-foreground hover:text-destructive" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete patient permanently?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  This will permanently delete <strong>{p.name} {p.surname}</strong> and all associated data (blood results, notes, microbiology, radiology, etc.). This action cannot be undone.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => confirmDelete(p.id)}>
                                  Delete permanently
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
