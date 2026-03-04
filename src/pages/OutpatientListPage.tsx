import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTeams } from "@/hooks/useTeams";
import { useUserRole } from "@/hooks/useUserRole";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CalendarCheck, Trash2, CalendarDays, Printer, Mail, CalendarClock, Plus, FileText, Eye, Pencil } from "lucide-react";
import AppHeader from "@/components/AppHeader";
import AddOutpatientEntryDialog from "@/components/outpatient/AddOutpatientEntryDialog";
import ScanOutpatientListDialog from "@/components/outpatient/ScanOutpatientListDialog";
import EditOutpatientEntryDialog from "@/components/outpatient/EditOutpatientEntryDialog";
import ScheduleAppointmentDialog from "@/components/outpatient/ScheduleAppointmentDialog";
import OutpatientVisitDialog from "@/components/outpatient/OutpatientVisitDialog";
import { toast } from "sonner";
import { format, addDays, startOfDay } from "date-fns";
import { useNavigate } from "react-router-dom";

interface OutpatientVisit {
  id: string;
  patient_name: string;
  patient_surname: string | null;
  patient_id_number: string | null;
  visit_type: string;
  reason_for_visit: string | null;
  pmh: string | null;
  dh: string | null;
  investigations: string | null;
  observations: string | null;
  plan: string | null;
  reviewer_name: string | null;
  reviewer_reg: string | null;
  created_at: string;
}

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
  patient_id?: string | null;
  mop_timeframe?: string | null;
}

function getNextMondayDate(): string {
  const now = new Date();
  const day = now.getDay(); // 0=Sun,1=Mon,...6=Sat
  const offset = day === 1 ? 0 : ((8 - day) % 7);
  const monday = startOfDay(addDays(now, offset));
  return format(monday, "yyyy-MM-dd");
}

function formatClinicDateLabel(dateStr: string): string {
  const date = new Date(dateStr + "T00:00:00");
  const dayName = format(date, "EEEE");
  return `${dayName} ${format(date, "dd/MM/yyyy")}`;
}

