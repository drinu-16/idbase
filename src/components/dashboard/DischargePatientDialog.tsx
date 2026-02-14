import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { LogOut, CalendarIcon } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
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
  "Transferred",
] as const;

interface Props {
  patient: Patient;
}

export default function DischargePatientDialog({ patient }: Props) {
  const [open, setOpen] = useState(false);
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [transferredTo, setTransferredTo] = useState("");
  const [dischargeDate, setDischargeDate] = useState<Date>(new Date());
  const navigate = useNavigate();

  const handleOpen = (isOpen: boolean) => {
    setOpen(isOpen);
    if (isOpen) {
      setSelectedType(null);
      setTransferredTo("");
      setDischargeDate(new Date());
    }
  };

  const handleConfirm = async () => {
    if (!selectedType) return;
    if (selectedType === "Transferred" && !transferredTo.trim()) return;

    const dischargeLabel = selectedType === "Transferred"
      ? `Transferred to ${transferredTo.trim()}`
      : selectedType;
    const dischargedAt = dischargeDate.toISOString();

    const { error: admissionError } = await supabase.from("admissions").insert({
      patient_id: patient.id,
      admitted_at: patient.date_of_admission,
      discharged_at: dischargedAt,
      discharge_type: dischargeLabel,
      ward: patient.ward || null,
      bed: patient.bed || null,
      diagnosis: patient.diagnosis || null,
    });

    if (admissionError) {
      toast.error(admissionError.message);
      return;
    }

    const { error } = await supabase
      .from("patients")
      .update({
        discharged_at: dischargedAt,
        discharge_type: dischargeLabel,
      })
      .eq("id", patient.id);

    if (error) {
      toast.error(error.message);
    } else {
      const patientName = `${patient.name} ${patient.surname || ""}`.trim();
      toast.success(`${patientName} discharged (${dischargeLabel})`);
      setOpen(false);
      navigate("/");
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="destructive">
          <LogOut className="mr-1 h-3.5 w-3.5" /> Discharge
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Discharge {patient.name} {patient.surname || ""}</DialogTitle>
        </DialogHeader>

        <p className="text-sm text-muted-foreground">Select the type of discharge:</p>
        <div className="grid grid-cols-2 gap-2">
          {DISCHARGE_TYPES.map((type) => (
            <Button
              key={type}
              variant={selectedType === type ? "default" : "outline"}
              className="justify-start"
              onClick={() => setSelectedType(type)}
            >
              {type}
            </Button>
          ))}
        </div>

        {selectedType === "Transferred" && (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">Transferred to (consultant name):</p>
            <Input
              placeholder="Enter consultant name"
              value={transferredTo}
              onChange={(e) => setTransferredTo(e.target.value)}
              autoFocus
            />
          </div>
        )}

        <div className="space-y-2 pt-2">
          <p className="text-sm text-muted-foreground">Discharge date:</p>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  "w-full justify-start text-left font-normal",
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {format(dischargeDate, "PPP")}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={dischargeDate}
                onSelect={(d) => d && setDischargeDate(d)}
                initialFocus
                className={cn("p-3 pointer-events-auto")}
              />
            </PopoverContent>
          </Popover>
        </div>

        <Button
          onClick={handleConfirm}
          disabled={!selectedType || (selectedType === "Transferred" && !transferredTo.trim())}
          variant="destructive"
          className="w-full mt-2"
        >
          Confirm Discharge
        </Button>
      </DialogContent>
    </Dialog>
  );
}
