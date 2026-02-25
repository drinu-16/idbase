import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Plus, Trash2, Check, ClipboardList, Search, Pencil, ArrowUpDown,
  ChevronUp, ChevronDown, CalendarDays, User, AlertCircle, Tag
} from "lucide-react";
import TagInput, { TagBadge } from "@/components/dashboard/TagInput";
import AppHeader from "@/components/AppHeader";
import { format } from "date-fns";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";

type Task = Tables<"tasks">;
type Profile = Tables<"profiles">;
type Patient = Tables<"patients">;

type EnrichedTask = Task & { patient_name?: string; patient_mrn?: string; assignee_name?: string; creator_name?: string };

const PRIORITY_COLORS: Record<string, string> = {
  high: "bg-destructive text-destructive-foreground",
  medium: "bg-secondary text-secondary-foreground",
  low: "bg-muted text-muted-foreground",
};

const PRIORITY_ORDER: Record<string, number> = { high: 0, medium: 1, low: 2 };

export default function TasksPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [tasks, setTasks] = useState<EnrichedTask[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState("");
  const [filterPriority, setFilterPriority] = useState("all");
  const [filterCreatedBy, setFilterCreatedBy] = useState("all");
  const [filterAssignedTo, setFilterAssignedTo] = useState("all");
  const [sortBy, setSortBy] = useState<"priority" | "due_date" | "created_at">("priority");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  // Add dialog
  const [addOpen, setAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPriority, setNewPriority] = useState("medium");
  const [newPatientId, setNewPatientId] = useState("none");
  const [newAssignee, setNewAssignee] = useState("none");
  const [newDueDate, setNewDueDate] = useState("");
  const [newTags, setNewTags] = useState<string[]>([]);
  const [newPatientName, setNewPatientName] = useState("");
  const [newPatientSurname, setNewPatientSurname] = useState("");
  const [newPatientMrn, setNewPatientMrn] = useState("");

  // Edit dialog
  const [editTask, setEditTask] = useState<EnrichedTask | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editPriority, setEditPriority] = useState("medium");
  const [editPatientId, setEditPatientId] = useState("none");
  const [editAssignee, setEditAssignee] = useState("none");
  const [editDueDate, setEditDueDate] = useState("");
  const [editStatus, setEditStatus] = useState("todo");
  const [editTags, setEditTags] = useState<string[]>([]);

  const profileMap = useMemo(() => {
    const m: Record<string, string> = {};
    profiles.forEach(p => { m[p.user_id] = p.full_name || p.email; });
    return m;
  }, [profiles]);

  const patientMap = useMemo(() => {
    const m: Record<string, string> = {};
    patients.forEach(p => { m[p.id] = `${p.name} ${p.surname || ""}`.trim(); });
    return m;
  }, [patients]);

  const fetchData = async () => {
    setLoading(true);
    const [{ data: tasksData }, { data: profilesData }, { data: patientsData }] = await Promise.all([
      supabase.from("tasks").select("*").order("created_at", { ascending: false }),
      supabase.from("profiles").select("*"),
      supabase.from("patients").select("id, name, surname, medical_record_number"),
    ]);

    setProfiles(profilesData || []);
    setPatients((patientsData || []) as Patient[]);

    const pMap: Record<string, string> = {};
    profilesData?.forEach(p => { pMap[p.user_id] = p.full_name || p.email; });
    const ptMap: Record<string, string> = {};
    const ptMrnMap: Record<string, string> = {};
    (patientsData || []).forEach((p: any) => {
      ptMap[p.id] = `${p.name} ${p.surname || ""}`.trim();
      ptMrnMap[p.id] = p.medical_record_number || "";
    });

    setTasks((tasksData || []).map(t => ({
      ...t,
      patient_name: t.patient_id ? ptMap[t.patient_id] : undefined,
      patient_mrn: t.patient_id ? ptMrnMap[t.patient_id] : undefined,
      assignee_name: t.assigned_to ? pMap[t.assigned_to] : undefined,
      creator_name: t.created_by ? pMap[t.created_by] : undefined,
    })));
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  // CRUD
  const addTask = async (e: React.FormEvent) => {
    e.preventDefault();
    let finalPatientId: string | null = newPatientId === "none" ? null : newPatientId;

    if (newPatientId === "__new__") {
      if (!newPatientName.trim()) {
        toast.error("Patient name is required");
        return;
      }
      const { data: createdPatient, error: patientError } = await supabase
        .from("patients")
        .insert({
          name: newPatientName.trim(),
          surname: newPatientSurname.trim() || null,
          medical_record_number: newPatientMrn.trim() || null,
          created_by: user?.id,
        })
        .select("id")
        .single();
      if (patientError) {
        toast.error(patientError.message);
        return;
      }
      finalPatientId = createdPatient.id;
    }

    const { error } = await supabase.from("tasks").insert({
      title: newTitle,
      description: newDesc || null,
      priority: newPriority,
      patient_id: finalPatientId,
      assigned_to: newAssignee === "none" ? null : newAssignee,
      due_date: newDueDate || null,
      created_by: user?.id,
      tags: newTags,
    } as any);
    if (error) toast.error(error.message);
    else {
      toast.success("Task added");
      setAddOpen(false);
      setNewTitle(""); setNewDesc(""); setNewPriority("medium"); setNewPatientId("none"); setNewAssignee("none"); setNewDueDate(""); setNewTags([]);
      setNewPatientName(""); setNewPatientSurname(""); setNewPatientMrn("");
      fetchData();
    }
  };

  const openEdit = (task: EnrichedTask) => {
    setEditTask(task);
    setEditTitle(task.title);
    setEditDesc(task.description || "");
    setEditPriority(task.priority);
    setEditPatientId(task.patient_id || "none");
    setEditAssignee(task.assigned_to || "none");
    setEditDueDate(task.due_date || "");
    setEditStatus(task.status);
    setEditTags((task as any).tags || []);
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTask) return;
    const { error } = await supabase.from("tasks").update({
      title: editTitle,
      description: editDesc || null,
      priority: editPriority,
      patient_id: editPatientId === "none" ? null : editPatientId,
      assigned_to: editAssignee === "none" ? null : editAssignee,
      due_date: editDueDate || null,
      status: editStatus,
      tags: editTags,
    } as any).eq("id", editTask.id);
    if (error) toast.error(error.message);
    else {
      toast.success("Task updated");
      setEditTask(null);
      fetchData();
    }
  };

  const [completingIds, setCompletingIds] = useState<Set<string>>(new Set());

  const playCompleteSound = () => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const playTone = (freq: number, start: number, dur: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = freq;
        osc.type = "sine";
        gain.gain.setValueAtTime(0.15, ctx.currentTime + start);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + dur);
        osc.start(ctx.currentTime + start);
        osc.stop(ctx.currentTime + start + dur);
      };
      playTone(523, 0, 0.15);    // C5
      playTone(659, 0.1, 0.15);  // E5
      playTone(784, 0.2, 0.25);  // G5
    } catch {}
  };

  const toggleDone = async (task: EnrichedTask) => {
    const newStatus = task.status === "done" ? "todo" : "done";
    if (newStatus === "done") {
      setCompletingIds(prev => new Set(prev).add(task.id));
      playCompleteSound();
      // Let animation play before updating
      setTimeout(async () => {
        await supabase.from("tasks").update({ status: newStatus }).eq("id", task.id);
        fetchData();
        setTimeout(() => setCompletingIds(prev => {
          const next = new Set(prev);
          next.delete(task.id);
          return next;
        }), 300);
      }, 400);
    } else {
      await supabase.from("tasks").update({ status: newStatus }).eq("id", task.id);
      fetchData();
    }
  };

  const deleteTask = async (id: string) => {
    await supabase.from("tasks").delete().eq("id", id);
    toast.success("Task deleted");
    fetchData();
  };

  // Filtering & sorting
  const filterAndSort = (list: EnrichedTask[]) => {
    let filtered = list;
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(t =>
        t.title.toLowerCase().includes(q) ||
        t.description?.toLowerCase().includes(q) ||
        t.patient_name?.toLowerCase().includes(q) ||
        t.assignee_name?.toLowerCase().includes(q) ||
        t.creator_name?.toLowerCase().includes(q) ||
        ((t as any).tags || []).some((tag: string) => tag.toLowerCase().includes(q))
      );
    }
    if (filterPriority !== "all") {
      filtered = filtered.filter(t => t.priority === filterPriority);
    }
    if (filterCreatedBy !== "all") {
      filtered = filtered.filter(t => t.created_by === filterCreatedBy);
    }
    if (filterAssignedTo !== "all") {
      filtered = filtered.filter(t => t.assigned_to === filterAssignedTo);
    }

    const dir = sortDir === "asc" ? 1 : -1;
    filtered.sort((a, b) => {
      if (sortBy === "priority") {
        return (PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]) * dir;
      }
      if (sortBy === "due_date") {
        const ad = a.due_date ? new Date(a.due_date).getTime() : Infinity;
        const bd = b.due_date ? new Date(b.due_date).getTime() : Infinity;
        return (ad - bd) * dir;
      }
      return (new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) * dir;
    });
    return filtered;
  };

  const activeTasks = useMemo(() => filterAndSort(tasks.filter(t => t.status !== "done")), [tasks, search, filterPriority, filterCreatedBy, filterAssignedTo, sortBy, sortDir]);
  const completedTasks = useMemo(() => filterAndSort(tasks.filter(t => t.status === "done")), [tasks, search, filterPriority, filterCreatedBy, filterAssignedTo, sortBy, sortDir]);

  const toggleSortDir = () => setSortDir(d => d === "asc" ? "desc" : "asc");

  // Collect all unique tags for suggestions
  const allTags = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach(t => ((t as any).tags || []).forEach((tag: string) => set.add(tag)));
    return Array.from(set).sort();
  }, [tasks]);

  const renderFormFields = (props: {
    title: string; setTitle: (v: string) => void;
    desc: string; setDesc: (v: string) => void;
    priority: string; setPriority: (v: string) => void;
    patientId: string; setPatientId: (v: string) => void;
    assignee: string; setAssignee: (v: string) => void;
    dueDate: string; setDueDate: (v: string) => void;
    status?: string; setStatus?: (v: string) => void; showStatus?: boolean;
    tags: string[]; setTags: (v: string[]) => void; tagSuggestions: string[];
    newPtName?: string; setNewPtName?: (v: string) => void;
    newPtSurname?: string; setNewPtSurname?: (v: string) => void;
    newPtMrn?: string; setNewPtMrn?: (v: string) => void;
  }) => (
    <div className="space-y-4">
      <Input placeholder="Task title" value={props.title} onChange={(e) => props.setTitle(e.target.value)} required />
      <Textarea placeholder="Description (optional)" value={props.desc} onChange={(e) => props.setDesc(e.target.value)} rows={2} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="text-xs text-muted-foreground mb-1 block">Priority</label>
          <Select value={props.priority} onValueChange={props.setPriority}>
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
          <Select value={props.patientId} onValueChange={props.setPatientId}>
            <SelectTrigger><SelectValue placeholder="Patient" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No patient</SelectItem>
              {props.setNewPtName && <SelectItem value="__new__" className="font-medium text-primary">+ New patient</SelectItem>}
              {patients.map(p => <SelectItem key={p.id} value={p.id}>{`${p.name} ${p.surname || ""}`.trim()}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-xs text-muted-foreground mb-1 block">Assign to</label>
          <Select value={props.assignee} onValueChange={props.setAssignee}>
            <SelectTrigger><SelectValue placeholder="Assign to" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Unassigned</SelectItem>
              {profiles.map(p => <SelectItem key={p.user_id} value={p.user_id}>{p.full_name || p.email}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div>
          <label className="text-xs text-muted-foreground mb-1 block">Due date</label>
          <Input type="date" value={props.dueDate} onChange={(e) => props.setDueDate(e.target.value)} />
        </div>
        {props.showStatus && props.setStatus && (
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">Status</label>
            <Select value={props.status} onValueChange={props.setStatus}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todo">To Do</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="done">Done</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>
      <TagInput tags={props.tags} onChange={props.setTags} suggestions={props.tagSuggestions} />
      {props.patientId === "__new__" && props.setNewPtName && (
        <div className="space-y-2 rounded-md border p-3">
          <Label className="text-xs text-muted-foreground">New Patient Details</Label>
          <div className="grid grid-cols-2 gap-2">
            <Input placeholder="Name *" value={props.newPtName} onChange={(e) => props.setNewPtName(e.target.value)} required />
            <Input placeholder="Surname" value={props.newPtSurname} onChange={(e) => props.setNewPtSurname?.(e.target.value)} />
          </div>
          <Input placeholder="ID / MRN" value={props.newPtMrn} onChange={(e) => props.setNewPtMrn?.(e.target.value)} />
        </div>
      )}
    </div>
  );

  const TaskCard = ({ task }: { task: EnrichedTask }) => {
    const isDone = task.status === "done";
    const isCompleting = completingIds.has(task.id);
    const isOverdue = task.due_date && !isDone && new Date(task.due_date) < new Date();

    return (
      <Card className={`transition-all duration-500 ${isDone ? "opacity-50" : ""} ${isCompleting ? "bg-primary/5 scale-[1.01]" : ""}`}>
        <CardContent className="p-3 sm:p-4">
          <div className="flex items-start gap-3">
            <div className="relative mt-1 shrink-0">
              {/* Burst particles */}
              {isCompleting && (
                <>
                  {[...Array(6)].map((_, i) => (
                    <span
                      key={i}
                      className="absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full bg-primary"
                      style={{
                        animation: `task-burst 0.5s ease-out forwards`,
                        transform: `rotate(${i * 60}deg) translateY(0)`,
                        animationDelay: `${i * 0.03}s`,
                      }}
                    />
                  ))}
                </>
              )}
              <button
                onClick={() => toggleDone(task)}
                className={`relative h-6 w-6 rounded-full border-2 flex items-center justify-center transition-all duration-300 ${
                  isDone || isCompleting
                    ? "bg-primary border-primary scale-110 shadow-md shadow-primary/30"
                    : "border-muted-foreground/40 hover:border-primary hover:scale-110 hover:shadow-sm"
                } ${isCompleting ? "animate-[bounce_0.4s_ease-out]" : ""}`}
              >
                {(isDone || isCompleting) && (
                  <Check className="h-3.5 w-3.5 text-primary-foreground animate-scale-in" />
                )}
              </button>
            </div>
            <div className="flex-1 min-w-0">
              {task.patient_name && (
                <p className="text-xs font-semibold tracking-wide uppercase text-primary mb-1">
                  {task.patient_name}
                  {task.patient_mrn && <span className="ml-2 font-normal normal-case tracking-normal text-muted-foreground">ID: {task.patient_mrn}</span>}
                </p>
              )}
              <div className="flex items-start justify-between gap-2">
                <p className={`font-medium text-sm sm:text-base ${isDone ? "line-through text-muted-foreground" : ""}`}>
                  {task.title}
                </p>
                <div className="flex items-center gap-1 shrink-0">
                  <Badge className={`text-xs ${PRIORITY_COLORS[task.priority]}`}>{task.priority}</Badge>
                  {task.status === "in_progress" && (
                    <Badge variant="outline" className="text-xs">In Progress</Badge>
                  )}
                </div>
              </div>

              {task.description && (
                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{task.description}</p>
              )}

              {((task as any).tags || []).length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {((task as any).tags as string[]).map((tag) => (
                    <TagBadge key={tag} tag={tag} />
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-muted-foreground">
                {task.creator_name && (
                  <span className="flex items-center gap-1">
                    <Pencil className="h-3 w-3" /> {task.creator_name}
                  </span>
                )}
                <span className="flex items-center gap-1">
                  <CalendarDays className="h-3 w-3" />
                  {format(new Date(task.created_at), "MMM d, yyyy")}
                </span>
                {task.assignee_name && (
                  <span className="flex items-center gap-1">
                    <User className="h-3 w-3" /> → {task.assignee_name}
                  </span>
                )}
                {task.due_date && (
                  <span className={`flex items-center gap-1 ${isOverdue ? "text-destructive font-medium" : ""}`}>
                    {isOverdue && <AlertCircle className="h-3 w-3" />}
                    <CalendarDays className="h-3 w-3" />
                    Due {format(new Date(task.due_date), "MMM d, yyyy")}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(task)}>
                <Pencil className="h-3.5 w-3.5" />
              </Button>
              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => deleteTask(task.id)}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <AppHeader
        left={
          <>
            <ClipboardList className="h-5 w-5 text-primary shrink-0" />
            <h1 className="text-xl font-bold tracking-tight truncate">Tasks</h1>
          </>
        }
      />

      <main className="mx-auto max-w-4xl px-4 py-4 space-y-4">
        {/* Toolbar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search tasks..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={filterPriority} onValueChange={setFilterPriority}>
              <SelectTrigger className="w-28"><SelectValue placeholder="Priority" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Priority</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterCreatedBy} onValueChange={setFilterCreatedBy}>
              <SelectTrigger className="w-32"><SelectValue placeholder="Created by" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Creators</SelectItem>
                {profiles.map(p => <SelectItem key={p.user_id} value={p.user_id}>{p.full_name || p.email}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterAssignedTo} onValueChange={setFilterAssignedTo}>
              <SelectTrigger className="w-32"><SelectValue placeholder="Assigned to" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Assignees</SelectItem>
                {profiles.map(p => <SelectItem key={p.user_id} value={p.user_id}>{p.full_name || p.email}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={sortBy} onValueChange={(v) => setSortBy(v as any)}>
              <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="priority">Priority</SelectItem>
                <SelectItem value="due_date">Due Date</SelectItem>
                <SelectItem value="created_at">Created</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="ghost" size="icon" onClick={toggleSortDir} className="shrink-0">
              {sortDir === "asc" ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </Button>
            <Dialog open={addOpen} onOpenChange={setAddOpen}>
              <DialogTrigger asChild>
                <Button className="shrink-0"><Plus className="mr-1 h-4 w-4" /><span className="hidden sm:inline">Add Task</span><span className="sm:hidden">Add</span></Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>New Task</DialogTitle></DialogHeader>
                <form onSubmit={addTask}>
                  {renderFormFields({
                    title: newTitle, setTitle: setNewTitle,
                    desc: newDesc, setDesc: setNewDesc,
                    priority: newPriority, setPriority: setNewPriority,
                    patientId: newPatientId, setPatientId: setNewPatientId,
                    assignee: newAssignee, setAssignee: setNewAssignee,
                    dueDate: newDueDate, setDueDate: setNewDueDate,
                    showStatus: false,
                    tags: newTags, setTags: setNewTags, tagSuggestions: allTags,
                    newPtName: newPatientName, setNewPtName: setNewPatientName,
                    newPtSurname: newPatientSurname, setNewPtSurname: setNewPatientSurname,
                    newPtMrn: newPatientMrn, setNewPtMrn: setNewPatientMrn,
                  })}
                  <DialogFooter className="mt-4">
                    <Button type="submit" className="w-full sm:w-auto">Add Task</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="active">
          <TabsList className="w-full sm:w-auto">
            <TabsTrigger value="active" className="flex-1 sm:flex-none gap-1.5">
              Active
              <Badge variant="secondary" className="text-xs px-1.5 py-0">{activeTasks.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="completed" className="flex-1 sm:flex-none gap-1.5">
              Completed
              <Badge variant="secondary" className="text-xs px-1.5 py-0">{completedTasks.length}</Badge>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="active" className="mt-3">
            {loading ? (
              <p className="py-12 text-center text-muted-foreground">Loading tasks...</p>
            ) : activeTasks.length === 0 ? (
              <div className="py-12 text-center">
                <ClipboardList className="mx-auto h-10 w-10 text-muted-foreground/50 mb-2" />
                <p className="text-muted-foreground">No active tasks found.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {activeTasks.map(task => <TaskCard key={task.id} task={task} />)}
              </div>
            )}
          </TabsContent>

          <TabsContent value="completed" className="mt-3">
            {loading ? (
              <p className="py-12 text-center text-muted-foreground">Loading tasks...</p>
            ) : completedTasks.length === 0 ? (
              <div className="py-12 text-center">
                <Check className="mx-auto h-10 w-10 text-muted-foreground/50 mb-2" />
                <p className="text-muted-foreground">No completed tasks yet.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {completedTasks.map(task => <TaskCard key={task.id} task={task} />)}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>

      {/* Edit Dialog */}
      <Dialog open={!!editTask} onOpenChange={(open) => { if (!open) setEditTask(null); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit Task</DialogTitle></DialogHeader>
          <form onSubmit={saveEdit}>
            {renderFormFields({
              title: editTitle, setTitle: setEditTitle,
              desc: editDesc, setDesc: setEditDesc,
              priority: editPriority, setPriority: setEditPriority,
              patientId: editPatientId, setPatientId: setEditPatientId,
              assignee: editAssignee, setAssignee: setEditAssignee,
              dueDate: editDueDate, setDueDate: setEditDueDate,
              status: editStatus, setStatus: setEditStatus,
              showStatus: true,
              tags: editTags, setTags: setEditTags, tagSuggestions: allTags,
            })}
            <DialogFooter className="mt-4">
              <Button type="button" variant="outline" onClick={() => setEditTask(null)}>Cancel</Button>
              <Button type="submit">Save Changes</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
