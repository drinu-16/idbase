import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, FlaskConical, Pencil } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "sonner";

interface Culture {
  id: string;
  patient_id: string;
  specimen_type: string;
  specimen_date: string;
  organism: string;
  status: string;
  notes: string;
  created_by: string | null;
  created_at: string;
}

interface Sensitivity {
  id: string;
  culture_id: string;
  antibiotic: string;
  result: string;
  created_at: string;
}

const SPECIMEN_TYPES = [
  "Blood", "Urine", "Sputum", "Wound swab", "CSF", "Stool",
  "Tissue", "Pleural fluid", "Ascitic fluid", "BAL", "Throat swab", "Other",
];

const COMMON_ANTIBIOTICS = [
  "Amikacin", "Amoxicillin", "Ampicillin", "Azithromycin", "Aztreonam",
  "Cefazolin", "Cefepime", "Cefotaxime", "Ceftazidime", "Ceftriaxone", "Cefuroxime",
  "Chloramphenicol", "Ciprofloxacin", "Clarithromycin", "Clindamycin", "Co-amoxiclav",
  "Co-trimoxazole", "Colistin", "Daptomycin", "Doxycycline", "Ertapenem",
  "Erythromycin", "Flucloxacillin", "Fosfomycin", "Fusidic acid",
  "Gentamicin", "Imipenem", "Levofloxacin", "Linezolid", "Meropenem",
  "Metronidazole", "Moxifloxacin", "Nitrofurantoin", "Oxacillin",
  "Penicillin", "Piperacillin-tazobactam", "Rifampicin", "Teicoplanin",
  "Tetracycline", "Tigecycline", "Tobramycin", "Trimethoprim", "Vancomycin",
];

