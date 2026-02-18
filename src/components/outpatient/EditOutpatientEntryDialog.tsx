import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Pencil } from "lucide-react";
import { toast } from "sonner";

interface OutpatientEntry {
  id: string;
  patient_name: string;
  patient_surname: string | null;
  patient_id_number: string | null;
  reason: string | null;
  comments: string | null;
  mop_timeframe?: string | null;
}

interface Props {
  entry: OutpatientEntry;
  onUpdated: () => void;
}

export default function EditOutpatientEntryDialog({ entry, onUpdated }: Props) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(entry.patient_name);
  const [surname, setSurname] = useState(entry.patient_surname || "");
  const [idNumber, setIdNumber] = useState(entry.patient_id_number || "");
  const [mopTimeframe, setMopTimeframe] = useState(entry.mop_timeframe || "");
  const [reason, setReason] = useState(entry.reason || "");
  const [comments, setComments] = useState(entry.comments || "");

  const handleOpen = () => {
    setName(entry.patient_name);
    setSurname(entry.patient_surname || "");
    setIdNumber(entry.patient_id_number || "");
    setMopTimeframe(entry.mop_timeframe || "");
    setReason(entry.reason || "");
    setComments(entry.comments || "");
    setOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase
      .from("outpatient_list_entries")
      .update({
        patient_name: name,
        patient_surname: surname || null,
        patient_id_number: idNumber || null,
        mop_timeframe: mopTimeframe || null,
        reason: reason || null,
        comments: comments || null,
      } as any)
      .eq("id", entry.id);
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Entry updated");
      setOpen(false);
      onUpdated();
    }
  };

  return (
    <>
      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={handleOpen}>
        <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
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
            <div className="space-y-1">
              <Label>ID</Label>
              <Input value={idNumber} onChange={(e) => setIdNumber(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>MOP Timeframe</Label>
              <Input value={mopTimeframe} onChange={(e) => setMopTimeframe(e.target.value)} placeholder="e.g. 2 weeks, ASAP" />
            </div>
            <div className="space-y-1">
              <Label>Reason</Label>
              <Input value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Comments</Label>
              <Textarea value={comments} onChange={(e) => setComments(e.target.value)} rows={3} />
            </div>
            <Button type="submit" className="w-full">Save Changes</Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
