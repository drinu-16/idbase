import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";

type Patient = Tables<"patients">;

const DISCHARGE_TYPES = [
  "Own Home",
  "Residential Home",
  "SVPR",
  "KGH",
  "MCH",
  "DAMA",
  "RIP",
] as const;

interface Props {
  patient: Patient;
}

export default function DischargePatientDialog({ patient }: Props) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const handleDischarge = async (type: string) => {
    const now = new Date().toISOString();

    // Log the admission record
    const { error: admissionError } = await supabase.from("admissions").insert({
      patient_id: patient.id,
      admitted_at: patient.date_of_admission,
      discharged_at: now,
      discharge_type: type,
      ward: patient.ward || null,
      bed: patient.bed || null,
      diagnosis: patient.diagnosis || null,
    });

    if (admissionError) {
      toast.error(admissionError.message);
      return;
    }

    // Update patient as discharged
    const { error } = await supabase
      .from("patients")
      .update({
        discharged_at: now,
        discharge_type: type,
      })
      .eq("id", patient.id);

    if (error) {
      toast.error(error.message);
    } else {
      const patientName = `${patient.name} ${patient.surname || ""}`.trim();
      toast.success(`${patientName} discharged (${type})`);
      setOpen(false);
      navigate("/");
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="destructive">
          <LogOut className="mr-1 h-3.5 w-3.5" /> Discharge
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Discharge {patient.name} {patient.surname || ""}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground mb-4">
          Select the type of discharge:
        </p>
        <div className="grid grid-cols-2 gap-2">
          {DISCHARGE_TYPES.map((type) => (
            <Button
              key={type}
              variant="outline"
              className="justify-start"
              onClick={() => handleDischarge(type)}
            >
              {type}
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
