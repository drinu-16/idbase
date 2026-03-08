import { useEffect, useState, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useTeams } from "@/hooks/useTeams";
import { useUserRole } from "@/hooks/useUserRole";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ArrowLeft, Plus, Trash2, Edit2, X, Stethoscope, Printer, LayoutGrid, List, Camera, Loader2 } from "lucide-react";
import AppHeader from "@/components/AppHeader";
import { toast } from "sonner";
import { format } from "date-fns";
import { TagBadge, getTagColor } from "@/components/dashboard/TagInput";

// ─── Helper: current time as HH:mm ───────────────────────────────────────────
function currentTime() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

// ─── Types ────────────────────────────────────────────────────────────────────
interface AntibioticRow { antibiotic: string; start: string; end: string }
interface MicroRow { date: string; specimen: string; organisms: string }
interface InvRow { name: string; value: string }

interface ConsultForm {
  patient_name: string;
  patient_surname: string;
  patient_id_number: string;
  diagnosis: string;
  caring_team: string;
  firm: string;
  tags: string[];
  consult_date: string;
  consult_time: string;
  ward: string;
  age: string;
  sex: string;
  pmh: string;
  hpc: string;
  antibiotic_timeline: AntibioticRow[];
  microbiology: MicroRow[];
  investigations: InvRow[];
  parameters: string;
  examination: string;
  impression: string;
  plan: string;
  reviewer_name: string;
  reviewer_reg: string;
  reviewer_title: string;
  status: string;
}

function getEmptyForm(): ConsultForm {
  const userName = localStorage.getItem("default-sender-name") || "";
  const userReg = localStorage.getItem("user-registration-number") || "";
  const userGrade = localStorage.getItem("user-grade") || "";
  return {
    patient_name: "",
    patient_surname: "",
    patient_id_number: "",
    diagnosis: "",
    caring_team: "Team of Dr Piscopo",
    firm: "",
    tags: [],
    consult_date: new Date().toISOString().split("T")[0],
    consult_time: currentTime(),
    ward: "",
    age: "",
    sex: "",
    pmh: "",
    hpc: "",
    antibiotic_timeline: [{ antibiotic: "", start: "", end: "" }],
    microbiology: [{ date: "", specimen: "", organisms: "" }],
    investigations: [{ name: "", value: "" }],
    parameters: "",
    examination: "",
    impression: "",
    plan: "",
    reviewer_name: userName,
    reviewer_reg: userReg,
    reviewer_title: userGrade,
    status: "pending",
  };
}

// Example from the PDF
function getExampleForm(): ConsultForm {
  const userName = localStorage.getItem("default-sender-name") || "Adrian Fenech";
  const userReg = localStorage.getItem("user-registration-number") || "4895";
  const userGrade = localStorage.getItem("user-grade") || "HST Infectious Diseases";
  return {
    patient_name: "John",
    patient_surname: "Doe",
    patient_id_number: "123456M",
    diagnosis: "Left Knee Periprosthetic Joint Infection",
    caring_team: "Team of Dr Piscopo",
    firm: "Orthopaedics",
    tags: ["orthopaedics", "pji", "post-operative"],
    consult_date: "2026-02-12",
    consult_time: "12:00",
    ward: "M4",
    age: "67",
    sex: "Male",
    pmh: "HTN. DM. IHD",
    hpc: `01/01/2026 - Fall with left knee fracture
04/01/2026 - Left TKR
07/01/2026 - Noted oozing from wound + started Augmentin
10/01/2026 - Washout
15/01/2026 - Augmentin stopped
20/01/2026 - Fever 39°C + started Tazocin
25/01/2026 - Fever 38°C + contacted`,
    antibiotic_timeline: [
      { antibiotic: "Augmentin", start: "07/01/2026", end: "15/01/2026" },
      { antibiotic: "Tazocin", start: "20/01/2026", end: "Ongoing" },
    ],
    microbiology: [
      {
        date: "10/01/2026",
        specimen: "Wound MC&S x3",
        organisms: "E. coli (R) Amoxicillin, (S) Tazocin\nA. baumanii (I) Ciprofloxacin, (S) Levofloxacin\nE. faecalis (S) Penicillin",
      },
    ],
    investigations: [
      { name: "CRP", value: "200 >> 145" },
      { name: "WBC", value: "10 >> 15" },
      { name: "eGFR", value: "67" },
      { name: "LFTs", value: "WNL" },
    ],
    parameters: "Afebrile since 26/01/2026\nHaemodynamically stable\nHGT 11.0 mmol/l",
    examination: `Chest: Clear
CVS: S1+S2+0
Abdo: SNT
Right LL: NAD
Left LL: Oozing from wound (existing TKR), serous fluid. No erythema, minimal pain over site. Wound noted to be gaping. No pus seen. Site swollen.`,
    impression: "Left Knee Periprosthetic Joint Infection (PJI)",
    plan: `1. Continue Tazocin
2. Ortho team to kindly consider surgical explantation with aim to revise
3. Once surgery decided, to omit antibiotics 2-3 days prior to surgery
4. Ortho team to kindly write up case for PJI meeting
5. Call us as necessary`,
    reviewer_name: userName,
    reviewer_reg: userReg,
    reviewer_title: userGrade,
    status: "pending",
  };
}

