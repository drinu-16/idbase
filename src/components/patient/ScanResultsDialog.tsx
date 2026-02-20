import { useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Camera, Loader2, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

// ---- Types ----

interface ExtractedBlood {
  test_name: string;
  value: number | null;
  collected_at?: string;
  range_low?: number | null;
  range_high?: number | null;
  selected: boolean;
  isDuplicate?: boolean;
  isAmendment?: boolean;
  amendmentNote?: string;
}

interface ExtractedSensitivity {
  antibiotic: string;
  result: "S" | "I" | "R";
}

interface ExtractedOrganism {
  name: string;
  sensitivities: ExtractedSensitivity[];
}

interface ExtractedMicro {
  specimen_type: string;
  specimen_date: string;
  specimen_time: string;
  status: string;
  notes: string;
  organisms: ExtractedOrganism[];
  selected: boolean;
  isDuplicate?: boolean;
  isAmendment?: boolean;
  amendmentNote?: string;
}

interface ExtractedNote {
  content: string;
  date: string | null;
  selected: boolean;
  isDuplicate?: boolean;
}

interface ExtractedRadiology {
  investigation_type: string;
  date_performed: string | null;
  time_performed: string;
  result: string;
  reporting_doctor: string | null;
  status: string;
  selected: boolean;
  isDuplicate?: boolean;
  isAmendment?: boolean;
  amendmentNote?: string;
}

type DetectedType = "blood" | "microbiology" | "notes" | "radiology" | "unknown";

interface ScanResultsDialogProps {
  patientId: string;
  onResultsAdded: () => void;
}

// ---- Deduplication helpers ----

function normalizeDate(d: string | null | undefined): string {
  if (!d) return "";
  return d.substring(0, 10); // YYYY-MM-DD
}

function roughlyEqual(a: number | null, b: number | null): boolean {
  if (a === null && b === null) return true;
  if (a === null || b === null) return false;
  return Math.abs(a - b) < 0.01;
}

function normalizeText(s: string): string {
  return s.replace(/\s+/g, " ").trim().toLowerCase();
}

export default function ScanResultsDialog({ patientId, onResultsAdded }: ScanResultsDialogProps) {
  const { user } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);
  const [scanning, setScanning] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [detectedType, setDetectedType] = useState<DetectedType>("unknown");
  const [bloodResults, setBloodResults] = useState<ExtractedBlood[]>([]);
  const [microResults, setMicroResults] = useState<ExtractedMicro[]>([]);
  const [notesResults, setNotesResults] = useState<ExtractedNote[]>([]);
  const [radiologyResults, setRadiologyResults] = useState<ExtractedRadiology[]>([]);
  const [dupStats, setDupStats] = useState({ duplicates: 0, amendments: 0 });

  const resetAll = () => {
    setDetectedType("unknown");
    setBloodResults([]);
    setMicroResults([]);
    setNotesResults([]);
    setRadiologyResults([]);
    setDupStats({ duplicates: 0, amendments: 0 });
  };

  // Fetch existing data and mark duplicates/amendments
  const deduplicateResults = async (
    bloods: ExtractedBlood[],
    micros: ExtractedMicro[],
    notes: ExtractedNote[],
    rads: ExtractedRadiology[]
  ) => {
    let duplicates = 0;
    let amendments = 0;

    // Fetch existing data in parallel
    const [existingBloods, existingMicros, existingNotes, existingRads] = await Promise.all([
      bloods.length > 0
        ? supabase.from("blood_results").select("test_name, result_value, collected_at").eq("patient_id", patientId).then(r => r.data || [])
        : Promise.resolve([]),
      micros.length > 0
        ? supabase.from("microbiology_cultures").select("specimen_type, specimen_date, status, notes").eq("patient_id", patientId).then(r => r.data || [])
        : Promise.resolve([]),
      notes.length > 0
        ? supabase.from("patient_notes").select("content").eq("patient_id", patientId).then(r => r.data || [])
        : Promise.resolve([]),
      rads.length > 0
        ? supabase.from("radiology_results").select("investigation_type, date_performed, result, reporting_doctor, status").eq("patient_id", patientId).then(r => r.data || [])
        : Promise.resolve([]),
    ]);

    // Deduplicate blood results
    for (const b of bloods) {
      const dateNorm = normalizeDate(b.collected_at);
      const nameNorm = b.test_name.trim().toLowerCase();

      const match = existingBloods.find(
        (e: any) => e.test_name.trim().toLowerCase() === nameNorm && normalizeDate(e.collected_at) === dateNorm
      );

      if (match) {
        if (roughlyEqual(match.result_value, b.value)) {
          b.isDuplicate = true;
          b.selected = false;
          duplicates++;
        } else if (b.value !== null) {
          b.isAmendment = true;
          b.amendmentNote = `Existing value: ${match.result_value ?? "null"} → New: ${b.value}`;
          amendments++;
        }
      }
    }

    // Deduplicate microbiology
    for (const m of micros) {
      const dateNorm = normalizeDate(m.specimen_date);
      const typeNorm = m.specimen_type.trim().toLowerCase();

      const match = existingMicros.find(
        (e: any) => e.specimen_type.trim().toLowerCase() === typeNorm && normalizeDate(e.specimen_date) === dateNorm
      );

      if (match) {
        if (match.status === m.status) {
          m.isDuplicate = true;
          m.selected = false;
          duplicates++;
        } else {
          m.isAmendment = true;
          m.amendmentNote = `Status changed: ${match.status} → ${m.status}`;
          amendments++;
        }
      }
    }

    // Deduplicate notes
    for (const n of notes) {
      const contentNorm = normalizeText(n.content);
      const match = existingNotes.find((e: any) => normalizeText(e.content) === contentNorm);
      if (match) {
        n.isDuplicate = true;
        n.selected = false;
        duplicates++;
      }
    }

    // Deduplicate radiology
    for (const r of rads) {
      const dateNorm = normalizeDate(r.date_performed);
      const typeNorm = r.investigation_type.trim().toLowerCase();

      const match = existingRads.find(
        (e: any) => e.investigation_type.trim().toLowerCase() === typeNorm && normalizeDate(e.date_performed) === dateNorm
      );

      if (match) {
        const existingResultNorm = normalizeText(match.result || "");
        const newResultNorm = normalizeText(r.result || "");
        if (existingResultNorm === newResultNorm) {
          r.isDuplicate = true;
          r.selected = false;
          duplicates++;
        } else {
          r.isAmendment = true;
          r.amendmentNote = "Updated findings available";
          amendments++;
        }
      }
    }

    setDupStats({ duplicates, amendments });
    return { bloods, micros, notes, rads };
  };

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

        const type: DetectedType = data?.type || "unknown";
        setDetectedType(type);

        // Blood
        const bloods: ExtractedBlood[] = (data?.blood_results || []).map((r: any) => ({
          test_name: r.test_name || "",
          value: typeof r.value === "number" ? r.value : null,
          collected_at: r.collected_at || format(new Date(), "yyyy-MM-dd"),
          range_low: typeof r.range_low === "number" ? r.range_low : null,
          range_high: typeof r.range_high === "number" ? r.range_high : null,
          selected: r.value !== null,
        }));

        // Microbiology
        const micros: ExtractedMicro[] = (data?.microbiology_results || []).map((r: any) => ({
          specimen_type: r.specimen_type || "Other",
          specimen_date: r.specimen_date || format(new Date(), "yyyy-MM-dd"),
          specimen_time: r.specimen_time || r.time || "",
          status: r.status || "pending",
          notes: r.notes || "",
          organisms: (r.organisms || []).map((o: any) => ({
            name: o.name || "",
            sensitivities: (o.sensitivities || []).map((s: any) => ({
              antibiotic: s.antibiotic || "",
              result: s.result || "S",
            })),
          })),
          selected: true,
        }));

        // Notes
        const notes: ExtractedNote[] = (data?.notes_results || []).map((r: any) => ({
          content: r.content || "",
          date: r.date || null,
          selected: true,
        }));

        // Radiology
        const rads: ExtractedRadiology[] = (data?.radiology_results || []).map((r: any) => ({
          investigation_type: r.investigation_type || r.modality || "",
          date_performed: r.date_performed || r.date || null,
          time_performed: r.time_performed || r.time || "",
          result: r.result || r.findings || "",
          reporting_doctor: r.reporting_doctor || null,
          status: r.status || "normal",
          selected: true,
        }));

        const totalItems = bloods.length + micros.length + notes.length + rads.length;
        if (totalItems === 0) {
          toast.info("No clinical data found in this image.");
          return;
        }

        // Deduplicate against existing data
        const deduped = await deduplicateResults(bloods, micros, notes, rads);

        setBloodResults(deduped.bloods);
        setMicroResults(deduped.micros);
        setNotesResults(deduped.notes);
        setRadiologyResults(deduped.rads);

        setDialogOpen(true);
      } catch (err: any) {
        toast.error("Failed to process image");
        console.error(err);
      } finally {
        setScanning(false);
        if (fileRef.current) fileRef.current.value = "";
      }
    };
    reader.readAsDataURL(file);
  };

  // ---- Save handlers ----

  const saveBlood = async () => {
    const toInsert = bloodResults.filter((r) => r.selected && r.test_name);
    if (toInsert.length === 0) return 0;
    const { error } = await supabase.from("blood_results").insert(
      toInsert.map((r) => ({
        patient_id: patientId,
        test_name: r.test_name,
        result_value: r.value,
        unit: null,
        collected_at: r.collected_at || format(new Date(), "yyyy-MM-dd"),
      }))
    );
    if (error) throw error;

    // Upsert reference ranges extracted from OCR
    const rangesWithData = toInsert.filter((r) => r.range_low != null || r.range_high != null);
    if (rangesWithData.length > 0) {
      // Deduplicate by test_name, take the first range found
      const rangeMap = new Map<string, { range_low: number | null; range_high: number | null }>();
      for (const r of rangesWithData) {
        if (!rangeMap.has(r.test_name)) {
          rangeMap.set(r.test_name, { range_low: r.range_low ?? null, range_high: r.range_high ?? null });
        }
      }
      for (const [testName, range] of rangeMap) {
        await supabase.from("blood_test_ranges").upsert(
          { test_name: testName, range_low: range.range_low, range_high: range.range_high },
          { onConflict: "test_name" }
        );
      }
    }

    return toInsert.length;
  };

  const saveMicro = async () => {
    const toInsert = microResults.filter((r) => r.selected);
    if (toInsert.length === 0) return 0;
    let count = 0;
    for (const culture of toInsert) {
      const { data, error } = await supabase.from("microbiology_cultures").insert({
        patient_id: patientId,
        specimen_type: culture.specimen_type,
        specimen_date: culture.specimen_date,
        specimen_time: culture.specimen_time || null,
        status: culture.status,
        notes: culture.notes,
        created_by: user?.id,
      } as any).select("id").single();
      if (error || !data) continue;
      count++;

      for (const org of culture.organisms) {
        const { data: orgData } = await supabase.from("microbiology_organisms").insert({
          culture_id: data.id,
          name: org.name,
        }).select("id").single();

        if (orgData && org.sensitivities.length > 0) {
          await supabase.from("microbiology_sensitivities").insert(
            org.sensitivities.map((s) => ({ organism_id: orgData.id, antibiotic: s.antibiotic, result: s.result }))
          );
        }
      }
    }
    return count;
  };

  const saveNotes = async () => {
    const toInsert = notesResults.filter((r) => r.selected && r.content.trim());
    if (toInsert.length === 0) return 0;
    const { error } = await supabase.from("patient_notes").insert(
      toInsert.map((r) => ({
        patient_id: patientId,
        content: r.content,
        created_by: user?.id,
      }))
    );
    if (error) throw error;
    return toInsert.length;
  };

  const saveRadiology = async () => {
    const toInsert = radiologyResults.filter((r) => r.selected && r.investigation_type);
    if (toInsert.length === 0) return 0;
    const { error } = await supabase.from("radiology_results" as any).insert(
      toInsert.map((r) => ({
        patient_id: patientId,
        investigation_type: r.investigation_type,
        date_performed: r.date_performed || null,
        time_performed: r.time_performed || null,
        result: r.result,
        reporting_doctor: r.reporting_doctor || null,
        status: r.status || "normal",
        created_by: user?.id,
      }))
    );
    if (error) throw error;
    return toInsert.length;
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const counts: string[] = [];
      const bloodCount = await saveBlood();
      if (bloodCount > 0) counts.push(`${bloodCount} blood result(s)`);

      const microCount = await saveMicro();
      if (microCount > 0) counts.push(`${microCount} culture(s)`);

      const noteCount = await saveNotes();
      if (noteCount > 0) counts.push(`${noteCount} note(s)`);

      const radCount = await saveRadiology();
      if (radCount > 0) counts.push(`${radCount} radiology report(s)`);

      if (counts.length === 0) {
        toast.info("No items selected to save.");
      } else {
        toast.success(`Imported: ${counts.join(", ")}`);
        setDialogOpen(false);
        resetAll();
        onResultsAdded();
      }
    } catch (err: any) {
      toast.error("Failed to save: " + (err.message || "Unknown error"));
    }
    setSaving(false);
  };

  const totalSelected =
    bloodResults.filter((r) => r.selected).length +
    microResults.filter((r) => r.selected).length +
    notesResults.filter((r) => r.selected).length +
    radiologyResults.filter((r) => r.selected).length;

  const typeLabel: Record<DetectedType, string> = {
    blood: "Blood Investigations",
    microbiology: "Microbiology",
    notes: "Clinical Notes",
    radiology: "Radiology",
    unknown: "Clinical Data",
  };

  const DupBadge = () => <Badge variant="outline" className="text-xs bg-muted text-muted-foreground">Duplicate</Badge>;
  const AmendBadge = ({ note }: { note?: string }) => (
    <Badge variant="outline" className="text-xs bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200" title={note}>
      Amendment
    </Badge>
  );

  return (
    <>
      <input ref={fileRef} type="file" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx" className="hidden" onChange={handleFileSelect} />
      <Button
        size="sm"
        className="h-9 shrink-0 bg-primary text-primary-foreground hover:bg-primary/90"
        disabled={scanning}
        onClick={() => fileRef.current?.click()}
      >
        {scanning ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Camera className="mr-1 h-4 w-4" />}
        {scanning ? "Scanning..." : "Scan Results"}
      </Button>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              Extracted {typeLabel[detectedType]}
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground mb-1">
            Review the extracted data. Toggle items to include, edit as needed, then import.
          </p>
          {(dupStats.duplicates > 0 || dupStats.amendments > 0) && (
            <p className="text-xs text-muted-foreground mb-3">
              {dupStats.duplicates > 0 && <span className="mr-3">🔁 {dupStats.duplicates} duplicate(s) auto-skipped</span>}
              {dupStats.amendments > 0 && <span>📝 {dupStats.amendments} possible amendment(s) detected</span>}
            </p>
          )}

          {/* Blood Results */}
          {bloodResults.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground">Blood Investigations ({bloodResults.length})</h3>
              {bloodResults.map((r, idx) => (
                <div
                  key={idx}
                  className={`flex items-center gap-2 rounded border p-2 text-sm ${
                    r.isDuplicate ? "border-muted bg-muted/30 opacity-60" :
                    r.isAmendment ? "border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950" :
                    r.selected ? "border-primary/30 bg-primary/5" : "border-border opacity-50"
                  }`}
                >
                  <Checkbox checked={r.selected} onCheckedChange={() => setBloodResults((p) => p.map((x, i) => i === idx ? { ...x, selected: !x.selected } : x))} className="h-4 w-4" />
                  <Input value={r.test_name} onChange={(e) => setBloodResults((p) => p.map((x, i) => i === idx ? { ...x, test_name: e.target.value } : x))} className="h-7 text-sm flex-1 min-w-0" placeholder="Test name" />
                  <Input type="number" step="any" value={r.value ?? ""} onChange={(e) => setBloodResults((p) => p.map((x, i) => i === idx ? { ...x, value: e.target.value ? parseFloat(e.target.value) : null } : x))} className="h-7 text-sm w-20" placeholder="Value" />
                  <Input type="date" value={r.collected_at || ""} onChange={(e) => setBloodResults((p) => p.map((x, i) => i === idx ? { ...x, collected_at: e.target.value } : x))} className="h-7 text-sm w-32" />
                  {r.isDuplicate && <DupBadge />}
                  {r.isAmendment && <AmendBadge note={r.amendmentNote} />}
                  <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => setBloodResults((p) => p.filter((_, i) => i !== idx))}>
                    <Trash2 className="h-3 w-3 text-muted-foreground" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          {/* Microbiology Results */}
          {microResults.length > 0 && (
            <div className="space-y-2 mt-4">
              <h3 className="text-sm font-semibold text-foreground">Microbiology ({microResults.length} culture(s))</h3>
              {microResults.map((culture, idx) => (
                <div
                  key={idx}
                  className={`rounded border p-3 text-sm space-y-2 ${
                    culture.isDuplicate ? "border-muted bg-muted/30 opacity-60" :
                    culture.isAmendment ? "border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950" :
                    culture.selected ? "border-primary/30 bg-primary/5" : "border-border opacity-50"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Checkbox checked={culture.selected} onCheckedChange={() => setMicroResults((p) => p.map((x, i) => i === idx ? { ...x, selected: !x.selected } : x))} className="h-4 w-4" />
                    <span className="font-medium">{culture.specimen_type}</span>
                    <span className="text-muted-foreground">·</span>
                    <span className="text-muted-foreground">{culture.specimen_date}</span>
                    <Badge variant="outline" className="text-xs capitalize">{culture.status}</Badge>
                    {culture.isDuplicate && <DupBadge />}
                    {culture.isAmendment && <AmendBadge note={culture.amendmentNote} />}
                    <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 ml-auto" onClick={() => setMicroResults((p) => p.filter((_, i) => i !== idx))}>
                      <Trash2 className="h-3 w-3 text-muted-foreground" />
                    </Button>
                  </div>
                  {culture.notes && <p className="text-xs text-muted-foreground pl-6">{culture.notes}</p>}
                  {culture.organisms.map((org, oi) => (
                    <div key={oi} className="pl-6 space-y-1">
                      <p className="text-sm font-medium">{org.name}</p>
                      {org.sensitivities.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {org.sensitivities.map((s, si) => (
                            <span
                              key={si}
                              className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${
                                s.result === "S" ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" :
                                s.result === "R" ? "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200" :
                                "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200"
                              }`}
                            >
                              {s.antibiotic}: {s.result}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}

          {/* Notes Results */}
          {notesResults.length > 0 && (
            <div className="space-y-2 mt-4">
              <h3 className="text-sm font-semibold text-foreground">Clinical Notes ({notesResults.length})</h3>
              {notesResults.map((note, idx) => (
                <div
                  key={idx}
                  className={`flex items-start gap-2 rounded border p-3 text-sm ${
                    note.isDuplicate ? "border-muted bg-muted/30 opacity-60" :
                    note.selected ? "border-primary/30 bg-primary/5" : "border-border opacity-50"
                  }`}
                >
                  <Checkbox checked={note.selected} onCheckedChange={() => setNotesResults((p) => p.map((x, i) => i === idx ? { ...x, selected: !x.selected } : x))} className="h-4 w-4 mt-1" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="whitespace-pre-wrap text-sm flex-1">{note.content}</p>
                      {note.isDuplicate && <DupBadge />}
                    </div>
                    {note.date && <p className="text-xs text-muted-foreground mt-1">{note.date}</p>}
                  </div>
                  <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={() => setNotesResults((p) => p.filter((_, i) => i !== idx))}>
                    <Trash2 className="h-3 w-3 text-muted-foreground" />
                  </Button>
                </div>
              ))}
            </div>
          )}

          {/* Radiology Results */}
          {radiologyResults.length > 0 && (
            <div className="space-y-2 mt-4">
              <h3 className="text-sm font-semibold text-foreground">Radiology ({radiologyResults.length})</h3>
              {radiologyResults.map((rad, idx) => (
                <div
                  key={idx}
                  className={`rounded border p-3 text-sm space-y-1 ${
                    rad.isDuplicate ? "border-muted bg-muted/30 opacity-60" :
                    rad.isAmendment ? "border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950" :
                    rad.selected ? "border-primary/30 bg-primary/5" : "border-border opacity-50"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Checkbox checked={rad.selected} onCheckedChange={() => setRadiologyResults((p) => p.map((x, i) => i === idx ? { ...x, selected: !x.selected } : x))} className="h-4 w-4" />
                    <span className="font-medium">{rad.investigation_type}</span>
                    {rad.date_performed && <span className="text-muted-foreground text-xs">{rad.date_performed}</span>}
                    <Badge variant={rad.status === "abnormal" ? "destructive" : "outline"} className="text-xs capitalize">{rad.status}</Badge>
                    {rad.isDuplicate && <DupBadge />}
                    {rad.isAmendment && <AmendBadge note={rad.amendmentNote} />}
                    <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 ml-auto" onClick={() => setRadiologyResults((p) => p.filter((_, i) => i !== idx))}>
                      <Trash2 className="h-3 w-3 text-muted-foreground" />
                    </Button>
                  </div>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap pl-6">{rad.result}</p>
                  {rad.reporting_doctor && <p className="text-xs text-muted-foreground pl-6">Reported by: {rad.reporting_doctor}</p>}
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-between items-center mt-4 pt-3 border-t border-border">
            <span className="text-sm text-muted-foreground">{totalSelected} item(s) selected</span>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleSave} disabled={saving || totalSelected === 0}>
                {saving ? "Saving..." : `Import ${totalSelected} Item${totalSelected !== 1 ? "s" : ""}`}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
