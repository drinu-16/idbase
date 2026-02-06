import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { LogOut } from "lucide-react";
import { toast } from "sonner";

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
  patientId: string;
  patientName: string;
}

export default function DischargePatientDialog({ patientId, patientName }: Props) {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const handleDischarge = async (type: string) => {
    const { error } = await supabase
      .from("patients")
      .update({
        discharged_at: new Date().toISOString(),
        discharge_type: type,
      })
      .eq("id", patientId);

    if (error) {
      toast.error(error.message);
    } else {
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
          <DialogTitle>Discharge {patientName}</DialogTitle>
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