export default function OutpatientListPage() {
  const { teams, selectedTeamId, setSelectedTeamId, loading: teamsLoading } = useTeams();
  const { permissions } = useUserRole();
  const navigate = useNavigate();
  const [entries, setEntries] = useState<OutpatientEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const defaultMonday = useMemo(() => getNextMondayDate(), []);
  const [mondayDate, setMondayDate] = useState(defaultMonday);
  const [calendarOpen, setCalendarOpen] = useState(false);

  // Email settings
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);
  const [editSenderEmail, setEditSenderEmail] = useState("");
  const [editSenderName, setEditSenderName] = useState("");
  const [editRegNumber, setEditRegNumber] = useState("");
  const [editGrade, setEditGrade] = useState("");

  // Schedule appointment dialog
  const [scheduleOpen, setScheduleOpen] = useState(false);

  // Visit templates
  const [visits, setVisits] = useState<OutpatientVisit[]>([]);
  const [visitDialogOpen, setVisitDialogOpen] = useState(false);
  const [editingVisit, setEditingVisit] = useState<OutpatientVisit | null>(null);

  const handleDateSelect = (date: Date | undefined) => {
    if (date) {
      setMondayDate(format(date, "yyyy-MM-dd"));
      setCalendarOpen(false);
    }
  };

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

  const fetchVisits = async () => {
    if (!selectedTeamId) return;
    const { data } = await supabase
      .from("outpatient_visits")
      .select("*")
      .eq("team_id", selectedTeamId)
      .order("created_at", { ascending: false });
    setVisits((data as OutpatientVisit[]) || []);
  };

  useEffect(() => {
    if (selectedTeamId) {
      fetchEntries();
      fetchVisits();
    }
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

  const handleDeleteVisit = async (id: string) => {
    const { error } = await supabase.from("outpatient_visits").delete().eq("id", id);
    if (error) toast.error(error.message);
    else fetchVisits();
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
        right={
          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setScheduleOpen(true)}>
              <CalendarClock className="h-4 w-4" />
              Schedule Appointment
            </Button>
            <Button variant="ghost" size="icon" onClick={() => {
              setEditSenderEmail(localStorage.getItem("default-sender-email") || "");
              setEditSenderName(localStorage.getItem("default-sender-name") || "");
              setEditRegNumber(localStorage.getItem("user-registration-number") || "");
              setEditGrade(localStorage.getItem("user-grade") || "");
              setEmailDialogOpen(true);
            }} title="App Settings">
              <Mail className="h-4 w-4" />
            </Button>
          </div>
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
                <div className="flex items-center gap-2">
                  <CardTitle className="text-lg">{formatClinicDateLabel(mondayDate)}</CardTitle>
                  <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                    <PopoverTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-7 w-7">
                        <CalendarDays className="h-4 w-4 text-muted-foreground" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={new Date(mondayDate + "T00:00:00")}
                        onSelect={handleDateSelect}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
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
                  {selectedTeamId && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const teamName = teams.find((t) => t.id === selectedTeamId)?.name || "";
                        navigate(`/outpatients/print?teamId=${selectedTeamId}&date=${mondayDate}&teamName=${encodeURIComponent(teamName)}`);
                      }}
                    >
                      <Printer className="h-4 w-4 mr-1" />
                      Print
                    </Button>
                  )}
                  <Badge variant="secondary">{mondayEntries.length}</Badge>
                </div>
              </CardHeader>
              <CardContent className={mondayEntries.length === 0 ? "py-4" : "p-0"}>
                {mondayEntries.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center">No patients for this Monday.</p>
                ) : (
                  <EntryTable entries={mondayEntries} onDelete={handleDelete} onUpdated={fetchEntries} canWrite={permissions.canWrite} />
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
                  <EntryTable entries={followUpEntries} onDelete={handleDelete} onUpdated={fetchEntries} canWrite={permissions.canWrite} showPatientLink />
                )}
              </CardContent>
            </Card>

            {/* Visits Section */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <CardTitle className="text-lg">Visit Templates</CardTitle>
                </div>
                <div className="flex items-center gap-2">
                  {selectedTeamId && permissions.canWrite && (
                    <Button size="sm" variant="outline" onClick={() => { setEditingVisit(null); setVisitDialogOpen(true); }}>
                      <Plus className="mr-1 h-4 w-4" /> New Visit
                    </Button>
                  )}
                  <Badge variant="secondary">{visits.length}</Badge>
                </div>
              </CardHeader>
              <CardContent className={visits.length === 0 ? "py-4" : "p-0"}>
                {visits.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center">No visit templates yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Name</TableHead>
                          <TableHead>ID</TableHead>
                          <TableHead>Type</TableHead>
                          <TableHead>Reason</TableHead>
                          <TableHead>Date</TableHead>
                          {permissions.canWrite && <TableHead className="w-28"></TableHead>}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {visits.map((v) => (
                          <TableRow key={v.id}>
                            <TableCell className="font-medium">{v.patient_name} {v.patient_surname || ""}</TableCell>
                            <TableCell className="text-muted-foreground">{v.patient_id_number || "—"}</TableCell>
                            <TableCell><Badge variant="outline">{v.visit_type === "new" ? "New" : "Follow Up"}</Badge></TableCell>
                            <TableCell className="max-w-[200px] truncate">{v.reason_for_visit || "—"}</TableCell>
                            <TableCell className="text-muted-foreground text-xs whitespace-nowrap">{new Date(v.created_at).toLocaleDateString("en-GB")}</TableCell>
                            {permissions.canWrite && (
                              <TableCell>
                                <div className="flex items-center gap-1">
                                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setEditingVisit(v); setVisitDialogOpen(true); }} title="Edit">
                                    <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                                  </Button>
                                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => navigate(`/outpatients/visit/${v.id}/print`)} title="Print">
                                    <Printer className="h-3.5 w-3.5 text-muted-foreground" />
                                  </Button>
                                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleDeleteVisit(v.id)}>
                                    <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                                  </Button>
                                </div>
                              </TableCell>
                            )}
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

      {/* Schedule Appointment Dialog */}
      <ScheduleAppointmentDialog
        open={scheduleOpen}
        onOpenChange={setScheduleOpen}
        onSaved={fetchEntries}
      />

      {/* Outpatient Visit Dialog */}
      {selectedTeamId && (
        <OutpatientVisitDialog
          open={visitDialogOpen}
          onOpenChange={setVisitDialogOpen}
          teamId={selectedTeamId}
          existingVisit={editingVisit}
          onSaved={fetchVisits}
        />
      )}

      <Dialog open={emailDialogOpen} onOpenChange={setEmailDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>App Settings</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1">
              <Label>Your Email Address</Label>
              <Input
                type="email"
                value={editSenderEmail}
                onChange={(e) => setEditSenderEmail(e.target.value)}
                placeholder="e.g. your.email@hospital.mt"
              />
              <p className="text-xs text-muted-foreground">Used as default sender for appointment requests</p>
            </div>
            <div className="space-y-1">
              <Label>Sign-off Name</Label>
              <Input
                value={editSenderName}
                onChange={(e) => setEditSenderName(e.target.value)}
                placeholder="e.g. Adrian Fenech"
              />
              <p className="text-xs text-muted-foreground">Name used to sign off template emails &amp; auto-fill reviewer</p>
            </div>
            <div className="space-y-1">
              <Label>Registration Number</Label>
              <Input
                value={editRegNumber}
                onChange={(e) => setEditRegNumber(e.target.value)}
                placeholder="e.g. 4895"
              />
              <p className="text-xs text-muted-foreground">Your medical registration number — used across the app</p>
            </div>
            <div className="space-y-1">
              <Label>Grade / Title</Label>
              <Input
                value={editGrade}
                onChange={(e) => setEditGrade(e.target.value)}
                placeholder="e.g. HST Infectious Diseases"
              />
              <p className="text-xs text-muted-foreground">Your professional grade — auto-fills consult reviewer title</p>
            </div>
            <Button
              className="w-full"
              onClick={() => {
                localStorage.setItem("default-sender-email", editSenderEmail.trim());
                localStorage.setItem("default-sender-name", editSenderName.trim());
                localStorage.setItem("user-registration-number", editRegNumber.trim());
                localStorage.setItem("user-grade", editGrade.trim());
                toast.success("Settings saved");
                setEmailDialogOpen(false);
              }}
            >
              Save
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EntryTable({
  entries,
  onDelete,
  onUpdated,
  canWrite,
  showPatientLink = false,
}: {
  entries: OutpatientEntry[];
  onDelete: (id: string) => void;
  onUpdated: () => void;
  canWrite: boolean;
  showPatientLink?: boolean;
}) {
  const navigate = useNavigate();

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Surname</TableHead>
            <TableHead>ID</TableHead>
            {showPatientLink && <TableHead>Submitted</TableHead>}
            {showPatientLink && <TableHead>MOP Timeframe</TableHead>}
            <TableHead>Reason</TableHead>
            <TableHead>Comments</TableHead>
            {canWrite && <TableHead className="w-20"></TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {entries.map((e) => {
            const isLinked = showPatientLink && !!e.patient_id;
            return (
              <TableRow
                key={e.id}
                className={isLinked ? "cursor-pointer hover:bg-accent/60" : ""}
                onClick={isLinked ? () => navigate(`/patient/${e.patient_id}`) : undefined}
              >
                <TableCell className="font-medium">{e.patient_name}</TableCell>
                <TableCell>{e.patient_surname || "—"}</TableCell>
                <TableCell className="text-muted-foreground">{e.patient_id_number || "—"}</TableCell>
                {showPatientLink && (
                  <TableCell className="text-muted-foreground text-xs whitespace-nowrap">
                    {new Date(e.created_at).toLocaleDateString("en-GB")}
                  </TableCell>
                )}
                {showPatientLink && (
                  <TableCell className="text-muted-foreground">{e.mop_timeframe || "—"}</TableCell>
                )}
                <TableCell>{e.reason || "—"}</TableCell>
                <TableCell className="text-muted-foreground max-w-[200px] truncate">{e.comments || "—"}</TableCell>
                {canWrite && (
                  <TableCell onClick={(ev) => ev.stopPropagation()}>
                    <div className="flex items-center gap-1">
                      <EditOutpatientEntryDialog entry={e} onUpdated={onUpdated} />
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => onDelete(e.id)}>
                        <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                      </Button>
                    </div>
                  </TableCell>
                )}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
