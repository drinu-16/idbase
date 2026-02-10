import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";

type Patient = Tables<"patients">;

interface Props {
  patients: Patient[];
  onAdded: () => void;
}

export default function AddTaskDialog({ patients, onAdded }: Props) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [priority, setPriority] = useState("medium");
  const [patientId, setPatientId] = useState("none");
  const [dueDate, setDueDate] = useState("");
  const [newName, setNewName] = useState("");
  const [newSurname, setNewSurname] = useState("");
  const [newMrn, setNewMrn] = useState("");

  const isNewPatient = patientId === "__new__";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    let finalPatientId: string | null = patientId === "none" ? null : patientId;

    if (isNewPatient) {
      if (!newName.trim()) {
        toast.error("Patient name is required");
        return;
      }
      const { data: newPatient, error: patientError } = await supabase
        .from("patients")
        .insert({
          name: newName.trim(),
          surname: newSurname.trim() || null,
          medical_record_number: newMrn.trim() || null,
          created_by: user?.id,
        })
        .select("id")
        .single();
      if (patientError) {
        toast.error(patientError.message);
        return;
      }
      finalPatientId = newPatient.id;
    }

    const { error } = await supabase.from("tasks").insert({
      title,
      description: desc || null,
      priority,
      patient_id: finalPatientId,
      due_date: dueDate || null,
      created_by: user?.id,
    });
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Task added");
      setOpen(false);
      setTitle(""); setDesc(""); setPriority("medium"); setPatientId("none"); setDueDate("");
      setNewName(""); setNewSurname(""); setNewMrn("");
      onAdded();
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <Plus className="mr-1 h-4 w-4" /> Add
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader><DialogTitle>New Task</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input placeholder="Task title" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <Textarea placeholder="Description (optional)" value={desc} onChange={(e) => setDesc(e.target.value)} rows={2} />
          <div className="grid grid-cols-2 gap-3">
            <Select value={priority} onValueChange={setPriority}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
            <Select value={patientId} onValueChange={setPatientId}>
              <SelectTrigger><SelectValue placeholder="Patient" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No patient</SelectItem>
                <SelectItem value="__new__" className="font-medium text-primary">+ New patient</SelectItem>
                {patients.map(p => <SelectItem key={p.id} value={p.id}>{p.name}{p.surname ? ` ${p.surname}` : ""}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {isNewPatient && (
            <div className="space-y-2 rounded-md border p-3">
              <Label className="text-xs text-muted-foreground">New Patient Details</Label>
              <div className="grid grid-cols-2 gap-2">
                <Input placeholder="Name *" value={newName} onChange={(e) => setNewName(e.target.value)} required />
                <Input placeholder="Surname" value={newSurname} onChange={(e) => setNewSurname(e.target.value)} />
              </div>
              <Input placeholder="ID / MRN" value={newMrn} onChange={(e) => setNewMrn(e.target.value)} />
            </div>
          )}
          <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          <Button type="submit" className="w-full">Add Task</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
