import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { FileText, Sparkles, Loader2 } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Patient = Tables<"patients">;

interface Props {
  patient: Patient;
  onSaved?: () => void;
  trigger?: React.ReactNode;
}

interface LetterFields {
  presenting_complaint: string;
  management_summary: string;
  discharge_medications: string;
  follow_up_plan: string;
  gp_recommendations: string;
}

export default function WriteDischargeLetterDialog({ patient, onSaved, trigger }: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [fetchingData, setFetchingData] = useState(false);

  const [fields, setFields] = useState<LetterFields>({
    presenting_complaint: "",
    management_summary: "",
    discharge_medications: "",
    follow_up_plan: "",
    gp_recommendations: "",
  });

  const [generatedContent, setGeneratedContent] = useState("");
  const [patientData, setPatientData] = useState<any>(null);

  const set = (key: keyof LetterFields, val: string) => setFields((p) => ({ ...p, [key]: val }));

  // Fetch all patient clinical data when dialog opens
  useEffect(() => {
    if (!open) return;
    const fetchAll = async () => {
      setFetchingData(true);
      const [bloods, micro, radiology, notes, admissions] = await Promise.all([
        supabase.from("blood_results").select("*").eq("patient_id", patient.id).order("collected_at", { ascending: false }).limit(50),
        supabase.from("microbiology_cultures").select("*, microbiology_organisms(*, microbiology_sensitivities(*))").eq("patient_id", patient.id).order("specimen_date", { ascending: false }),
        supabase.from("radiology_results").select("*").eq("patient_id", patient.id).order("date_performed", { ascending: false }),
        supabase.from("patient_notes").select("*").eq("patient_id", patient.id).order("created_at", { ascending: false }).limit(10),
        supabase.from("admissions").select("*").eq("patient_id", patient.id).order("created_at", { ascending: false }),
      ]);

      setPatientData({
        patient: {
          name: patient.name,
          surname: patient.surname,
          medical_record_number: patient.medical_record_number,
          date_of_birth: patient.date_of_birth,
          ward: patient.ward,
          bed: patient.bed,
          diagnosis: patient.diagnosis,
          date_of_admission: patient.date_of_admission,
          discharged_at: patient.discharged_at,
          discharge_type: patient.discharge_type,
        },
        blood_results: bloods.data || [],
        microbiology: micro.data || [],
        radiology: radiology.data || [],
        notes: notes.data || [],
        admissions: admissions.data || [],
      });
      setFetchingData(false);
    };
    fetchAll();
  }, [open, patient.id]);

  const handleGenerate = async () => {
    if (!patientData) return;
    setGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-discharge-letter", {
        body: { patientData, fields },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setGeneratedContent(data.content || "");
      toast.success("Letter draft generated");
    } catch (e: any) {
      toast.error(e.message || "Failed to generate letter");
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!generatedContent.trim()) {
      toast.error("Generate or write the letter content first");
      return;
    }
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase.from("discharge_letters").insert({
        patient_id: patient.id,
        title: `Discharge Letter - ${new Date().toLocaleDateString()}`,
        content: generatedContent,
        created_by: user?.id || null,
      });
      if (error) throw error;
      toast.success("Discharge letter saved");
      setOpen(false);
      setGeneratedContent("");
      setFields({ presenting_complaint: "", management_summary: "", discharge_medications: "", follow_up_plan: "", gp_recommendations: "" });
      onSaved?.();
    } catch (e: any) {
      toast.error("Failed to save: " + e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button size="sm" variant="outline">
            <FileText className="mr-1 h-3.5 w-3.5" /> Write Discharge Letter
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto" onPointerDownOutside={(e) => e.preventDefault()} onClick={(e) => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle>Write Discharge Letter — {patient.name} {patient.surname || ""}</DialogTitle>
        </DialogHeader>

        {fetchingData ? (
          <div className="flex items-center justify-center py-8 text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading patient data...
          </div>
        ) : (
          <div className="space-y-4">
            {/* Patient summary */}
            <div className="rounded-md border p-3 bg-muted/50 text-sm space-y-1">
              <p><strong>Patient:</strong> {patient.name} {patient.surname || ""} {patient.medical_record_number ? `(ID: ${patient.medical_record_number})` : ""}</p>
              {patient.diagnosis && <p><strong>Diagnosis:</strong> {patient.diagnosis}</p>}
              {patient.date_of_admission && <p><strong>Admitted:</strong> {new Date(patient.date_of_admission).toLocaleDateString()}</p>}
              {patient.discharged_at && <p><strong>Discharged:</strong> {new Date(patient.discharged_at).toLocaleDateString()}</p>}
              {patientData && (
                <p className="text-muted-foreground">
                  Data loaded: {patientData.blood_results.length} bloods, {patientData.microbiology.length} cultures, {patientData.radiology.length} radiology, {patientData.notes.length} notes
                </p>
              )}
            </div>

            {/* User input fields */}
            <div className="space-y-3">
              <div className="space-y-1">
                <Label>Presenting Complaint / HPC</Label>
                <Textarea value={fields.presenting_complaint} onChange={(e) => set("presenting_complaint", e.target.value)} placeholder="Brief history of presenting complaint..." rows={3} />
              </div>
              <div className="space-y-1">
                <Label>Management & Treatment Summary</Label>
                <Textarea value={fields.management_summary} onChange={(e) => set("management_summary", e.target.value)} placeholder="Key management steps during admission..." rows={3} />
              </div>
              <div className="space-y-1">
                <Label>Discharge Medications</Label>
                <Textarea value={fields.discharge_medications} onChange={(e) => set("discharge_medications", e.target.value)} placeholder="Medications on discharge..." rows={2} />
              </div>
              <div className="space-y-1">
                <Label>Follow-up Plan</Label>
                <Textarea value={fields.follow_up_plan} onChange={(e) => set("follow_up_plan", e.target.value)} placeholder="Follow-up appointments, investigations..." rows={2} />
              </div>
              <div className="space-y-1">
                <Label>GP / Consultant Recommendations</Label>
                <Textarea value={fields.gp_recommendations} onChange={(e) => set("gp_recommendations", e.target.value)} placeholder="Recommendations for GP or outpatient team..." rows={2} />
              </div>
            </div>

            {/* Generate button */}
            <Button onClick={handleGenerate} disabled={generating} className="w-full" variant="secondary">
              {generating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Sparkles className="mr-2 h-4 w-4" />}
              {generating ? "Generating draft..." : "Generate Discharge Letter with AI"}
            </Button>

            {/* Generated content */}
            {generatedContent && (
              <div className="space-y-1">
                <Label>Generated Letter (editable)</Label>
                <Textarea
                  value={generatedContent}
                  onChange={(e) => setGeneratedContent(e.target.value)}
                  rows={20}
                  className="font-mono text-xs"
                />
              </div>
            )}

            {/* Save */}
            {generatedContent && (
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={handleSave} disabled={loading}>
                  {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Save Letter
                </Button>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
