import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";

type Patient = Tables<"patients">;

interface Props {
  patient: Patient;
  onUpdated: () => void;
  trigger?: React.ReactNode;
}

export default function EditPatientDialog({ patient, onUpdated, trigger }: Props) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(patient.name);
  const [surname, setSurname] = useState(patient.surname || "");
  const [mrn, setMrn] = useState(patient.medical_record_number || "");
  const [ward, setWard] = useState(patient.ward || "");
  const [bed, setBed] = useState(patient.bed || "");
  const [diagnosis, setDiagnosis] = useState(patient.diagnosis || "");
  const [dob, setDob] = useState(patient.date_of_birth || "");
  const [dateOfAdmission, setDateOfAdmission] = useState(patient.date_of_admission || "");

  // Sync form when patient prop changes
  useEffect(() => {
    setName(patient.name);
    setSurname(patient.surname || "");
    setMrn(patient.medical_record_number || "");
    setWard(patient.ward || "");
    setBed(patient.bed || "");
    setDiagnosis(patient.diagnosis || "");
    setDob(patient.date_of_birth || "");
    setDateOfAdmission(patient.date_of_admission || "");
  }, [patient]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase
      .from("patients")
      .update({
        name,
        surname: surname || null,
        medical_record_number: mrn || null,
        ward: ward || null,
        bed: bed || "",
        diagnosis: diagnosis || null,
        date_of_birth: dob || null,
        date_of_admission: dateOfAdmission || null,
      })
      .eq("id", patient.id);

    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Patient updated");
      setOpen(false);
      onUpdated();
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button size="sm" variant="ghost">
            <Pencil className="h-3.5 w-3.5" />
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Patient</DialogTitle>
        </DialogHeader>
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
              <Input value={ward} onChange={(e) => setWard(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Bed</Label>
              <Input value={bed} onChange={(e) => setBed(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <Label>Diagnosis</Label>
            <Input value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Date of Birth</Label>
              <Input type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Date of Admission</Label>
              <Input type="date" value={dateOfAdmission} onChange={(e) => setDateOfAdmission(e.target.value)} />
            </div>
          </div>
          <Button type="submit" className="w-full">Save Changes</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
