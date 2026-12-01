import { useEffect, useState, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useTeams } from "@/hooks/useTeams";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Cross, LogOut, Users, ClipboardList, Stethoscope, CalendarCheck, ArrowUpDown, ChevronUp, ChevronDown, Settings, Mail, Plus, Star, SlidersHorizontal, RotateCcw } from "lucide-react";
import AppHeader from "@/components/AppHeader";
import TagInput from "@/components/dashboard/TagInput";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";
import AddPatientDialog from "@/components/dashboard/AddPatientDialog";
import EditPatientDialog from "@/components/dashboard/EditPatientDialog";
import AddConsultDialog from "@/components/dashboard/AddConsultDialog";

import SmartUploadDialog from "@/components/dashboard/SmartUploadDialog";
import { useUserRole } from "@/hooks/useUserRole";
import {
  DASHBOARD_CARDS_STORAGE_KEY,
  dashboardCardLabels,
  defaultDashboardCardVisibility,
  readDashboardCardVisibility,
  writeDashboardCardVisibility,
  type DashboardCardKey,
  type DashboardCardVisibility,
} from "@/lib/dashboardCards";

type Patient = Tables<"patients">;
type Task = Tables<"tasks">;

export default function Dashboard() {
  const { signOut, user } = useAuth();
  const navigate = useNavigate();
  const { teams, selectedTeam, selectedTeamId, setSelectedTeamId, loading: teamsLoading } = useTeams();
  const { role, permissions } = useUserRole();

  const [patients, setPatients] = useState<Patient[]>([]);
  const [allPatients, setAllPatients] = useState<Patient[]>([]);
  const [profiles, setProfiles] = useState<Tables<"profiles">[]>([]);
  const [tasks, setTasks] = useState<(Task & { patient_name?: string })[]>([]);
  const [consults, setConsults] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortKey, setSortKey] = useState<string>("ward");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [visibleCards, setVisibleCards] = useState<DashboardCardVisibility>(() =>
    readDashboardCardVisibility(localStorage),
  );

  const toggleDashboardCard = (key: DashboardCardKey) => {
    setVisibleCards((current) => {
      const next = { ...current, [key]: !current[key] };
      writeDashboardCardVisibility(localStorage, next);
      return next;
    });
  };

  const showAllDashboardCards = () => {
    const next = { ...defaultDashboardCardVisibility };
    localStorage.removeItem(DASHBOARD_CARDS_STORAGE_KEY);
    setVisibleCards(next);
  };

  // Add task dialog
  const [addTaskOpen, setAddTaskOpen] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDesc, setNewTaskDesc] = useState("");
  const [newTaskPriority, setNewTaskPriority] = useState("medium");
  const [newTaskPatientId, setNewTaskPatientId] = useState("none");
  const [newTaskAssignee, setNewTaskAssignee] = useState("none");
  const [newTaskDueDate, setNewTaskDueDate] = useState("");
  const [newTaskTags, setNewTaskTags] = useState<string[]>([]);
  const [newTaskPtName, setNewTaskPtName] = useState("");
  const [newTaskPtSurname, setNewTaskPtSurname] = useState("");
  const [newTaskPtMrn, setNewTaskPtMrn] = useState("");

  // Edit name dialog
  const [nameDialogOpen, setNameDialogOpen] = useState(false);
  const [editFullName, setEditFullName] = useState("");
  const [editPrefix, setEditPrefix] = useState("");

  // Email settings dialog
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);
  const [editSenderEmail, setEditSenderEmail] = useState("");
  const [editSenderName, setEditSenderName] = useState("");
  const [editRegNumber, setEditRegNumber] = useState("");
  const [editGrade, setEditGrade] = useState("");

  const getPrefix = () => user?.user_metadata?.name_prefix ?? localStorage.getItem("name-prefix") ?? "Dr";

  const handleOpenNameDialog = () => {
    setEditFullName(user?.user_metadata?.full_name || "");
    setEditPrefix(getPrefix());
    setNameDialogOpen(true);
  };

  const handleSaveName = async () => {
    const trimmed = editFullName.trim();
    if (!trimmed) { toast.error("Name cannot be empty"); return; }
    const prefix = editPrefix.trim();
    const { error } = await supabase.auth.updateUser({ data: { full_name: trimmed, name_prefix: prefix } });
    if (error) { toast.error(error.message); return; }
    localStorage.setItem("name-prefix", prefix);
    if (user) {
      await supabase.from("profiles").update({ full_name: trimmed }).eq("user_id", user.id);
    }
    toast.success("Name updated");
    setNameDialogOpen(false);
    window.location.reload();
  };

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
    const diff = Date.now() - new Date(p.date_of_admission).getTime();
    return Math.floor(diff / (1000 * 60 * 60 * 24));
  };

  const getAge = (p: Patient) => {
    if (p.age != null) return p.age;
    if (!p.date_of_birth) return null;
    const diff = Date.now() - new Date(p.date_of_birth).getTime();
    return Math.floor(diff / (1000 * 60 * 60 * 24 * 365.25));
  };

  const sortPatients = (list: Patient[]) => {
    const sorted = [...list];
    const dir = sortDir === "asc" ? 1 : -1;
    sorted.sort((a, b) => {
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
    return sorted;
  };

  const SortIcon = ({ col }: { col: string }) => {
    if (sortKey !== col) return <ArrowUpDown className="inline ml-1 h-3 w-3 opacity-40" />;
    return sortDir === "asc" ? <ChevronUp className="inline ml-1 h-3 w-3" /> : <ChevronDown className="inline ml-1 h-3 w-3" />;
  };

  const fetchDashboardData = async () => {
    if (!selectedTeamId) return;
    setLoading(true);

    const [patientsRes, allPatientsRes, tasksRes, consultsRes, profilesRes] = await Promise.all([
      supabase
        .from("patients")
        .select("*")
        .eq("team_id", selectedTeamId)
        .order("name"),
      supabase
        .from("patients")
        .select("id, name, surname, medical_record_number"),
      supabase
        .from("tasks")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("consults")
        .select("*")
        .eq("team_id", selectedTeamId)
        .order("created_at", { ascending: false }),
      supabase
        .from("profiles")
        .select("*"),
    ]);

    const patientsData = patientsRes.data || [];
    setPatients(patientsData);
    setAllPatients((allPatientsRes.data || []) as Patient[]);
    setProfiles(profilesRes.data || []);

    // Map ALL patient names for tasks (not just team patients)
    const patientMap: Record<string, string> = {};
    (allPatientsRes.data || []).forEach((p: any) => {
      patientMap[p.id] = `${p.name} ${p.surname || ""}`.trim();
    });

    // Show all tasks (no team filtering)
    setTasks(
      (tasksRes.data || []).map((t) => ({
        ...t,
        patient_name: t.patient_id ? patientMap[t.patient_id] : undefined,
      }))
    );

    setConsults(consultsRes.data || []);
    setLoading(false);
  };

  const addTask = async (e: React.FormEvent) => {
    e.preventDefault();
    let finalPatientId: string | null = newTaskPatientId === "none" ? null : newTaskPatientId;

    if (newTaskPatientId === "__new__") {
      if (!newTaskPtName.trim()) { toast.error("Patient name is required"); return; }
      const { data: created, error: pErr } = await supabase
        .from("patients")
        .insert({ name: newTaskPtName.trim(), surname: newTaskPtSurname.trim() || null, medical_record_number: newTaskPtMrn.trim() || null, created_by: user?.id })
        .select("id")
        .single();
      if (pErr) { toast.error(pErr.message); return; }
      finalPatientId = created.id;
    }

    const { error } = await supabase.from("tasks").insert({
      title: newTaskTitle,
      description: newTaskDesc || null,
      priority: newTaskPriority,
      patient_id: finalPatientId,
      assigned_to: newTaskAssignee === "none" ? null : newTaskAssignee,
      due_date: newTaskDueDate || null,
      created_by: user?.id,
      tags: newTaskTags,
    } as any);
    if (error) toast.error(error.message);
    else {
      toast.success("Task added");
      setAddTaskOpen(false);
      setNewTaskTitle(""); setNewTaskDesc(""); setNewTaskPriority("medium"); setNewTaskPatientId("none");
      setNewTaskAssignee("none"); setNewTaskDueDate(""); setNewTaskTags([]);
      setNewTaskPtName(""); setNewTaskPtSurname(""); setNewTaskPtMrn("");
      fetchDashboardData();
    }
  };

  const allTaskTags = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach(t => ((t as any).tags || []).forEach((tag: string) => set.add(tag)));
    return Array.from(set).sort();
  }, [tasks]);

  useEffect(() => {
    if (selectedTeamId) fetchDashboardData();
  }, [selectedTeamId]);

  // Derived lists
  const activePatients = patients.filter((p) => !p.discharged_at);
  const inpatients = activePatients.filter((p) => p.ward && p.ward.trim() !== "");
  const outpatients = activePatients.filter((p) => !p.ward || p.ward.trim() === "");
  const activeTasks = tasks.filter((t) => t.status !== "done");

  const priorityColor: Record<string, string> = {
    high: "bg-destructive text-destructive-foreground",
    medium: "bg-secondary text-secondary-foreground",
    low: "bg-muted text-muted-foreground",
  };

  if (teamsLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        Loading...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <AppHeader
        left={
          <>
            <Cross className="h-6 w-6 shrink-0 text-primary" />
            <h1 className="text-xl font-bold tracking-tight truncate">IDBase</h1>
          </>
        }
        center={
          <p className="text-sm text-muted-foreground flex items-center gap-2">
            <button
              type="button"
              className="font-medium text-foreground truncate max-w-[200px] hover:underline cursor-pointer"
              onClick={handleOpenNameDialog}
            >
              {getPrefix()} {user?.user_metadata?.full_name || "User"}
            </button>
            <span className="text-xs px-1.5 py-0.5 rounded bg-muted text-muted-foreground">{role}</span>
          </p>
        }
        right={
          <div className="flex items-center gap-2">
            {selectedTeam && (
              <span className="text-sm text-muted-foreground">{selectedTeam.name} Team</span>
            )}
            <Button variant="ghost" size="icon" onClick={() => {
              setEditSenderEmail(localStorage.getItem("default-sender-email") || "");
              setEditSenderName(localStorage.getItem("default-sender-name") || "");
              setEditRegNumber(localStorage.getItem("user-registration-number") || "");
              setEditGrade(localStorage.getItem("user-grade") || "");
              setEmailDialogOpen(true);
            }} title="App Settings">
              <Mail className="h-4 w-4" />
            </Button>
            {role === "Consultant" && (
              <Button variant="ghost" size="icon" onClick={() => navigate("/admin/users")} title="User Management">
                <Settings className="h-4 w-4" />
              </Button>
            )}
            <Button variant="ghost" size="icon" onClick={signOut}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        }
      />

      <main className="mx-auto max-w-6xl p-4 space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Home overview</h2>
            <p className="text-sm text-muted-foreground">Choose the cards you want to see.</p>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-2">
                <SlidersHorizontal className="h-4 w-4" />
                Customise home
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>Show on home page</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {(Object.keys(dashboardCardLabels) as DashboardCardKey[]).map((key) => (
                <DropdownMenuCheckboxItem
                  key={key}
                  checked={visibleCards[key]}
                  onCheckedChange={() => toggleDashboardCard(key)}
                  onSelect={(event) => event.preventDefault()}
                >
                  {dashboardCardLabels[key]}
                </DropdownMenuCheckboxItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={showAllDashboardCards} className="gap-2">
                <RotateCcw className="h-4 w-4" />
                Show all cards
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {loading ? (
          <div className="text-center text-muted-foreground py-12">Loading dashboard...</div>
        ) : (
          <>
            <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            {/* ── Tasks ── */}
            {visibleCards.tasks && (
            <DashboardSection
              icon={<ClipboardList className="h-5 w-5 text-primary" />}
              title="Tasks"
              count={activeTasks.length}
              onTitleClick={() => navigate("/tasks")}
              action={
                permissions.canWrite ? (
                  <Dialog open={addTaskOpen} onOpenChange={setAddTaskOpen}>
                    <DialogTrigger asChild>
                      <Button size="sm" variant="outline"><Plus className="mr-1 h-4 w-4" /> Add</Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader><DialogTitle>New Task</DialogTitle></DialogHeader>
                      <form onSubmit={addTask} className="space-y-4">
                        <Input placeholder="Task title" value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} required />
                        <Textarea placeholder="Description (optional)" value={newTaskDesc} onChange={(e) => setNewTaskDesc(e.target.value)} rows={2} />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="text-xs text-muted-foreground mb-1 block">Priority</label>
                            <Select value={newTaskPriority} onValueChange={setNewTaskPriority}>
                              <SelectTrigger><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="high">High</SelectItem>
                                <SelectItem value="medium">Medium</SelectItem>
                                <SelectItem value="low">Low</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <label className="text-xs text-muted-foreground mb-1 block">Patient</label>
                            <Select value={newTaskPatientId} onValueChange={setNewTaskPatientId}>
                              <SelectTrigger><SelectValue placeholder="Patient" /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">No patient</SelectItem>
                                <SelectItem value="__new__" className="font-medium text-primary">+ New patient</SelectItem>
                                {allPatients.map(p => <SelectItem key={p.id} value={p.id}>{`${p.name} ${p.surname || ""}`.trim()}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <label className="text-xs text-muted-foreground mb-1 block">Assign to</label>
                            <Select value={newTaskAssignee} onValueChange={setNewTaskAssignee}>
                              <SelectTrigger><SelectValue placeholder="Assign to" /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="none">Unassigned</SelectItem>
                                {profiles.map(p => <SelectItem key={p.user_id} value={p.user_id}>{p.full_name || p.email}</SelectItem>)}
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <label className="text-xs text-muted-foreground mb-1 block">Due date</label>
                            <Input type="date" value={newTaskDueDate} onChange={(e) => setNewTaskDueDate(e.target.value)} />
                          </div>
                        </div>
                        <TagInput tags={newTaskTags} onChange={setNewTaskTags} suggestions={allTaskTags} />
                        {newTaskPatientId === "__new__" && (
                          <div className="space-y-2 rounded-md border p-3">
                            <Label className="text-xs text-muted-foreground">New Patient Details</Label>
                            <div className="grid grid-cols-2 gap-2">
                              <Input placeholder="Name *" value={newTaskPtName} onChange={(e) => setNewTaskPtName(e.target.value)} required />
                              <Input placeholder="Surname" value={newTaskPtSurname} onChange={(e) => setNewTaskPtSurname(e.target.value)} />
                            </div>
                            <Input placeholder="ID / MRN" value={newTaskPtMrn} onChange={(e) => setNewTaskPtMrn(e.target.value)} />
                          </div>
                        )}
                        <Button type="submit" className="w-full">Add Task</Button>
                      </form>
                    </DialogContent>
                  </Dialog>
                ) : undefined
              }
            >
            {activeTasks.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">No active tasks.</p>
              ) : (
                <div className="space-y-1">
                  {activeTasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-md px-3 py-2 hover:bg-secondary/50 cursor-pointer"
                      onClick={() => navigate("/tasks")}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-medium truncate">{t.title}</p>
                          {t.status === "in_progress" && (
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0">In Progress</Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          {t.patient_name && <span>🩸 {t.patient_name}</span>}
                          {t.due_date && (
                            <span className={new Date(t.due_date) < new Date() ? "text-destructive" : ""}>
                              📅 {new Date(t.due_date).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </div>
                      <Badge className={`shrink-0 ml-2 ${priorityColor[t.priority] || ""}`}>{t.priority}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </DashboardSection>
            )}

            {/* ── Consults ── */}
            {visibleCards.consults && (
            <DashboardSection
              icon={<Stethoscope className="h-5 w-5 text-primary" />}
              title="Consults"
              count={consults.length}
              onTitleClick={() => navigate("/consults")}
              action={selectedTeamId && permissions.canWrite ? (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => navigate("/consults?new=1")}>
                    <Plus className="mr-1 h-4 w-4" /> Add
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => navigate("/consults")}>
                    View All
                  </Button>
                </div>
              ) : undefined}
            >
              {consults.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">No consults yet.</p>
              ) : (
                <div className="space-y-1">
                  {consults.slice(0, 5).map((c: any) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-md px-3 py-2 hover:bg-secondary/50 cursor-pointer"
                      onClick={() => navigate(`/consults/${c.id}/profile`)}
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">
                          {c.patient_name || "Unknown"} {c.patient_surname || ""}
                        </p>
                        {c.patient_id_number && (
                          <p className="text-xs text-muted-foreground">ID: {c.patient_id_number}</p>
                        )}
                      </div>
                      <Badge variant="outline">{c.status}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </DashboardSection>
            )}
            </div>

            {/* ── Outpatients ── */}
            {visibleCards.outpatients && (
            <DashboardSection
              icon={<CalendarCheck className="h-5 w-5 text-primary" />}
              title="Outpatients"
              count={outpatients.length}
              onTitleClick={() => navigate("/outpatients")}
              action={selectedTeamId && permissions.canWrite ? <AddPatientDialog teamId={selectedTeamId} onAdded={fetchDashboardData} /> : undefined}
            >
              {outpatients.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">No outpatients for this team.</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Surname</TableHead>
                        <TableHead>ID</TableHead>
                        <TableHead></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {outpatients.map((p) => (
                        <TableRow
                          key={p.id}
                          className="cursor-pointer hover:bg-secondary/50"
                          onClick={() => navigate(`/patient/${p.id}`)}
                        >
                          <TableCell className="font-medium">{p.name}</TableCell>
                          <TableCell>{p.surname || "—"}</TableCell>
                          <TableCell className="text-muted-foreground">{p.medical_record_number || "—"}</TableCell>
                          <TableCell onClick={(e) => e.stopPropagation()}>
                            {permissions.canWrite && <EditPatientDialog patient={p} onUpdated={fetchDashboardData} />}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </DashboardSection>
            )}

            {/* ── Patient List ── */}
            {visibleCards.patients && (
            <DashboardSection
              icon={<Users className="h-5 w-5 text-primary" />}
              title="Patient List"
              count={inpatients.length}
              onTitleClick={() => navigate("/patients")}
            >
              <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-border/50 mb-3">
                <span className="text-sm text-muted-foreground">Consultant:</span>
                <Select value={selectedTeamId || ""} onValueChange={(v) => setSelectedTeamId(v)}>
                  <SelectTrigger className="w-[260px] h-9">
                    <SelectValue placeholder="Select consultant" />
                  </SelectTrigger>
                  <SelectContent>
                    {teams.map((t) => (
                      <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedTeamId && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-9 gap-1.5"
                    onClick={() => {
                      const currentDefault = localStorage.getItem("default-team-id");
                      if (currentDefault === selectedTeamId) {
                        localStorage.removeItem("default-team-id");
                        toast.success("Default consultant cleared");
                      } else {
                        localStorage.setItem("default-team-id", selectedTeamId);
                        toast.success(`${selectedTeam?.name} set as default`);
                      }
                      // force re-render of star
                      setPatients((p) => [...p]);
                    }}
                    title="Set as default consultant"
                  >
                    <Star
                      className={`h-4 w-4 ${localStorage.getItem("default-team-id") === selectedTeamId ? "fill-primary text-primary" : "text-muted-foreground"}`}
                    />
                    <span className="text-xs">
                      {localStorage.getItem("default-team-id") === selectedTeamId ? "Default" : "Set as default"}
                    </span>
                  </Button>
                )}
              </div>
              {inpatients.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">No inpatients for this consultant.</p>
              ) : (
                <div className="overflow-x-auto -mx-4 sm:mx-0">
                  <Table className="min-w-[700px]">
                    <TableHeader>
                      <TableRow>
                        {[
                          { key: "id", label: "ID" },
                          { key: "name", label: "Name" },
                          { key: "surname", label: "Surname" },
                          { key: "age", label: "Age" },
                          { key: "los", label: "LOS" },
                          { key: "ward", label: "Ward" },
                          { key: "bed", label: "Bed" },
                        ].map((col) => (
                          <TableHead
                            key={col.key}
                            className="cursor-pointer select-none whitespace-nowrap hover:text-foreground"
                            onClick={() => toggleSort(col.key)}
                          >
                            {col.label}<SortIcon col={col.key} />
                          </TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sortPatients(inpatients).map((p) => (
                        <TableRow
                          key={p.id}
                          className="cursor-pointer hover:bg-secondary/50"
                          onClick={() => navigate(`/patient/${p.id}`)}
                        >
                          <TableCell className="text-muted-foreground whitespace-nowrap">{p.medical_record_number || "—"}</TableCell>
                          <TableCell className="font-medium whitespace-nowrap">{p.name}</TableCell>
                          <TableCell className="whitespace-nowrap">{p.surname || "—"}</TableCell>
                          <TableCell className="whitespace-nowrap">{getAge(p) != null ? getAge(p) : "—"}</TableCell>
                          <TableCell className="whitespace-nowrap">{getLOS(p) != null ? `${getLOS(p)}d` : "—"}</TableCell>
                          <TableCell className="whitespace-nowrap"><Badge variant="outline">{p.ward}</Badge></TableCell>
                          <TableCell className="whitespace-nowrap">{p.bed || "—"}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </DashboardSection>
            )}

            {Object.values(visibleCards).every((visible) => !visible) && (
              <Card>
                <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
                  <p className="text-sm text-muted-foreground">All home page cards are hidden.</p>
                  <Button variant="outline" size="sm" onClick={showAllDashboardCards}>
                    <RotateCcw className="mr-2 h-4 w-4" />
                    Show all cards
                  </Button>
                </CardContent>
              </Card>
            )}
          </>
        )}
      </main>

      <Dialog open={nameDialogOpen} onOpenChange={setNameDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Your Name</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1">
              <Label>Prefix</Label>
              <Input
                value={editPrefix}
                onChange={(e) => setEditPrefix(e.target.value)}
                placeholder="e.g. Dr, Nurse, Mr, Ms"
              />
            </div>
            <div className="space-y-1">
              <Label>Full Name</Label>
              <Input
                value={editFullName}
                onChange={(e) => setEditFullName(e.target.value)}
                placeholder="e.g. Adrian Fenech"
                onKeyDown={(e) => e.key === "Enter" && handleSaveName()}
              />
            </div>
            <Button onClick={handleSaveName} className="w-full">Save</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Email Settings Dialog */}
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
              <Label>Full Name (Name &amp; Surname)</Label>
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
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    localStorage.setItem("default-sender-email", editSenderEmail.trim());
                    localStorage.setItem("default-sender-name", editSenderName.trim());
                    localStorage.setItem("user-registration-number", editRegNumber.trim());
                    localStorage.setItem("user-grade", editGrade.trim());
                    toast.success("Settings saved");
                    setEmailDialogOpen(false);
                  }
                }}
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

function DashboardSection({
  icon,
  title,
  count,
  action,
  onTitleClick,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  count: number;
  action?: React.ReactNode;
  onTitleClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-col gap-2 pb-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          {icon}
          <CardTitle
            className={`text-lg ${onTitleClick ? "cursor-pointer hover:underline" : ""}`}
            onClick={onTitleClick}
          >
            {title}
          </CardTitle>
          <Badge variant="secondary" className="ml-1">{count}</Badge>
        </div>
        {action}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
