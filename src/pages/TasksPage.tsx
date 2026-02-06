import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Cross, ArrowLeft, Plus, Trash2, Check, Home } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";

type Task = Tables<"tasks">;
type Profile = Tables<"profiles">;
type Patient = Tables<"patients">;

export default function TasksPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tasks, setTasks] = useState<(Task & { patient_name?: string; assignee_name?: string })[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [filterPriority, setFilterPriority] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [addOpen, setAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPriority, setNewPriority] = useState("medium");
  const [newPatientId, setNewPatientId] = useState("none");
  const [newAssignee, setNewAssignee] = useState("none");
  const [newDueDate, setNewDueDate] = useState("");

  const fetchData = async () => {
    const [{ data: tasksData }, { data: profilesData }, { data: patientsData }] = await Promise.all([
      supabase.from("tasks").select("*").order("created_at", { ascending: false }),
      supabase.from("profiles").select("*"),
      supabase.from("patients").select("id, name"),
    ]);

    setProfiles(profilesData || []);
    setPatients((patientsData || []) as Patient[]);

    const profileMap: Record<string, string> = {};
    profilesData?.forEach(p => { profileMap[p.user_id] = p.full_name; });
    const patientMap: Record<string, string> = {};
    (patientsData || []).forEach((p: any) => { patientMap[p.id] = p.name; });

    setTasks((tasksData || []).map(t => ({
      ...t,
      patient_name: t.patient_id ? patientMap[t.patient_id] : undefined,
      assignee_name: t.assigned_to ? profileMap[t.assigned_to] : undefined,
    })));
  };

  useEffect(() => { fetchData(); }, []);

  const addTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("tasks").insert({
      title: newTitle,
      description: newDesc || null,
      priority: newPriority,
      patient_id: newPatientId === "none" ? null : newPatientId,
      assigned_to: newAssignee === "none" ? null : newAssignee,
      due_date: newDueDate || null,
      created_by: user?.id,
    });
    if (error) toast.error(error.message);
    else {
      toast.success("Task added");
      setAddOpen(false);
      setNewTitle(""); setNewDesc(""); setNewPriority("medium"); setNewPatientId("none"); setNewAssignee("none"); setNewDueDate("");
      fetchData();
    }
  };

  const updateStatus = async (id: string, status: string) => {
    await supabase.from("tasks").update({ status }).eq("id", id);
    fetchData();
  };

  const deleteTask = async (id: string) => {
    await supabase.from("tasks").delete().eq("id", id);
    fetchData();
  };

  const priorityColor: Record<string, string> = {
    high: "bg-destructive text-destructive-foreground",
    medium: "bg-warning text-foreground",
    low: "bg-secondary text-secondary-foreground",
  };

  const filtered = tasks.filter(t => {
    if (filterPriority !== "all" && t.priority !== filterPriority) return false;
    if (filterStatus !== "all" && t.status !== filterStatus) return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <Cross className="h-6 w-6 text-primary" />
          <h1 className="text-xl font-bold tracking-tight">IDBase</h1>
          <Button variant="ghost" size="icon" onClick={() => navigate("/")} className="ml-1">
            <Home className="h-4 w-4" />
          </Button>
          <span className="ml-2 text-lg font-semibold text-muted-foreground">/ Tasks</span>
        </div>
      </header>

      <main className="mx-auto max-w-6xl p-4">
        {/* Filters + Add */}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Select value={filterPriority} onValueChange={setFilterPriority}>
            <SelectTrigger className="w-32"><SelectValue placeholder="Priority" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Priority</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-32"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="todo">To Do</SelectItem>
              <SelectItem value="in_progress">In Progress</SelectItem>
              <SelectItem value="done">Done</SelectItem>
            </SelectContent>
          </Select>
          <div className="flex-1" />
          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="mr-1 h-4 w-4" /> Add Task</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>New Task</DialogTitle></DialogHeader>
              <form onSubmit={addTask} className="space-y-4">
                <Input placeholder="Task title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} required />
                <Textarea placeholder="Description (optional)" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} rows={2} />
                <div className="grid grid-cols-2 gap-3">
                  <Select value={newPriority} onValueChange={setNewPriority}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="low">Low</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={newPatientId} onValueChange={setNewPatientId}>
                    <SelectTrigger><SelectValue placeholder="Patient" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">No patient</SelectItem>
                      {patients.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Select value={newAssignee} onValueChange={setNewAssignee}>
                    <SelectTrigger><SelectValue placeholder="Assign to" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Unassigned</SelectItem>
                      {profiles.map(p => <SelectItem key={p.user_id} value={p.user_id}>{p.full_name || p.email}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Input type="date" value={newDueDate} onChange={(e) => setNewDueDate(e.target.value)} />
                </div>
                <Button type="submit" className="w-full">Add Task</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Task List */}
        {filtered.length === 0 ? (
          <p className="py-12 text-center text-muted-foreground">No tasks found.</p>
        ) : (
          <div className="space-y-2">
            {filtered.map((task) => (
              <Card key={task.id} className={task.status === "done" ? "opacity-60" : ""}>
                <CardContent className="flex items-center gap-3 p-4">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    onClick={() => updateStatus(task.id, task.status === "done" ? "todo" : "done")}
                  >
                    <Check className={`h-4 w-4 ${task.status === "done" ? "text-success" : "text-muted-foreground"}`} />
                  </Button>
                  <div className="flex-1 min-w-0">
                    <p className={`font-medium ${task.status === "done" ? "line-through" : ""}`}>{task.title}</p>
                    <div className="flex flex-wrap gap-2 mt-1 text-xs text-muted-foreground">
                      {task.patient_name && <span>🩸 {task.patient_name}</span>}
                      {task.assignee_name && <span>👤 {task.assignee_name}</span>}
                      {task.due_date && <span>📅 {format(new Date(task.due_date), "MMM d")}</span>}
                    </div>
                  </div>
                  <Badge className={priorityColor[task.priority]}>{task.priority}</Badge>
                  <Select value={task.status} onValueChange={(v) => updateStatus(task.id, v)}>
                    <SelectTrigger className="w-28 h-8 text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="todo">To Do</SelectItem>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="done">Done</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button variant="ghost" size="icon" onClick={() => deleteTask(task.id)}>
                    <Trash2 className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
