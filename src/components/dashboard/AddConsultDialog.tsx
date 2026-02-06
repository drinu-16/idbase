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
  teamId: string;
  patients: Patient[];
  onAdded: () => void;
}

export default function AddConsultDialog({ teamId, patients, onAdded }: Props) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [patientId, setPatientId] = useState("none");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("consults").insert({
      reason,
      team_id: teamId,
      patient_id: patientId === "none" ? null : patientId,
      requested_by: user?.id,
      status: "pending",
    });
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Consult added");
      setOpen(false);
      setReason(""); setPatientId("none");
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
        <DialogHeader><DialogTitle>New Consult</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <Label>Reason *</Label>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} required rows={3} />
          </div>
          <div className="space-y-1">
            <Label>Patient</Label>
            <Select value={patientId} onValueChange={setPatientId}>
              <SelectTrigger><SelectValue placeholder="Select patient" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No patient</SelectItem>
                {patients.map(p => (
                  <SelectItem key={p.id} value={p.id}>{p.name} {p.surname || ""}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" className="w-full">Add Consult</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
