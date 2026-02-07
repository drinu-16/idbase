import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { FileUp, Loader2, Trash2, User, FlaskConical, TestTubes, FileText } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";

interface PatientData {
  name: string;
  surname: string;
  medical_record_number: string | null;
  date_of_birth: string | null;
  ward: string | null;
  bed: string | null;
  diagnosis: string | null;
  date_of_admission: string | null;
}

interface BloodResult {
  test_name: string;
  value: number | null;
  collected_at: string;
  selected: boolean;
}

interface MicroOrganism {
  name: string;
  sensitivities: { antibiotic: string; result: string }[];
}

interface MicroCulture {
  specimen_type: string;
  specimen_date: string;
  status: string;
  notes: string;
  organisms: MicroOrganism[];
  selected: boolean;
}

interface NoteItem {
  content: string;
  date: string | null;
  selected: boolean;
}

interface SmartUploadDialogProps {
  teamId: string;
  onCreated: () => void;
}

export default function SmartUploadDialog({ teamId, onCreated }: SmartUploadDialogProps) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [scanning, setScanning] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [patient, setPatient] = useState<PatientData>({
    name: "", surname: "", medical_record_number: null,
    date_of_birth: null, ward: null, bed: null, diagnosis: null, date_of_admission: null,
  });
  const [bloodResults, setBloodResults] = useState<BloodResult[]>([]);
  const [microResults, setMicroResults] = useState<MicroCulture[]>([]);
  const [notesResults, setNotesResults] = useState<NoteItem[]>([]);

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
        const { data, error } = await supabase.functions.invoke("extract-patient-document", {
          body: { fileBase64: base64, mimeType },
        });

        if (error) { toast.error("Failed to scan: " + error.message); return; }
        if (data?.error) { toast.error(data.error); return; }

        // Patient demographics
        const p = data?.patient || {};
        setPatient({
          name: p.name || "",
          surname: p.surname || "",
          medical_record_number: p.medical_record_number || null,
          date_of_birth: p.date_of_birth || null,
          ward: p.ward || null,
          bed: p.bed || null,
          diagnosis: p.diagnosis || null,
          date_of_admission: p.date_of_admission || null,
        });

        // Blood results
        setBloodResults((data?.blood_results || []).map((r: any) => ({
          test_name: r.test_name || "",
          value: typeof r.value === "number" ? r.value : null,
          collected_at: r.collected_at || format(new Date(), "yyyy-MM-dd"),
          selected: r.value !== null,
        })));

        // Microbiology
        setMicroResults((data?.microbiology_results || []).map((r: any) => ({
          specimen_type: r.specimen_type || "Other",
          specimen_date: r.specimen_date || format(new Date(), "yyyy-MM-dd"),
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
        })));

        // Notes
        setNotesResults((data?.notes || []).map((r: any) => ({
          content: r.content || "",
          date: r.date || null,
          selected: true,
        })));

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
    if (!patient.name.trim()) {
      toast.error("Patient name is required");
      return;
    }

    setSaving(true);
    try {
      // 1. Create patient
      const { data: newPatient, error: patientError } = await supabase.from("patients").insert({
        name: patient.name,
        surname: patient.surname || "",
        medical_record_number: patient.medical_record_number,
        date_of_birth: patient.date_of_birth,
        ward: patient.ward || "",
        bed: patient.bed || "",
        diagnosis: patient.diagnosis || "",
        date_of_admission: patient.date_of_admission,
        team_id: teamId,
        created_by: user?.id,
      }).select("id").single();

      if (patientError || !newPatient) {
        toast.error("Failed to create patient: " + (patientError?.message || "Unknown error"));
        setSaving(false);
        return;
      }

      const patientId = newPatient.id;
      const counts: string[] = [];

      // 2. Insert blood results
      const selectedBlood = bloodResults.filter((r) => r.selected && r.test_name);
      if (selectedBlood.length > 0) {
        const { error } = await supabase.from("blood_results").insert(
          selectedBlood.map((r) => ({
            patient_id: patientId,
            test_name: r.test_name,
            result_value: r.value,
            unit: null,
            collected_at: r.collected_at || format(new Date(), "yyyy-MM-dd"),
          }))
        );
        if (!error) counts.push(`${selectedBlood.length} blood result(s)`);
      }

      // 3. Insert microbiology
      const selectedMicro = microResults.filter((r) => r.selected);
      if (selectedMicro.length > 0) {
        for (const culture of selectedMicro) {
          const { data: cultureData } = await supabase.from("microbiology_cultures").insert({
            patient_id: patientId,
            specimen_type: culture.specimen_type,
            specimen_date: culture.specimen_date,
            status: culture.status,
            notes: culture.notes,
            created_by: user?.id,
          }).select("id").single();

          if (cultureData) {
            for (const org of culture.organisms) {
              const { data: orgData } = await supabase.from("microbiology_organisms").insert({
                culture_id: cultureData.id,
                name: org.name,
              }).select("id").single();

              if (orgData && org.sensitivities.length > 0) {
                await supabase.from("microbiology_sensitivities").insert(
                  org.sensitivities.map((s) => ({
                    organism_id: orgData.id,
                    antibiotic: s.antibiotic,
                    result: s.result,
                  }))
                );
              }
            }
          }
        }
        counts.push(`${selectedMicro.length} culture(s)`);
      }

      // 4. Insert notes
      const selectedNotes = notesResults.filter((r) => r.selected && r.content.trim());
      if (selectedNotes.length > 0) {
        await supabase.from("patient_notes").insert(
          selectedNotes.map((r) => ({
            patient_id: patientId,
            content: r.content,
            created_by: user?.id,
          }))
        );
        counts.push(`${selectedNotes.length} note(s)`);
      }

      const summary = counts.length > 0 ? ` with ${counts.join(", ")}` : "";
      toast.success(`Patient "${patient.name} ${patient.surname}" created${summary}`);
      setDialogOpen(false);
      onCreated();
      navigate(`/patient/${patientId}`);
    } catch (err: any) {
      toast.error("Failed to save: " + (err.message || "Unknown error"));
    }
    setSaving(false);
  };

  const bloodSelected = bloodResults.filter((r) => r.selected).length;
  const microSelected = microResults.filter((r) => r.selected).length;
  const notesSelected = notesResults.filter((r) => r.selected).length;

  return (
    <>
      <input ref={fileRef} type="file" accept="image/*,application/pdf" className="hidden" onChange={handleFileSelect} />
      <Button
        size="sm"
        className="bg-primary text-primary-foreground hover:bg-primary/90"
        disabled={scanning}
        onClick={() => fileRef.current?.click()}
      >
        {scanning ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <FileUp className="mr-1 h-4 w-4" />}
        {scanning ? "Processing..." : "Smart Upload"}
      </Button>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Review Extracted Patient Data</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground mb-4">
            Review and edit the extracted data before creating the patient record.
          </p>

          {/* Patient Demographics */}
          <div className="space-y-3 rounded-lg border border-border p-4">
            <div className="flex items-center gap-2 mb-2">
              <User className="h-4 w-4 text-primary" />
              <h3 className="text-sm font-semibold text-foreground">Patient Demographics</h3>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Name *</Label>
                <Input value={patient.name} onChange={(e) => setPatient((p) => ({ ...p, name: e.target.value }))} className="h-8 text-sm" />
              </div>
              <div>
                <Label className="text-xs">Surname</Label>
                <Input value={patient.surname} onChange={(e) => setPatient((p) => ({ ...p, surname: e.target.value }))} className="h-8 text-sm" />
              </div>
              <div>
                <Label className="text-xs">MRN / ID</Label>
                <Input value={patient.medical_record_number || ""} onChange={(e) => setPatient((p) => ({ ...p, medical_record_number: e.target.value || null }))} className="h-8 text-sm" />
              </div>
              <div>
                <Label className="text-xs">Date of Birth</Label>
                <Input type="date" value={patient.date_of_birth || ""} onChange={(e) => setPatient((p) => ({ ...p, date_of_birth: e.target.value || null }))} className="h-8 text-sm" />
              </div>
              <div>
                <Label className="text-xs">Ward</Label>
                <Input value={patient.ward || ""} onChange={(e) => setPatient((p) => ({ ...p, ward: e.target.value || null }))} className="h-8 text-sm" />
              </div>
              <div>
                <Label className="text-xs">Bed</Label>
                <Input value={patient.bed || ""} onChange={(e) => setPatient((p) => ({ ...p, bed: e.target.value || null }))} className="h-8 text-sm" />
              </div>
              <div>
                <Label className="text-xs">Diagnosis</Label>
                <Input value={patient.diagnosis || ""} onChange={(e) => setPatient((p) => ({ ...p, diagnosis: e.target.value || null }))} className="h-8 text-sm" />
              </div>
              <div>
                <Label className="text-xs">Date of Admission</Label>
                <Input type="date" value={patient.date_of_admission || ""} onChange={(e) => setPatient((p) => ({ ...p, date_of_admission: e.target.value || null }))} className="h-8 text-sm" />
              </div>
            </div>
          </div>

          {/* Blood Results */}
          {bloodResults.length > 0 && (
            <div className="space-y-2 rounded-lg border border-border p-4 mt-3">
              <div className="flex items-center gap-2 mb-1">
                <FlaskConical className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">Blood Investigations ({bloodResults.length})</h3>
                <Badge variant="secondary" className="text-xs ml-auto">{bloodSelected} selected</Badge>
              </div>
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {bloodResults.map((r, idx) => (
                  <div key={idx} className={`flex items-center gap-2 rounded border p-1.5 text-sm ${r.selected ? "border-primary/30 bg-primary/5" : "border-border opacity-50"}`}>
                    <Checkbox checked={r.selected} onCheckedChange={() => setBloodResults((p) => p.map((x, i) => i === idx ? { ...x, selected: !x.selected } : x))} className="h-3.5 w-3.5" />
                    <Input value={r.test_name} onChange={(e) => setBloodResults((p) => p.map((x, i) => i === idx ? { ...x, test_name: e.target.value } : x))} className="h-6 text-xs flex-1 min-w-0" />
                    <Input type="number" step="any" value={r.value ?? ""} onChange={(e) => setBloodResults((p) => p.map((x, i) => i === idx ? { ...x, value: e.target.value ? parseFloat(e.target.value) : null } : x))} className="h-6 text-xs w-16" />
                    <Input type="date" value={r.collected_at || ""} onChange={(e) => setBloodResults((p) => p.map((x, i) => i === idx ? { ...x, collected_at: e.target.value } : x))} className="h-6 text-xs w-28" />
                    <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0" onClick={() => setBloodResults((p) => p.filter((_, i) => i !== idx))}>
                      <Trash2 className="h-3 w-3 text-muted-foreground" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Microbiology */}
          {microResults.length > 0 && (
            <div className="space-y-2 rounded-lg border border-border p-4 mt-3">
              <div className="flex items-center gap-2 mb-1">
                <TestTubes className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">Microbiology ({microResults.length} culture(s))</h3>
              </div>
              {microResults.map((culture, idx) => (
                <div key={idx} className={`rounded border p-2 text-sm space-y-1 ${culture.selected ? "border-primary/30 bg-primary/5" : "border-border opacity-50"}`}>
                  <div className="flex items-center gap-2">
                    <Checkbox checked={culture.selected} onCheckedChange={() => setMicroResults((p) => p.map((x, i) => i === idx ? { ...x, selected: !x.selected } : x))} className="h-3.5 w-3.5" />
                    <span className="font-medium text-xs">{culture.specimen_type}</span>
                    <span className="text-muted-foreground text-xs">{culture.specimen_date}</span>
                    <Badge variant="outline" className="text-xs capitalize">{culture.status}</Badge>
                  </div>
                  {culture.organisms.map((org, oi) => (
                    <div key={oi} className="pl-6 text-xs">
                      <span className="font-medium">{org.name}</span>
                      {org.sensitivities.length > 0 && (
                        <span className="ml-2 text-muted-foreground">
                          ({org.sensitivities.map((s) => `${s.antibiotic}: ${s.result}`).join(", ")})
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}

          {/* Notes */}
          {notesResults.length > 0 && (
            <div className="space-y-2 rounded-lg border border-border p-4 mt-3">
              <div className="flex items-center gap-2 mb-1">
                <FileText className="h-4 w-4 text-primary" />
                <h3 className="text-sm font-semibold text-foreground">Clinical Notes ({notesResults.length})</h3>
              </div>
              {notesResults.map((note, idx) => (
                <div key={idx} className={`flex items-start gap-2 rounded border p-2 text-xs ${note.selected ? "border-primary/30 bg-primary/5" : "border-border opacity-50"}`}>
                  <Checkbox checked={note.selected} onCheckedChange={() => setNotesResults((p) => p.map((x, i) => i === idx ? { ...x, selected: !x.selected } : x))} className="h-3.5 w-3.5 mt-0.5" />
                  <p className="whitespace-pre-wrap flex-1 min-w-0">{note.content}</p>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-between items-center mt-4 pt-3 border-t border-border">
            <span className="text-sm text-muted-foreground">
              Patient + {bloodSelected + microSelected + notesSelected} item(s)
            </span>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleSave} disabled={saving || !patient.name.trim()}>
                {saving ? "Creating..." : "Create Patient & Import"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
