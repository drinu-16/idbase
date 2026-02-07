import { useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

interface ExtractedResult {
  test_name: string;
  value: number | null;
  collected_at?: string;
  selected: boolean;
}

interface ScanResultsDialogProps {
  patientId: string;
  onResultsAdded: () => void;
}

export default function ScanResultsDialog({ patientId, onResultsAdded }: ScanResultsDialogProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [scanning, setScanning] = useState(false);
  const [results, setResults] = useState<ExtractedResult[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Convert to base64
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

        if (error) {
          toast.error("Failed to scan image: " + error.message);
          return;
        }

        if (data?.error) {
          toast.error(data.error);
          return;
        }

        const extracted: ExtractedResult[] = (data?.results || []).map((r: any) => ({
          test_name: r.test_name || "",
          value: typeof r.value === "number" ? r.value : null,
          collected_at: r.collected_at || format(new Date(), "yyyy-MM-dd"),
          selected: r.value !== null,
        }));

        if (extracted.length === 0) {
          toast.info("No blood results found in this image.");
          return;
        }

        setResults(extracted);
        setDialogOpen(true);
      } catch (err: any) {
        toast.error("Failed to process image");
        console.error(err);
      } finally {
        setScanning(false);
        // Reset file input
        if (fileRef.current) fileRef.current.value = "";
      }
    };
    reader.readAsDataURL(file);
  };

  const toggleResult = (idx: number) => {
    setResults((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, selected: !r.selected } : r))
    );
  };

  const updateValue = (idx: number, value: string) => {
    setResults((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, value: value ? parseFloat(value) : null } : r))
    );
  };

  const updateTestName = (idx: number, name: string) => {
    setResults((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, test_name: name } : r))
    );
  };

  const updateDate = (idx: number, date: string) => {
    setResults((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, collected_at: date } : r))
    );
  };

  const removeResult = (idx: number) => {
    setResults((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    const toInsert = results.filter((r) => r.selected && r.test_name);
    if (toInsert.length === 0) {
      toast.info("No results selected to save.");
      return;
    }

    setSaving(true);
    const { error } = await supabase.from("blood_results").insert(
      toInsert.map((r) => ({
        patient_id: patientId,
        test_name: r.test_name,
        result_value: r.value,
        unit: null,
        collected_at: r.collected_at || format(new Date(), "yyyy-MM-dd"),
      }))
    );

    if (error) {
      toast.error("Failed to save results: " + error.message);
    } else {
      toast.success(`${toInsert.length} result(s) added successfully`);
      setDialogOpen(false);
      setResults([]);
      onResultsAdded();
    }
    setSaving(false);
  };

  const selectedCount = results.filter((r) => r.selected).length;

  return (
    <>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileSelect}
      />
      <Button
        size="sm"
        className="h-9 shrink-0 bg-primary text-primary-foreground hover:bg-primary/90"
        disabled={scanning}
        onClick={() => fileRef.current?.click()}
      >
        {scanning ? (
          <Loader2 className="mr-1 h-4 w-4 animate-spin" />
        ) : (
          <Camera className="mr-1 h-4 w-4" />
        )}
        {scanning ? "Scanning..." : "Scan Results"}
      </Button>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Extracted Results ({results.length} found)</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground mb-3">
            Review the extracted results. Edit names/values as needed, toggle which to import, then save.
          </p>
          <div className="space-y-2">
            {results.map((r, idx) => (
              <div
                key={idx}
                className={`flex items-center gap-2 rounded border p-2 text-sm ${
                  r.selected ? "border-primary/30 bg-primary/5" : "border-border opacity-50"
                }`}
              >
                <Checkbox
                  checked={r.selected}
                  onCheckedChange={() => toggleResult(idx)}
                  className="h-4 w-4"
                />
                <Input
                  value={r.test_name}
                  onChange={(e) => updateTestName(idx, e.target.value)}
                  className="h-7 text-sm flex-1 min-w-0"
                  placeholder="Test name"
                />
                <Input
                  type="number"
                  step="any"
                  value={r.value ?? ""}
                  onChange={(e) => updateValue(idx, e.target.value)}
                  className="h-7 text-sm w-20"
                  placeholder="Value"
                />
                <Input
                  type="date"
                  value={r.collected_at || ""}
                  onChange={(e) => updateDate(idx, e.target.value)}
                  className="h-7 text-sm w-32"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 shrink-0"
                  onClick={() => removeResult(idx)}
                >
                  <Trash2 className="h-3 w-3 text-muted-foreground" />
                </Button>
              </div>
            ))}
          </div>
          <div className="flex justify-between items-center mt-4">
            <span className="text-sm text-muted-foreground">
              {selectedCount} of {results.length} selected
            </span>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={saving || selectedCount === 0}>
                {saving ? "Saving..." : `Import ${selectedCount} Result${selectedCount !== 1 ? "s" : ""}`}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