// ─── Tag Input (inline) ───────────────────────────────────────────────────────
function InlineTagInput({ tags, onChange }: { tags: string[]; onChange: (t: string[]) => void }) {
  const [input, setInput] = useState("");
  const addTag = (tag: string) => {
    const t = tag.trim().toLowerCase();
    if (t && !tags.includes(t)) onChange([...tags, t]);
    setInput("");
  };
  return (
    <div>
      <div className="flex flex-wrap gap-1.5 mb-1.5">
        {tags.map((tag) => (
          <TagBadge key={tag} tag={tag} onRemove={() => onChange(tags.filter((t) => t !== tag))} />
        ))}
      </div>
      <Input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === ",") && input.trim()) {
            e.preventDefault();
            addTag(input);
          }
          if (e.key === "Backspace" && !input && tags.length > 0)
            onChange(tags.slice(0, -1));
        }}
        placeholder="Type tag and press Enter…"
        className="h-8 text-sm"
      />
    </div>
  );
}

// ─── Section (module-level to avoid remount on every keystroke) ───────────────
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <h3 className="font-semibold text-sm uppercase tracking-wide text-muted-foreground border-b pb-1">{title}</h3>
      {children}
    </div>
  );
}

// ─── ConsultForm Component ────────────────────────────────────────────────────
function ConsultFormPanel({
  initial,
  onSave,
  onCancel,
  saving,
}: {
  initial: ConsultForm;
  onSave: (f: ConsultForm) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [f, setF] = useState<ConsultForm>(initial);
  const set = (k: keyof ConsultForm, v: any) => setF((prev) => ({ ...prev, [k]: v }));
  const microFileRef = useRef<HTMLInputElement>(null);
  const invFileRef = useRef<HTMLInputElement>(null);
  const [scanningMicro, setScanningMicro] = useState(false);
  const [scanningInv, setScanningInv] = useState(false);

  const handleScanFile = async (
    file: File,
    setScanning: (v: boolean) => void,
    onResults: (data: any) => void,
  ) => {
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
        if (error) { toast.error("Scan failed: " + error.message); return; }
        if (data?.error) { toast.error(data.error); return; }
        onResults(data);
      } catch (err: any) {
        toast.error("Failed to process");
        console.error(err);
      } finally {
        setScanning(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleMicroScan = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (microFileRef.current) microFileRef.current.value = "";
    handleScanFile(file, setScanningMicro, (data) => {
      const micros: MicroRow[] = (data?.microbiology_results || []).map((r: any) => ({
        date: r.specimen_date || format(new Date(), "yyyy-MM-dd"),
        specimen: r.specimen_type || "",
        organisms: [
          r.notes || "",
          ...(r.organisms || []).map((o: any) => {
            const sens = (o.sensitivities || []).map((s: any) => `(${s.result}) ${s.antibiotic}`).join(", ");
            return `${o.name}${sens ? `: ${sens}` : ""}`;
          }),
        ].filter(Boolean).join("\n"),
      }));
      if (micros.length === 0) { toast.info("No microbiology data found."); return; }
      setF((prev) => ({
        ...prev,
        microbiology: [...prev.microbiology.filter(r => r.date || r.specimen || r.organisms), ...micros],
      }));
      toast.success(`Imported ${micros.length} culture(s)`);
    });
  };

  const handleInvScan = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (invFileRef.current) invFileRef.current.value = "";
    handleScanFile(file, setScanningInv, (data) => {
      const bloods: InvRow[] = (data?.blood_results || []).map((r: any) => ({
        name: r.test_name || "",
        value: r.value != null ? String(r.value) : "",
      }));
      const rads: InvRow[] = (data?.radiology_results || []).map((r: any) => ({
        name: r.investigation_type || r.modality || "",
        value: r.result || r.findings || "",
      }));
      const all = [...bloods, ...rads];
      if (all.length === 0) { toast.info("No investigation data found."); return; }
      setF((prev) => ({
        ...prev,
        investigations: [...prev.investigations.filter(r => r.name || r.value), ...all],
      }));
      toast.success(`Imported ${all.length} investigation(s)`);
    });
  };

  // Antibiotic helpers
  const setAbx = (i: number, k: keyof AntibioticRow, v: string) =>
    setF((prev) => {
      const rows = [...prev.antibiotic_timeline];
      rows[i] = { ...rows[i], [k]: v };
      return { ...prev, antibiotic_timeline: rows };
    });
  const addAbx = () => setF((prev) => ({ ...prev, antibiotic_timeline: [...prev.antibiotic_timeline, { antibiotic: "", start: "", end: "" }] }));
  const removeAbx = (i: number) => setF((prev) => ({ ...prev, antibiotic_timeline: prev.antibiotic_timeline.filter((_, idx) => idx !== i) }));

  // Microbiology helpers
  const setMicro = (i: number, k: keyof MicroRow, v: string) =>
    setF((prev) => {
      const rows = [...prev.microbiology];
      rows[i] = { ...rows[i], [k]: v };
      return { ...prev, microbiology: rows };
    });
  const addMicro = () => setF((prev) => ({ ...prev, microbiology: [...prev.microbiology, { date: "", specimen: "", organisms: "" }] }));
  const removeMicro = (i: number) => setF((prev) => ({ ...prev, microbiology: prev.microbiology.filter((_, idx) => idx !== i) }));

  // Investigation helpers
  const setInv = (i: number, k: keyof InvRow, v: string) =>
    setF((prev) => {
      const rows = [...prev.investigations];
      rows[i] = { ...rows[i], [k]: v };
      return { ...prev, investigations: rows };
    });
  const addInv = () => setF((prev) => ({ ...prev, investigations: [...prev.investigations, { name: "", value: "" }] }));
  const removeInv = (i: number) => setF((prev) => ({ ...prev, investigations: prev.investigations.filter((_, idx) => idx !== i) }));

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Header */}
      <Section title="Consult Details">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label>Date</Label>
            <Input type="date" value={f.consult_date} onChange={(e) => set("consult_date", e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Time</Label>
            <Input type="time" value={f.consult_time} onChange={(e) => set("consult_time", e.target.value)} />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label>ID Team *</Label>
            <Input value={f.caring_team} onChange={(e) => set("caring_team", e.target.value)} placeholder="e.g. Team of Dr Piscopo" />
          </div>
          <div className="space-y-1">
            <Label>Firm</Label>
            <Input value={f.firm} onChange={(e) => set("firm", e.target.value)} placeholder="e.g. Orthopaedics" />
          </div>
          <div className="space-y-1">
            <Label>Ward</Label>
            <Input value={f.ward} onChange={(e) => set("ward", e.target.value)} placeholder="e.g. M4" />
          </div>
        </div>
        <div className="space-y-1">
          <Label>Tags</Label>
          <InlineTagInput tags={f.tags} onChange={(t) => set("tags", t)} />
        </div>
      </Section>

      {/* Patient */}
      <Section title="Patient">
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label>First Name *</Label>
            <Input value={f.patient_name} onChange={(e) => set("patient_name", e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Surname</Label>
            <Input value={f.patient_surname} onChange={(e) => set("patient_surname", e.target.value)} />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label>ID Number</Label>
            <Input value={f.patient_id_number} onChange={(e) => set("patient_id_number", e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Age</Label>
            <Input type="number" value={f.age} onChange={(e) => set("age", e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Sex</Label>
            <Select value={f.sex} onValueChange={(v) => set("sex", v)}>
              <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Male">Male</SelectItem>
                <SelectItem value="Female">Female</SelectItem>
                <SelectItem value="Other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="space-y-1">
          <Label>Diagnosis</Label>
          <Input value={f.diagnosis} onChange={(e) => set("diagnosis", e.target.value)} placeholder="Primary diagnosis" />
        </div>
      </Section>

      {/* History */}
      <Section title="History">
        <div className="space-y-1">
          <Label>Past Medical History (PMH)</Label>
          <Textarea value={f.pmh} onChange={(e) => set("pmh", e.target.value)} rows={3} placeholder="HTN. DM. IHD…" />
        </div>
        <div className="space-y-1">
          <Label>History of Presenting Complaint (HPC)</Label>
          <Textarea value={f.hpc} onChange={(e) => set("hpc", e.target.value)} rows={6} placeholder="Chronological history…" />
        </div>
      </Section>

      {/* Antibiotic Timeline */}
      <Section title="Antibiotic Timeline">
        <div className="space-y-2">
          {f.antibiotic_timeline.map((row, i) => (
            <div key={i} className="flex gap-2 items-center">
              <Input
                className="flex-1"
                placeholder="Antibiotic"
                value={row.antibiotic}
                onChange={(e) => setAbx(i, "antibiotic", e.target.value)}
              />
              <Input
                className="w-32"
                placeholder="Start"
                value={row.start}
                onChange={(e) => setAbx(i, "start", e.target.value)}
              />
              <Input
                className="w-32"
                placeholder="End / Ongoing"
                value={row.end}
                onChange={(e) => setAbx(i, "end", e.target.value)}
              />
              <Button type="button" size="icon" variant="ghost" onClick={() => removeAbx(i)}>
                <Trash2 className="h-3.5 w-3.5 text-destructive" />
              </Button>
            </div>
          ))}
          <Button type="button" size="sm" variant="outline" onClick={addAbx}>
            <Plus className="h-3.5 w-3.5 mr-1" /> Add Antibiotic
          </Button>
        </div>
      </Section>

      {/* Microbiology */}
      <Section title="Microbiology">
        <div className="space-y-3">
          {f.microbiology.map((row, i) => (
            <div key={i} className="border rounded-md p-3 space-y-2 relative">
              <Button
                type="button" size="icon" variant="ghost"
                className="absolute top-2 right-2 h-6 w-6"
                onClick={() => removeMicro(i)}
              >
                <Trash2 className="h-3.5 w-3.5 text-destructive" />
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs">Date</Label>
                  <Input placeholder="dd/mm/yyyy" value={row.date} onChange={(e) => setMicro(i, "date", e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Specimen</Label>
                  <Input placeholder="e.g. Wound MC&S" value={row.specimen} onChange={(e) => setMicro(i, "specimen", e.target.value)} />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Organisms &amp; Sensitivities</Label>
                <Textarea
                  rows={3}
                  placeholder="E. coli (R) Amoxicillin, (S) Tazocin&#10;E. faecalis (S) Penicillin"
                  value={row.organisms}
                  onChange={(e) => setMicro(i, "organisms", e.target.value)}
                />
              </div>
            </div>
          ))}
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={addMicro}>
              <Plus className="h-3.5 w-3.5 mr-1" /> Add Culture
            </Button>
            <input ref={microFileRef} type="file" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" className="hidden" onChange={handleMicroScan} />
            <Button type="button" size="sm" variant="outline" disabled={scanningMicro} onClick={() => microFileRef.current?.click()}>
              {scanningMicro ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Camera className="mr-1 h-3.5 w-3.5" />}
              {scanningMicro ? "Scanning…" : "Scan Results"}
            </Button>
          </div>
        </div>
      </Section>

      {/* Investigations */}
      <Section title="Investigations">
        <div className="space-y-2">
          {f.investigations.map((row, i) => (
            <div key={i} className="flex gap-2 items-center">
              <Input
                className="w-32"
                placeholder="Test"
                value={row.name}
                onChange={(e) => setInv(i, "name", e.target.value)}
              />
              <Input
                className="flex-1"
                placeholder="Value / Trend"
                value={row.value}
                onChange={(e) => setInv(i, "value", e.target.value)}
              />
              <Button type="button" size="icon" variant="ghost" onClick={() => removeInv(i)}>
                <Trash2 className="h-3.5 w-3.5 text-destructive" />
              </Button>
            </div>
          ))}
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={addInv}>
              <Plus className="h-3.5 w-3.5 mr-1" /> Add Investigation
            </Button>
            <input ref={invFileRef} type="file" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx" className="hidden" onChange={handleInvScan} />
            <Button type="button" size="sm" variant="outline" disabled={scanningInv} onClick={() => invFileRef.current?.click()}>
              {scanningInv ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Camera className="mr-1 h-3.5 w-3.5" />}
              {scanningInv ? "Scanning…" : "Scan Results"}
            </Button>
          </div>
        </div>
      </Section>

      {/* Clinical */}
      <Section title="Clinical Assessment">
        <div className="space-y-1">
          <Label>Parameters</Label>
          <Textarea value={f.parameters} onChange={(e) => set("parameters", e.target.value)} rows={3} placeholder="Afebrile since…&#10;Haemodynamically stable…" />
        </div>
        <div className="space-y-1">
          <Label>Examination (O/E)</Label>
          <Textarea value={f.examination} onChange={(e) => set("examination", e.target.value)} rows={5} placeholder="Chest: Clear&#10;CVS:…" />
        </div>
      </Section>

      {/* Impression & Plan */}
      <Section title="Impression &amp; Plan">
        <div className="space-y-1">
          <Label>Impression</Label>
          <Input value={f.impression} onChange={(e) => set("impression", e.target.value)} placeholder="e.g. Left Knee PJI" />
        </div>
        <div className="space-y-1">
          <Label>Plan</Label>
          <Textarea value={f.plan} onChange={(e) => set("plan", e.target.value)} rows={5} placeholder="1. Continue…&#10;2. …" />
        </div>
      </Section>

      {/* Reviewer */}
      <Section title="Reviewer">
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1">
            <Label>Full Name</Label>
            <Input value={f.reviewer_name} onChange={(e) => set("reviewer_name", e.target.value)} placeholder="e.g. Adrian Fenech" />
          </div>
          <div className="space-y-1">
            <Label>Registration No.</Label>
            <Input value={f.reviewer_reg} onChange={(e) => set("reviewer_reg", e.target.value)} placeholder="e.g. 4895" />
          </div>
          <div className="space-y-1">
            <Label>Title / Grade</Label>
            <Input value={f.reviewer_title} onChange={(e) => set("reviewer_title", e.target.value)} placeholder="e.g. HST Infectious Diseases" />
          </div>
        </div>
      </Section>

      {/* Status */}
      <Section title="Status">
        <Select value={f.status} onValueChange={(v) => set("status", v)}>
          <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="follow-up">Follow-up Required</SelectItem>
          </SelectContent>
        </Select>
      </Section>

      <div className="flex gap-3 pt-2">
        <Button onClick={() => onSave(f)} disabled={saving} className="flex-1">
          {saving ? "Saving…" : "Save Consult"}
        </Button>
        <Button variant="outline" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}

// ─── Consult Card ─────────────────────────────────────────────────────────────
function ConsultCard({
  consult,
  onEdit,
  onDelete,
  onPrint,
  canWrite,
}: {
  consult: any;
  onEdit: () => void;
  onDelete: () => void;
  onPrint: () => void;
  canWrite: boolean;
}) {
  const statusColor: Record<string, string> = {
    pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300",
    completed: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
    "follow-up": "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  };

  return (
    <Card
      className="hover:shadow-md transition-shadow cursor-pointer group"
      onClick={onPrint}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <CardTitle className="text-base font-semibold leading-tight group-hover:text-primary transition-colors">
              {consult.patient_name || "Unknown"} {consult.patient_surname || ""}
            </CardTitle>
            {consult.patient_id_number && (
              <p className="text-xs text-muted-foreground mt-0.5">ID: {consult.patient_id_number}</p>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <Badge variant="outline" className={statusColor[consult.status] || ""}>{consult.status}</Badge>
            <Button
              size="icon" variant="ghost" className="h-7 w-7"
              title="Print consult"
              onClick={(e) => { e.stopPropagation(); onPrint(); }}
            >
              <Printer className="h-3.5 w-3.5" />
            </Button>
            {canWrite && (
              <>
                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={(e) => { e.stopPropagation(); onEdit(); }}>
                  <Edit2 className="h-3.5 w-3.5" />
                </Button>
                <Button size="icon" variant="ghost" className="h-7 w-7" onClick={(e) => { e.stopPropagation(); onDelete(); }}>
                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                </Button>
              </>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 pt-0">
        {/* Key info row */}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {consult.diagnosis && (
            <span><span className="text-muted-foreground">Dx:</span> {consult.diagnosis}</span>
          )}
          {consult.firm && (
            <span><span className="text-muted-foreground">Firm:</span> {consult.firm}</span>
          )}
          {consult.ward && (
            <span><span className="text-muted-foreground">Ward:</span> {consult.ward}</span>
          )}
          {(consult.age || consult.sex) && (
            <span className="text-muted-foreground">
              {consult.age ? `${consult.age}y` : ""}{consult.age && consult.sex ? " " : ""}{consult.sex || ""}
            </span>
          )}
          {consult.consult_date && (
            <span className="text-muted-foreground">{consult.consult_date}{consult.consult_time ? ` ${consult.consult_time}` : ""}</span>
          )}
        </div>

        {/* Tags */}
        {(consult.tags || []).length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {(consult.tags || []).map((tag: string) => (
              <TagBadge key={tag} tag={tag} />
            ))}
          </div>
        )}

        {/* Impression */}
        {consult.impression && (
          <p className="text-sm italic text-muted-foreground border-l-2 border-primary/30 pl-2">
            {consult.impression}
          </p>
        )}

        {/* Reviewer */}
        {consult.reviewer_name && (
          <p className="text-xs text-muted-foreground">
            Reviewed by {consult.reviewer_name}
            {consult.reviewer_reg ? ` (Reg: ${consult.reviewer_reg})` : ""}
            {consult.reviewer_title ? ` — ${consult.reviewer_title}` : ""}
          </p>
        )}

        {/* Print hint */}
        <p className="text-xs text-muted-foreground/60 group-hover:text-muted-foreground transition-colors">
          Click to view &amp; print
        </p>
      </CardContent>
    </Card>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function ConsultsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { selectedTeam, selectedTeamId } = useTeams();
  const { permissions } = useUserRole();
  const canWriteConsults = permissions.canWriteConsults;

  const [consults, setConsults] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editTarget, setEditTarget] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);
  const [filterStatus, setFilterStatus] = useState("all");
  const [viewMode, setViewMode] = useState<"cards" | "list">("cards");

  // Auto-open new consult form when navigated with ?new=1
  useEffect(() => {
    if (searchParams.get("new") === "1" && selectedTeamId) {
      setEditTarget(null);
      setShowForm(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, selectedTeamId]);

  const fetchConsults = async () => {
    if (!selectedTeamId) return;
    setLoading(true);
    const { data } = await supabase
      .from("consults")
      .select("*")
      .eq("team_id", selectedTeamId)
      .order("created_at", { ascending: false });
    setConsults(data || []);
    setLoading(false);
  };

  useEffect(() => {
    if (selectedTeamId) fetchConsults();
  }, [selectedTeamId]);

  const formToDb = (f: ConsultForm) => ({
    patient_name: f.patient_name || null,
    patient_surname: f.patient_surname || null,
    patient_id_number: f.patient_id_number || null,
    diagnosis: f.diagnosis || null,
    caring_team: f.caring_team || null,
    firm: f.firm || null,
    specialty: null,
    tags: f.tags,
    consult_date: f.consult_date || null,
    consult_time: f.consult_time || null,
    ward: f.ward || null,
    age: f.age ? parseInt(f.age) : null,
    sex: f.sex || null,
    pmh: f.pmh || null,
    hpc: f.hpc || null,
    antibiotic_timeline: f.antibiotic_timeline as unknown as any,
    microbiology: f.microbiology as unknown as any,
    investigations: f.investigations as unknown as any,
    parameters: f.parameters || null,
    examination: f.examination || null,
    impression: f.impression || null,
    plan: f.plan || null,
    reviewer_name: f.reviewer_name || null,
    reviewer_reg: f.reviewer_reg || null,
    reviewer_title: f.reviewer_title || null,
    status: f.status,
    reason: f.impression || f.diagnosis || "Consult",
    team_id: selectedTeamId,
    requested_by: user?.id,
  });

  const dbToForm = (c: any): ConsultForm => ({
    patient_name: c.patient_name || "",
    patient_surname: c.patient_surname || "",
    patient_id_number: c.patient_id_number || "",
    diagnosis: c.diagnosis || "",
    caring_team: c.caring_team || "",
    firm: c.firm || "",
    tags: c.tags || [],
    consult_date: c.consult_date || new Date().toISOString().split("T")[0],
    consult_time: c.consult_time || "",
    ward: c.ward || "",
    age: c.age != null ? String(c.age) : "",
    sex: c.sex || "",
    pmh: c.pmh || "",
    hpc: c.hpc || "",
    antibiotic_timeline: c.antibiotic_timeline?.length ? c.antibiotic_timeline : [{ antibiotic: "", start: "", end: "" }],
    microbiology: c.microbiology?.length ? c.microbiology : [{ date: "", specimen: "", organisms: "" }],
    investigations: c.investigations?.length ? c.investigations : [{ name: "", value: "" }],
    parameters: c.parameters || "",
    examination: c.examination || "",
    impression: c.impression || "",
    plan: c.plan || "",
    reviewer_name: c.reviewer_name || "",
    reviewer_reg: c.reviewer_reg || "",
    reviewer_title: c.reviewer_title || "",
    status: c.status || "pending",
  });

  const handleSave = async (f: ConsultForm) => {
    if (!f.patient_name.trim()) { toast.error("Patient first name is required"); return; }
    setSaving(true);
    const payload = formToDb(f);
    let error;
    if (editTarget) {
      ({ error } = await supabase.from("consults").update(payload).eq("id", editTarget.id));
    } else {
      ({ error } = await supabase.from("consults").insert(payload));
    }
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success(editTarget ? "Consult updated" : "Consult saved");
    setShowForm(false);
    setEditTarget(null);
    fetchConsults();
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this consult?")) return;
    const { error } = await supabase.from("consults").delete().eq("id", id);
    if (error) toast.error(error.message);
    else { toast.success("Consult deleted"); fetchConsults(); }
  };

  const openEdit = (c: any) => { setEditTarget(c); setShowForm(true); };
  const openNew = () => { setEditTarget(null); setShowForm(true); };
  const loadExample = () => { setEditTarget(null); setShowForm(true); };

  const filtered = consults.filter((c) => {
    if (filterStatus !== "all" && c.status !== filterStatus) return false;
    return true;
  });

  return (
    <div className="min-h-screen bg-background">
      <AppHeader
        left={
          <>
            <Button variant="ghost" size="icon" onClick={() => navigate("/")} className="-ml-2">
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <Stethoscope className="h-5 w-5 text-primary" />
            <h1 className="text-xl font-bold tracking-tight">Consults</h1>
          </>
        }
        right={
          permissions.canWrite && selectedTeamId ? (
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => { setEditTarget(null); setShowForm(true); }}>
                <Plus className="h-4 w-4 mr-1" /> New Consult
              </Button>
            </div>
          ) : undefined
        }
      />

      <main className="mx-auto max-w-5xl p-4 space-y-4">
        {/* Filters */}
        {consults.length > 0 && (
          <div className="flex flex-wrap gap-2 items-center">
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-40 h-8 text-sm"><SelectValue placeholder="All statuses" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="follow-up">Follow-up</SelectItem>
              </SelectContent>
            </Select>
            {filterStatus !== "all" && (
              <Button size="sm" variant="ghost" onClick={() => setFilterStatus("all")}>
                <X className="h-3.5 w-3.5 mr-1" /> Clear
              </Button>
            )}
            <div className="ml-auto flex gap-1">
              <Button
                size="icon"
                variant={viewMode === "cards" ? "default" : "ghost"}
                className="h-8 w-8"
                onClick={() => setViewMode("cards")}
                title="Card view"
              >
                <LayoutGrid className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant={viewMode === "list" ? "default" : "ghost"}
                className="h-8 w-8"
                onClick={() => setViewMode("list")}
                title="List view"
              >
                <List className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {loading ? (
          <p className="text-muted-foreground text-center py-12">Loading consults…</p>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 space-y-4">
            <Stethoscope className="h-12 w-12 mx-auto text-muted-foreground/40" />
            <p className="text-muted-foreground">No consults yet.</p>
            {permissions.canWrite && selectedTeamId && (
              <div className="flex flex-col sm:flex-row gap-2 justify-center">
                <Button onClick={openNew}>
                  <Plus className="h-4 w-4 mr-1" /> New Consult
                </Button>
                <Button variant="outline" onClick={() => {
                  setEditTarget({ ...getExampleForm(), id: undefined });
                  setShowForm(true);
                }}>
                  Load Example
                </Button>
              </div>
            )}
          </div>
        ) : viewMode === "cards" ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-2">
            {filtered.map((c) => (
              <ConsultCard
                key={c.id}
                consult={c}
                canWrite={permissions.canWrite}
                onEdit={() => openEdit(c)}
                onDelete={() => handleDelete(c.id)}
                onPrint={() => navigate(`/consults/${c.id}/profile`)}
              />
            ))}
          </div>
        ) : (
          <div className="border rounded-md overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left p-2 font-medium">Patient</th>
                  <th className="text-left p-2 font-medium hidden sm:table-cell">Diagnosis</th>
                  <th className="text-left p-2 font-medium hidden md:table-cell">Ward</th>
                  <th className="text-left p-2 font-medium hidden md:table-cell">Date</th>
                  <th className="text-left p-2 font-medium">Status</th>
                  <th className="text-right p-2 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => {
                  const statusColor: Record<string, string> = {
                    pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300",
                    completed: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
                    "follow-up": "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
                  };
                  return (
                    <tr
                      key={c.id}
                      className="border-b last:border-0 hover:bg-muted/30 cursor-pointer transition-colors"
                      onClick={() => navigate(`/consults/${c.id}/profile`)}
                    >
                      <td className="p-2">
                        <span className="font-medium">{c.patient_name || "Unknown"} {c.patient_surname || ""}</span>
                        {c.patient_id_number && <span className="text-muted-foreground text-xs ml-1.5">({c.patient_id_number})</span>}
                      </td>
                      <td className="p-2 text-muted-foreground hidden sm:table-cell truncate max-w-[200px]">{c.diagnosis || "—"}</td>
                      <td className="p-2 text-muted-foreground hidden md:table-cell">{c.ward || "—"}</td>
                      <td className="p-2 text-muted-foreground hidden md:table-cell">{c.consult_date || "—"}</td>
                      <td className="p-2">
                        <Badge variant="outline" className={statusColor[c.status] || ""}>{c.status}</Badge>
                      </td>
                      <td className="p-2 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button size="icon" variant="ghost" className="h-7 w-7" title="Print" onClick={(e) => { e.stopPropagation(); navigate(`/consults/${c.id}/print`); }}>
                            <Printer className="h-3.5 w-3.5" />
                          </Button>
                          {permissions.canWrite && (
                            <>
                              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={(e) => { e.stopPropagation(); openEdit(c); }}>
                                <Edit2 className="h-3.5 w-3.5" />
                              </Button>
                              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={(e) => { e.stopPropagation(); handleDelete(c.id); }}>
                                <Trash2 className="h-3.5 w-3.5 text-destructive" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {/* Form Dialog */}
      <Dialog open={showForm} onOpenChange={(o) => { if (!o) { setShowForm(false); setEditTarget(null); } }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-lg font-semibold">
              {editTarget?.id ? "Edit Consult" : "New ID Consult"}
            </DialogTitle>
          </DialogHeader>
          <ConsultFormPanel
            initial={editTarget?.id ? dbToForm(editTarget) : editTarget ? { ...getExampleForm() } : getEmptyForm()}
            onSave={handleSave}
            onCancel={() => { setShowForm(false); setEditTarget(null); }}
            saving={saving}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
