import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTeams } from "@/hooks/useTeams";
import { useUserRole } from "@/hooks/useUserRole";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CalendarCheck, Trash2 } from "lucide-react";
import AppHeader from "@/components/AppHeader";
import AddOutpatientEntryDialog from "@/components/outpatient/AddOutpatientEntryDialog";
import ScanOutpatientListDialog from "@/components/outpatient/ScanOutpatientListDialog";
import { toast } from "sonner";
import { format, addDays, startOfDay } from "date-fns";

interface OutpatientEntry {
  id: string;
  patient_name: string;
  patient_surname: string | null;
  patient_id_number: string | null;
  reason: string | null;
  comments: string | null;
  list_type: string;
  clinic_date: string | null;
  created_at: string;
}

function getNextMondayDate(): string {
  const now = new Date();
  const day = now.getDay(); // 0=Sun,1=Mon,...6=Sat
  const offset = day === 1 ? 0 : ((8 - day) % 7);
  const monday = startOfDay(addDays(now, offset));
  return format(monday, "yyyy-MM-dd");
}

function formatMondayLabel(dateStr: string): string {
  const parts = dateStr.split("-");
  return `Monday ${parts[2]}/${parts[1]}/${parts[0]}`;
}

export default function OutpatientListPage() {
  const { teams, selectedTeamId, setSelectedTeamId, loading: teamsLoading } = useTeams();
  const { permissions } = useUserRole();
  const [entries, setEntries] = useState<OutpatientEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const mondayDate = useMemo(() => getNextMondayDate(), []);

  const fetchEntries = async () => {
    if (!selectedTeamId) return;
    setLoading(true);
    const { data } = await supabase
      .from("outpatient_list_entries")
      .select("*")
      .eq("team_id", selectedTeamId)
      .order("created_at");
    setEntries((data as OutpatientEntry[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    if (selectedTeamId) fetchEntries();
  }, [selectedTeamId]);

  const mondayEntries = entries.filter(
    (e) => e.list_type === "monday_clinic" && e.clinic_date === mondayDate
  );
  const followUpEntries = entries.filter((e) => e.list_type === "follow_up");

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("outpatient_list_entries").delete().eq("id", id);
    if (error) toast.error(error.message);
    else fetchEntries();
  };

  if (teamsLoading) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading...</div>;
  }

  const totalCount = mondayEntries.length + followUpEntries.length;

  return (
    <div className="min-h-screen bg-background">
      <AppHeader
        left={
          <>
            <CalendarCheck className="h-5 w-5 text-primary shrink-0" />
            <h1 className="text-xl font-bold tracking-tight truncate">Outpatients</h1>
            <Badge variant="secondary">{totalCount}</Badge>
          </>
        }
      />

      <main className="mx-auto max-w-6xl p-4 space-y-6">
        {loading ? (
          <div className="text-center text-muted-foreground py-12">Loading...</div>
        ) : (
          <>
            {/* Monday Clinic Section */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <CardTitle className="text-lg">{formatMondayLabel(mondayDate)}</CardTitle>
                <div className="flex items-center gap-2">
                  {selectedTeamId && permissions.canWrite && (
                    <>
                      <ScanOutpatientListDialog
                        teamId={selectedTeamId}
                        clinicDate={mondayDate}
                        onAdded={fetchEntries}
                      />
                      <AddOutpatientEntryDialog
                        teamId={selectedTeamId}
                        listType="monday_clinic"
                        clinicDate={mondayDate}
                        onAdded={fetchEntries}
                      />
                    </>
                  )}
                  <Badge variant="secondary">{mondayEntries.length}</Badge>
                </div>
              </CardHeader>
              <CardContent className={mondayEntries.length === 0 ? "py-4" : "p-0"}>
                {mondayEntries.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center">No patients for this Monday.</p>
                ) : (
                  <EntryTable entries={mondayEntries} onDelete={handleDelete} canWrite={permissions.canWrite} />
                )}
              </CardContent>
            </Card>

            {/* Follow Ups Section */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <CardTitle className="text-lg">Follow Ups</CardTitle>
                <div className="flex items-center gap-2">
                  {selectedTeamId && permissions.canWrite && (
                    <AddOutpatientEntryDialog
                      teamId={selectedTeamId}
                      listType="follow_up"
                      onAdded={fetchEntries}
                    />
                  )}
                  <Badge variant="secondary">{followUpEntries.length}</Badge>
                </div>
              </CardHeader>
              <CardContent className={followUpEntries.length === 0 ? "py-4" : "p-0"}>
                {followUpEntries.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center">No follow-up patients.</p>
                ) : (
                  <EntryTable entries={followUpEntries} onDelete={handleDelete} canWrite={permissions.canWrite} />
                )}
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}

function EntryTable({
  entries,
  onDelete,
  canWrite,
}: {
  entries: OutpatientEntry[];
  onDelete: (id: string) => void;
  canWrite: boolean;
}) {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Surname</TableHead>
            <TableHead>ID</TableHead>
            <TableHead>Reason</TableHead>
            <TableHead>Comments</TableHead>
            {canWrite && <TableHead className="w-10"></TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {entries.map((e) => (
            <TableRow key={e.id}>
              <TableCell className="font-medium">{e.patient_name}</TableCell>
              <TableCell>{e.patient_surname || "—"}</TableCell>
              <TableCell className="text-muted-foreground">{e.patient_id_number || "—"}</TableCell>
              <TableCell>{e.reason || "—"}</TableCell>
              <TableCell className="text-muted-foreground max-w-[200px] truncate">{e.comments || "—"}</TableCell>
              {canWrite && (
                <TableCell>
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onDelete(e.id)}>
                    <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                  </Button>
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
