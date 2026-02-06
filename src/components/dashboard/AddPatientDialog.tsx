import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Plus } from "lucide-react";
import { toast } from "sonner";

interface Props {
  teamId: string;
  onAdded: () => void;
}

export default function AddPatientDialog({ teamId, onAdded }: Props) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [surname, setSurname] = useState("");
  const [mrn, setMrn] = useState("");
  const [ward, setWard] = useState("");
  const [bed, setBed] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [age, setAge] = useState("");
  const [dateOfAdmission, setDateOfAdmission] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("patients").insert({
      name,
      surname: surname || null,
      medical_record_number: mrn || null,
      ward: ward || null,
      bed: bed || "",
      diagnosis: diagnosis || null,
      age: age ? parseInt(age) : null,
      date_of_admission: dateOfAdmission || null,
      team_id: teamId,
      created_by: user?.id,
    });
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Patient added");
      setOpen(false);
      setName(""); setSurname(""); setMrn(""); setWard(""); setBed("");
      setDiagnosis(""); setAge(""); setDateOfAdmission("");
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
        <DialogHeader><DialogTitle>Add Patient</DialogTitle></DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Name *</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label>Surname</Label>
              <Input value={surname} onChange={(e) => setSurname(e.target.value)} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label>ID</Label>
              <Input value={mrn} onChange={(e) => setMrn(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Ward</Label>
              <Input value={ward} onChange={(e) => setWard(e.target.value)} placeholder="Leave empty for outpatient" />
            </div>
            <div className="space-y-1">
              <Label>Bed</Label>
              <Input value={bed} onChange={(e) => setBed(e.target.value)} placeholder="e.g. 12A" />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Diagnosis</Label>
            <Input value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Age</Label>
              <Input type="number" min="0" max="150" value={age} onChange={(e) => setAge(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Date of Admission</Label>
              <Input type="date" value={dateOfAdmission} onChange={(e) => setDateOfAdmission(e.target.value)} />
            </div>
          </div>
          <Button type="submit" className="w-full">Add Patient</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
