import { useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

interface InvRow { name: string; value: string; date?: string; time?: string }
interface MicroRow { date: string; time?: string; specimen: string; organisms: string }
interface RadiologyRow { date: string; time?: string; type: string; result: string; status: string }

interface ExtractedInv { name: string; value: string; date: string; time: string; selected: boolean }
interface ExtractedMicro { date: string; time: string; specimen: string; organisms: string; selected: boolean }
interface ExtractedRad { date: string; time: string; type: string; result: string; status: string; selected: boolean }

interface Props {
  consultId: string;
  investigations: InvRow[];
  microbiology: MicroRow[];
  radiology: RadiologyRow[];
  onSaved: (inv: InvRow[], micro: MicroRow[], rad: RadiologyRow[]) => void;
}

export default function ScanConsultResultsDialog({ consultId, investigations, microbiology, radiology, onSaved }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [scanning, setScanning] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [invResults, setInvResults] = useState<ExtractedInv[]>([]);
  const [microResults, setMicroResults] = useState<ExtractedMicro[]>([]);
  const [radResults, setRadResults] = useState<ExtractedRad[]>([]);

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
        const { data, error } = await supabase.functions.invoke("extract-blood-results", {
          body: { imageBase64: base64, mimeType },
        });

        if (error) { toast.error("Failed to scan: " + error.message); return; }
        if (data?.error) { toast.error(data.error); return; }

        const invs: ExtractedInv[] = (data?.blood_results || []).map((r: any) => ({
          name: r.test_name || "",
          value: r.value != null ? String(r.value) : "",
          date: r.collected_at || format(new Date(), "yyyy-MM-dd"),
          time: r.time || "",
          selected: true,
        }));

        const micros: ExtractedMicro[] = (data?.microbiology_results || []).map((r: any) => ({
          date: r.specimen_date || format(new Date(), "yyyy-MM-dd"),
          time: r.specimen_time || r.time || "",
          specimen: r.specimen_type || "",
          organisms: [
            r.notes || "",
            ...(r.organisms || []).map((o: any) => {
              const sens = (o.sensitivities || []).map((s: any) => `(${s.result}) ${s.antibiotic}`).join(", ");
              return `${o.name}${sens ? `: ${sens}` : ""}`;
            }),
          ].filter(Boolean).join("\n"),
          selected: true,
        }));

        const rads: ExtractedRad[] = (data?.radiology_results || []).map((r: any) => ({
          date: r.date_performed || r.date || format(new Date(), "yyyy-MM-dd"),
          time: r.time_performed || r.time || "",
          type: r.investigation_type || r.modality || "",
          result: r.result || r.findings || "",
          status: r.status || "normal",
          selected: true,
        }));

        const total = invs.length + micros.length + rads.length;
        if (total === 0) { toast.info("No clinical data found."); return; }

        setInvResults(invs);
        setMicroResults(micros);
        setRadResults(rads);
        setDialogOpen(true);
      } catch (err: any) {
        toast.error("Failed to process");
        console.error(err);
      } finally {
        setScanning(false);
        if (fileRef.current) fileRef.current.value = "";
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const newInv = [...investigations, ...invResults.filter(r => r.selected).map(r => ({ name: r.name, value: r.value, date: r.date, time: r.time }))];
      const newMicro = [...microbiology, ...microResults.filter(r => r.selected).map(r => ({ date: r.date, time: r.time, specimen: r.specimen, organisms: r.organisms }))];
      const newRad = [...radiology, ...radResults.filter(r => r.selected).map(r => ({ date: r.date, time: r.time, type: r.type, result: r.result, status: r.status }))];

      const { error } = await supabase
        .from("consults")
        .update({ investigations: newInv as any, microbiology: newMicro as any, radiology: newRad as any } as any)
        .eq("id", consultId);

      if (error) throw error;

      const counts: string[] = [];
      const ic = invResults.filter(r => r.selected).length;
      const mc = microResults.filter(r => r.selected).length;
      const rc = radResults.filter(r => r.selected).length;
      if (ic) counts.push(`${ic} investigation(s)`);
      if (mc) counts.push(`${mc} culture(s)`);
      if (rc) counts.push(`${rc} radiology report(s)`);

      toast.success(`Imported: ${counts.join(", ")}`);
      onSaved(newInv, newMicro, newRad);
      setDialogOpen(false);
      setInvResults([]);
      setMicroResults([]);
      setRadResults([]);
    } catch (err: any) {
      toast.error("Failed to save: " + (err.message || "Unknown error"));
    }
    setSaving(false);
  };

  const totalSelected = invResults.filter(r => r.selected).length + microResults.filter(r => r.selected).length + radResults.filter(r => r.selected).length;

  return (
    <>
      <input ref={fileRef} type="file" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx" className="hidden" onChange={handleFileSelect} />
      <Button size="sm" variant="outline" disabled={scanning} onClick={() => fileRef.current?.click()}>
        {scanning ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Camera className="mr-1 h-3.5 w-3.5" />}
        {scanning ? "Scanning…" : "Scan Results"}
      </Button>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Extracted Results</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground mb-2">Review and select items to import into this consult.</p>

          {invResults.length > 0 && (
            <div className="mb-4">
              <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-2">Investigations ({invResults.filter(r => r.selected).length}/{invResults.length})</h3>
              <div className="space-y-1">
                {invResults.map((r, i) => (
                  <label key={i} className="flex items-center gap-2 text-sm p-1.5 rounded hover:bg-muted/50 cursor-pointer">
                    <Checkbox checked={r.selected} onCheckedChange={(v) => { const a = [...invResults]; a[i] = { ...a[i], selected: !!v }; setInvResults(a); }} />
                    <span className="font-medium w-28 truncate">{r.name}</span>
                    <span className="flex-1 truncate">{r.value}</span>
                    <span className="text-xs text-muted-foreground">{r.date}{r.time ? ` ${r.time}` : ""}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {microResults.length > 0 && (
            <div className="mb-4">
              <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-2">Microbiology ({microResults.filter(r => r.selected).length}/{microResults.length})</h3>
              <div className="space-y-1">
                {microResults.map((r, i) => (
                  <label key={i} className="flex items-start gap-2 text-sm p-1.5 rounded hover:bg-muted/50 cursor-pointer">
                    <Checkbox className="mt-0.5" checked={r.selected} onCheckedChange={(v) => { const a = [...microResults]; a[i] = { ...a[i], selected: !!v }; setMicroResults(a); }} />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium">{r.specimen} <span className="text-xs text-muted-foreground">{r.date}{r.time ? ` ${r.time}` : ""}</span></p>
                      <p className="text-xs text-muted-foreground whitespace-pre-wrap truncate">{r.organisms}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          {radResults.length > 0 && (
            <div className="mb-4">
              <h3 className="text-xs font-semibold uppercase text-muted-foreground mb-2">Radiology ({radResults.filter(r => r.selected).length}/{radResults.length})</h3>
              <div className="space-y-1">
                {radResults.map((r, i) => (
                  <label key={i} className="flex items-start gap-2 text-sm p-1.5 rounded hover:bg-muted/50 cursor-pointer">
                    <Checkbox className="mt-0.5" checked={r.selected} onCheckedChange={(v) => { const a = [...radResults]; a[i] = { ...a[i], selected: !!v }; setRadResults(a); }} />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium">{r.type} <span className="text-xs text-muted-foreground">{r.date}{r.time ? ` ${r.time}` : ""}</span></p>
                      <p className="text-xs text-muted-foreground truncate">{r.result}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving || totalSelected === 0}>
              {saving ? "Saving…" : `Import ${totalSelected} item(s)`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
