import { useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { FileUp, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

interface ScannedEntry {
  patient_name: string;
  patient_surname: string;
  patient_id_number: string;
  reason: string;
  comments: string;
  selected: boolean;
}

interface Props {
  teamId: string;
  clinicDate: string;
  onAdded: () => void;
}

export default function ScanOutpatientListDialog({ teamId, clinicDate, onAdded }: Props) {
  const { user } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [entries, setEntries] = useState<ScannedEntry[]>([]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      const base64 = dataUrl.split(",")[1];
      const mimeType = file.type || "image/png";

      setScanning(true);
      try {
        const { data, error } = await supabase.functions.invoke("extract-outpatient-list", {
          body: { fileBase64: base64, mimeType },
        });

        if (error) { toast.error("Failed to scan: " + error.message); return; }
        if (data?.error) { toast.error(data.error); return; }

        const patients = (data?.patients || []).map((p: any) => ({
          patient_name: p.name || "",
          patient_surname: p.surname || "",
          patient_id_number: p.id_number || "",
          reason: p.reason || "",
          comments: p.comments || "",
          selected: true,
        }));

        if (patients.length === 0) {
          toast.error("No patients found in the document");
          return;
        }

        setEntries(patients);
        setDialogOpen(true);
      } catch (err: any) {
        toast.error("Failed to process document");
        console.error(err);
      } finally {
        setScanning(false);
        if (fileRef.current) fileRef.current.value = "";
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    const selected = entries.filter((e) => e.selected && e.patient_name.trim());
    if (selected.length === 0) { toast.error("No patients selected"); return; }

    setSaving(true);
    try {
      const rows = selected.map((e) => ({
        team_id: teamId,
        list_type: "monday_clinic",
        clinic_date: clinicDate,
        patient_name: e.patient_name,
        patient_surname: e.patient_surname || null,
        patient_id_number: e.patient_id_number || null,
        reason: e.reason || null,
        comments: e.comments || null,
        created_by: user?.id,
      }));

      const { error } = await supabase.from("outpatient_list_entries").insert(rows);
      if (error) { toast.error(error.message); return; }

      toast.success(`${selected.length} patient(s) added to Monday clinic`);
      setDialogOpen(false);
      onAdded();
    } catch (err: any) {
      toast.error("Failed to save");
    }
    setSaving(false);
  };

  const updateEntry = (idx: number, field: keyof ScannedEntry, value: string) => {
    setEntries((prev) => prev.map((e, i) => i === idx ? { ...e, [field]: value } : e));
  };

  const selectedCount = entries.filter((e) => e.selected).length;

  return (
    <>
      <input ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={handleFileSelect} />
      <Button size="sm" variant="outline" disabled={scanning} onClick={() => fileRef.current?.click()}>
        {scanning ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <FileUp className="mr-1 h-4 w-4" />}
        {scanning ? "Scanning..." : "Scan List"}
      </Button>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Review Scanned Patient List</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {entries.length} patient(s) found. Review and edit before adding to Monday clinic.
          </p>

          <div className="space-y-3 max-h-[50vh] overflow-y-auto">
            {entries.map((entry, idx) => (
              <div
                key={idx}
                className={`rounded-lg border p-3 space-y-2 ${entry.selected ? "border-primary/30 bg-primary/5" : "border-border opacity-50"}`}
              >
                <div className="flex items-center gap-2">
                  <Checkbox
                    checked={entry.selected}
                    onCheckedChange={() => setEntries((p) => p.map((e, i) => i === idx ? { ...e, selected: !e.selected } : e))}
                  />
                  <span className="text-sm font-medium flex-1">
                    {entry.patient_name} {entry.patient_surname}
                  </span>
                  <Button
                    variant="ghost" size="icon" className="h-6 w-6"
                    onClick={() => setEntries((p) => p.filter((_, i) => i !== idx))}
                  >
                    <Trash2 className="h-3 w-3 text-muted-foreground" />
                  </Button>
                </div>
                {entry.selected && (
                  <div className="grid grid-cols-2 gap-2 pl-6">
                    <div>
                      <Label className="text-xs">Name</Label>
                      <Input className="h-7 text-xs" value={entry.patient_name} onChange={(e) => updateEntry(idx, "patient_name", e.target.value)} />
                    </div>
                    <div>
                      <Label className="text-xs">Surname</Label>
                      <Input className="h-7 text-xs" value={entry.patient_surname} onChange={(e) => updateEntry(idx, "patient_surname", e.target.value)} />
                    </div>
                    <div>
                      <Label className="text-xs">ID</Label>
                      <Input className="h-7 text-xs" value={entry.patient_id_number} onChange={(e) => updateEntry(idx, "patient_id_number", e.target.value)} />
                    </div>
                    <div>
                      <Label className="text-xs">Reason</Label>
                      <Input className="h-7 text-xs" value={entry.reason} onChange={(e) => updateEntry(idx, "reason", e.target.value)} />
                    </div>
                    <div className="col-span-2">
                      <Label className="text-xs">Comments</Label>
                      <Input className="h-7 text-xs" value={entry.comments} onChange={(e) => updateEntry(idx, "comments", e.target.value)} />
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2">
            <Badge variant="secondary">{selectedCount} selected</Badge>
            <Button onClick={handleSave} disabled={saving || selectedCount === 0}>
              {saving ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null}
              Add {selectedCount} Patient{selectedCount !== 1 ? "s" : ""}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
