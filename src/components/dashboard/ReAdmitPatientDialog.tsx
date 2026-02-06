import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";

type Patient = Tables<"patients">;

interface Props {
  patient: Patient;
  onReadmitted: () => void;
}

export default function ReAdmitPatientDialog({ patient, onReadmitted }: Props) {
  const [open, setOpen] = useState(false);
  const today = new Date().toISOString().split("T")[0];

  const [ward, setWard] = useState("");
  const [bed, setBed] = useState("");
  const [diagnosis, setDiagnosis] = useState(patient.diagnosis || "");
  const [dateOfAdmission, setDateOfAdmission] = useState(today);

  useEffect(() => {
    if (open) {
      setWard("");
      setBed("");
      setDiagnosis(patient.diagnosis || "");
      setDateOfAdmission(today);
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase
      .from("patients")
      .update({
        discharged_at: null,
        discharge_type: null,
        ward: ward || null,
        bed: bed || "",
        diagnosis: diagnosis || null,
        date_of_admission: dateOfAdmission || today,
      })
      .eq("id", patient.id);

    if (error) {
      toast.error(error.message);
    } else {
      toast.success(`${patient.name} re-admitted`);
      setOpen(false);
      onReadmitted();
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white">
          Re-admit
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Re-admit {patient.name} {patient.surname || ""}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          Update the patient details for re-admission.
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>Name</Label>
              <Input value={patient.name} disabled />
            </div>
            <div className="space-y-1">
              <Label>Surname</Label>
              <Input value={patient.surname || ""} disabled />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label>ID</Label>
              <Input value={patient.medical_record_number || ""} disabled />
            </div>
            <div className="space-y-1">
              <Label>Date of Birth</Label>
              <Input value={patient.date_of_birth || ""} disabled />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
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
          <div className="space-y-1">
            <Label>Date of Admission</Label>
            <Input type="date" value={dateOfAdmission} onChange={(e) => setDateOfAdmission(e.target.value)} />
          </div>
          <Button type="submit" className="w-full bg-green-600 hover:bg-green-700 text-white">
            Confirm Re-admission
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