const SENSITIVITY_RESULTS = [
  { value: "S", label: "Sensitive", color: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200" },
  { value: "I", label: "Intermediate", color: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200" },
  { value: "R", label: "Resistant", color: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200" },
];

function getSensitivityBadge(result: string) {
  const match = SENSITIVITY_RESULTS.find((s) => s.value === result);
  if (!match) return <Badge variant="outline">{result}</Badge>;
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-medium ${match.color}`}>{match.label}</span>;
}

function AntibioticInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const filtered = COMMON_ANTIBIOTICS.filter((a) => a.toLowerCase().includes(value.toLowerCase()));

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <Input
        className="h-8 text-sm"
        placeholder="Antibiotic name"
        value={value}
        onChange={(e) => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
      />
      {open && value.length > 0 && filtered.length > 0 && (
        <div className="absolute z-50 top-full left-0 right-0 mt-1 max-h-40 overflow-y-auto rounded-md border border-border bg-popover shadow-md">
          {filtered.map((a) => (
            <button
              key={a}
              type="button"
              className="w-full text-left px-3 py-1.5 text-sm hover:bg-accent hover:text-accent-foreground"
              onMouseDown={(e) => { e.preventDefault(); onChange(a); setOpen(false); }}
            >
              {a}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SpecimenTypeSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const isOther = !SPECIMEN_TYPES.includes(value) || value === "Other";
  const selectValue = isOther ? "Other" : value;

  return (
    <div className="space-y-1.5">
      <Label>Specimen Type</Label>
      <Select value={selectValue} onValueChange={(v) => onChange(v === "Other" ? "" : v)}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          {SPECIMEN_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
        </SelectContent>
      </Select>
      {isOther && (
        <Input
          placeholder="Specify specimen type..."
          value={value === "Other" ? "" : value}
          onChange={(e) => onChange(e.target.value)}
          autoFocus
        />
      )}
    </div>
  );
}

function StatusLabel({ status }: { status: string }) {
  const colors: Record<string, string> = {
    pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
    preliminary: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
    final: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
    "no growth": "bg-muted text-muted-foreground",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize ${colors[status] || ""}`}>
      {status}
    </span>
  );
}

export default function MicrobiologyTab({ patientId }: { patientId: string }) {
  const { user } = useAuth();
  const [cultures, setCultures] = useState<Culture[]>([]);
  const [sensitivities, setSensitivities] = useState<Record<string, Sensitivity[]>>({});
  const [loading, setLoading] = useState(true);

  // Add dialog
  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({ specimen_type: "Blood", specimen_date: new Date().toISOString().slice(0, 10), organism: "", status: "pending", notes: "" });
  const [addSensList, setAddSensList] = useState<{ antibiotic: string; result: string }[]>([]);
  const [addSensAntibiotic, setAddSensAntibiotic] = useState("");
  const [addSensResult, setAddSensResult] = useState("S");

  // Edit dialog
  const [editOpen, setEditOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ specimen_type: "", specimen_date: "", organism: "", status: "", notes: "" });

  // Sensitivity add (inside edit dialog)
  const [newAntibiotic, setNewAntibiotic] = useState("");
  const [newSensResult, setNewSensResult] = useState("S");

  const fetchData = async () => {
    setLoading(true);
    const { data: cults } = await supabase
      .from("microbiology_cultures")
      .select("*")
      .eq("patient_id", patientId)
      .order("specimen_date", { ascending: false });

    const cultureList = (cults || []) as Culture[];
    setCultures(cultureList);

    if (cultureList.length > 0) {
      const ids = cultureList.map((c) => c.id);
      const { data: sens } = await supabase
        .from("microbiology_sensitivities")
        .select("*")
        .in("culture_id", ids)
        .order("antibiotic");

      const grouped: Record<string, Sensitivity[]> = {};
      (sens || []).forEach((s: Sensitivity) => {
        if (!grouped[s.culture_id]) grouped[s.culture_id] = [];
        grouped[s.culture_id].push(s);
      });
      setSensitivities(grouped);
    } else {
      setSensitivities({});
    }
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [patientId]);

  const addCulture = async () => {
    const { data, error } = await supabase.from("microbiology_cultures").insert({
      patient_id: patientId,
      ...addForm,
      created_by: user?.id,
    }).select("id").single();
    if (error) { toast.error(error.message); return; }

    // Insert sensitivities if any
    if (addSensList.length > 0 && data) {
      await supabase.from("microbiology_sensitivities").insert(
        addSensList.map((s) => ({ culture_id: data.id, antibiotic: s.antibiotic, result: s.result }))
      );
    }

    toast.success("Culture added");
    setAddForm({ specimen_type: "Blood", specimen_date: new Date().toISOString().slice(0, 10), organism: "", status: "pending", notes: "" });
    setAddSensList([]);
    setAddOpen(false);
    fetchData();
  };

  const openEdit = (culture: Culture) => {
    setEditId(culture.id);
    setEditForm({
      specimen_type: culture.specimen_type,
      specimen_date: culture.specimen_date,
      organism: culture.organism || "",
      status: culture.status,
      notes: culture.notes || "",
    });
    setEditOpen(true);
  };

  const saveEdit = async () => {
    if (!editId) return;
    await supabase.from("microbiology_cultures").update(editForm).eq("id", editId);
    toast.success("Culture updated");
    setEditOpen(false);
    fetchData();
  };

  const deleteCulture = async (id: string) => {
    await supabase.from("microbiology_cultures").delete().eq("id", id);
    toast.success("Culture deleted");
    if (editId === id) setEditOpen(false);
    fetchData();
  };

  const addSensitivity = async () => {
    if (!editId || !newAntibiotic.trim()) return;
    const { error } = await supabase.from("microbiology_sensitivities").insert({
      culture_id: editId,
      antibiotic: newAntibiotic.trim(),
      result: newSensResult,
    });
    if (error) { toast.error(error.message); return; }
    setNewAntibiotic("");
    setNewSensResult("S");
    fetchData();
  };

  const updateSensitivityResult = async (id: string, result: string) => {
    await supabase.from("microbiology_sensitivities").update({ result }).eq("id", id);
    fetchData();
  };

  const deleteSensitivity = async (id: string) => {
    await supabase.from("microbiology_sensitivities").delete().eq("id", id);
    fetchData();
  };

  if (loading) return <div className="py-8 text-center text-muted-foreground">Loading...</div>;

  const editSens = editId ? (sensitivities[editId] || []) : [];

  return (
    <div className="space-y-4">
      {/* Add Culture Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogTrigger asChild>
          <Button size="sm"><Plus className="mr-1 h-4 w-4" /> Add Culture</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Culture / Specimen</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <SpecimenTypeSelect value={addForm.specimen_type} onChange={(v) => setAddForm((f) => ({ ...f, specimen_type: v }))} />
              <div>
                <Label>Specimen Date</Label>
                <Input type="date" value={addForm.specimen_date} onChange={(e) => setAddForm((f) => ({ ...f, specimen_date: e.target.value }))} />
              </div>
            </div>
            <div>
              <Label>Organism (leave blank if pending)</Label>
              <Input value={addForm.organism} onChange={(e) => setAddForm((f) => ({ ...f, organism: e.target.value }))} placeholder="e.g. E. coli, MRSA, No growth" />
            </div>
            <div>
              <Label>Status</Label>
              <Select value={addForm.status} onValueChange={(v) => setAddForm((f) => ({ ...f, status: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="preliminary">Preliminary</SelectItem>
                  <SelectItem value="final">Final</SelectItem>
                  <SelectItem value="no growth">No Growth</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea value={addForm.notes} onChange={(e) => setAddForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Additional notes..." rows={2} />
            </div>

            {/* Sensitivities section */}
            <div className="border-t border-border pt-3">
              <p className="text-sm font-medium mb-2">Sensitivities</p>
              {addSensList.length > 0 && (
                <div className="space-y-1 mb-2">
                  {addSensList.map((s, i) => (
                    <div key={i} className="flex items-center justify-between rounded border border-border px-2 py-1 text-sm">
                      <span className="font-medium">{s.antibiotic}</span>
                      {getSensitivityBadge(s.result)}
                      <button onClick={() => setAddSensList((l) => l.filter((_, j) => j !== i))} className="text-destructive ml-2">×</button>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <AntibioticInput value={addSensAntibiotic} onChange={setAddSensAntibiotic} />
                </div>
                <Select value={addSensResult} onValueChange={setAddSensResult}>
                  <SelectTrigger className="h-8 w-28 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {SENSITIVITY_RESULTS.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Button
                  size="sm"
                  className="h-8"
                  type="button"
                  onClick={() => {
                    if (!addSensAntibiotic.trim()) return;
                    setAddSensList((l) => [...l, { antibiotic: addSensAntibiotic.trim(), result: addSensResult }]);
                    setAddSensAntibiotic("");
                    setAddSensResult("S");
                  }}
                >
                  Add
                </Button>
              </div>
            </div>

            <Button onClick={addCulture} className="w-full">Add Culture</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Culture Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Edit Culture</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <SpecimenTypeSelect value={editForm.specimen_type} onChange={(v) => setEditForm((f) => ({ ...f, specimen_type: v }))} />
              <div>
                <Label>Specimen Date</Label>
                <Input type="date" value={editForm.specimen_date} onChange={(e) => setEditForm((f) => ({ ...f, specimen_date: e.target.value }))} />
              </div>
            </div>
            <div>
              <Label>Organism</Label>
              <Input value={editForm.organism} onChange={(e) => setEditForm((f) => ({ ...f, organism: e.target.value }))} placeholder="e.g. E. coli, MRSA" />
            </div>
            <div>
              <Label>Status</Label>
              <Select value={editForm.status} onValueChange={(v) => setEditForm((f) => ({ ...f, status: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="preliminary">Preliminary</SelectItem>
                  <SelectItem value="final">Final</SelectItem>
                  <SelectItem value="no growth">No Growth</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea value={editForm.notes} onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))} rows={2} />
            </div>

            {/* Sensitivities section in edit dialog */}
            <div className="border-t border-border pt-3">
              <p className="text-sm font-medium mb-2">Sensitivities</p>
              {editSens.length > 0 && (
                <table className="w-full text-sm border-collapse mb-2">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-1 px-2 font-medium text-muted-foreground">Antibiotic</th>
                      <th className="text-left py-1 px-2 font-medium text-muted-foreground w-36">Sensitivity</th>
                      <th className="w-8"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {editSens.map((s) => (
                      <tr key={s.id} className="border-b border-border/50">
                        <td className="py-1.5 px-2 font-medium">{s.antibiotic}</td>
                        <td className="py-1.5 px-2">
                          <Select value={s.result} onValueChange={(v) => updateSensitivityResult(s.id, v)}>
                            <SelectTrigger className="h-7 w-auto border-0 px-1">
                              {getSensitivityBadge(s.result)}
                            </SelectTrigger>
                            <SelectContent>
                              {SENSITIVITY_RESULTS.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </td>
                        <td className="py-1.5 px-1">
                          <button onClick={() => deleteSensitivity(s.id)} className="text-destructive text-sm hover:opacity-70">×</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <AntibioticInput value={newAntibiotic} onChange={setNewAntibiotic} />
                </div>
                <Select value={newSensResult} onValueChange={setNewSensResult}>
                  <SelectTrigger className="h-8 w-28 text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {SENSITIVITY_RESULTS.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Button size="sm" className="h-8" onClick={addSensitivity}>Add</Button>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <Button onClick={saveEdit} className="flex-1">Save</Button>
              <Button variant="destructive" size="sm" onClick={() => editId && deleteCulture(editId)}>
                <Trash2 className="mr-1 h-3.5 w-3.5" /> Delete
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Culture list — read-only cards */}
      {cultures.length === 0 ? (
        <div className="flex flex-col items-center py-12 text-muted-foreground">
          <FlaskConical className="mb-2 h-10 w-10" />
          <p>No microbiology results yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {cultures.map((culture) => {
            const cultureSens = sensitivities[culture.id] || [];
            return (
              <Card key={culture.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <CardTitle className="text-base font-semibold flex items-center gap-2">
                        {culture.specimen_type}
                        <span className="text-muted-foreground font-normal text-sm">
                          — {new Date(culture.specimen_date).toLocaleDateString("en-GB")}
                        </span>
                      </CardTitle>
                      <div className="flex items-center gap-2 flex-wrap">
                        <StatusLabel status={culture.status} />
                        {culture.organism && <span className="text-sm font-medium">{culture.organism}</span>}
                      </div>
                      {culture.notes && <p className="text-xs text-muted-foreground">{culture.notes}</p>}
                    </div>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(culture)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardHeader>
                {cultureSens.length > 0 && (
                  <CardContent className="pt-0">
                    <p className="text-sm font-medium text-muted-foreground mb-1">Sensitivities</p>
                    <table className="w-full text-sm border-collapse">
                      <thead>
                        <tr className="border-b border-border">
                          <th className="text-left py-1 px-2 font-medium text-muted-foreground">Antibiotic</th>
                          <th className="text-left py-1 px-2 font-medium text-muted-foreground w-32">Sensitivity</th>
                        </tr>
                      </thead>
                      <tbody>
                        {cultureSens.map((s) => (
                          <tr key={s.id} className="border-b border-border/50">
                            <td className="py-1.5 px-2 font-medium">{s.antibiotic}</td>
                            <td className="py-1.5 px-2">{getSensitivityBadge(s.result)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </CardContent>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
