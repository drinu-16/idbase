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
  status: string;
  notes: string;
  created_by: string | null;
  created_at: string;
}

interface Organism {
  id: string;
  culture_id: string;
  name: string;
  created_at: string;
}

interface Sensitivity {
  id: string;
  organism_id: string;
  antibiotic: string;
  result: string;
  created_at: string;
}

const SPECIMEN_TYPES = [
  "Blood", "Urine", "Sputum", "Wound swab", "CSF", "Stool",
  "Tissue", "Pleural fluid", "Ascitic fluid", "BAL", "Throat swab", "Respiratory Screen", "Nasal Swab", "Other",
];

const COMMON_ORGANISMS = [
  "Staphylococcus aureus", "Staphylococcus aureus (MRSA)", "Staphylococcus epidermidis",
  "Streptococcus pneumoniae", "Streptococcus pyogenes", "Enterococcus faecalis", "Enterococcus faecium",
  "Escherichia coli", "Klebsiella pneumoniae", "Klebsiella pneumoniae (ESBL)",
  "Pseudomonas aeruginosa", "Acinetobacter baumannii", "Proteus mirabilis",
  "Enterobacter cloacae", "Serratia marcescens", "Citrobacter freundii",
  "Haemophilus influenzae", "Neisseria meningitidis", "Neisseria gonorrhoeae",
  "Clostridioides difficile", "Bacteroides fragilis",
  "Candida albicans", "Candida auris", "Aspergillus fumigatus",
  "Mycobacterium tuberculosis", "No growth",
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

const ORGANISM_COLORS = [
  "text-blue-600 dark:text-blue-400",
  "text-purple-600 dark:text-purple-400",
  "text-orange-600 dark:text-orange-400",
  "text-teal-600 dark:text-teal-400",
  "text-rose-600 dark:text-rose-400",
];

function getSensitivityBadge(result: string) {
  const match = SENSITIVITY_RESULTS.find((s) => s.value === result);
  if (!match) return <Badge variant="outline">{result}</Badge>;
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-sm font-medium ${match.color}`}>{match.label}</span>;
}

function AutocompleteInput({ value, onChange, suggestions, placeholder }: {
  value: string; onChange: (v: string) => void; suggestions: string[]; placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const filtered = suggestions.filter((a) => a.toLowerCase().includes(value.toLowerCase()));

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
        placeholder={placeholder || ""}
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

function SpecimenTypeSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const isOther = value !== "" && !SPECIMEN_TYPES.includes(value);
  const selectValue = isOther ? "Other" : (value || "Blood");

  return (
    <div className="space-y-1.5">
      <Label>Specimen Type</Label>
      <Select value={selectValue} onValueChange={(v) => onChange(v === "Other" ? "" : v)}>
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          {SPECIMEN_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
        </SelectContent>
      </Select>
      {(isOther || selectValue === "Other") && (
        <Input placeholder="Specify specimen type..." value={isOther ? value : ""} onChange={(e) => onChange(e.target.value)} autoFocus />
      )}
    </div>
  );
}

// ---- Local types for add dialog ----
interface LocalOrganism {
  name: string;
  sensitivities: { antibiotic: string; result: string }[];
}

export default function MicrobiologyTab({ patientId }: { patientId: string }) {
  const { user } = useAuth();
  const [cultures, setCultures] = useState<Culture[]>([]);
  const [organisms, setOrganisms] = useState<Record<string, Organism[]>>({});
  const [sensitivities, setSensitivities] = useState<Record<string, Sensitivity[]>>({});
  const [loading, setLoading] = useState(true);

  // Add dialog
  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({ specimen_type: "Blood", specimen_date: new Date().toISOString().slice(0, 10), status: "pending", notes: "" });
  const [addOrganisms, setAddOrganisms] = useState<LocalOrganism[]>([]);
  const [addOrgName, setAddOrgName] = useState("");
  const [addSensAntibiotic, setAddSensAntibiotic] = useState("");
  const [addSensResult, setAddSensResult] = useState("S");
  const [addSensOrgIdx, setAddSensOrgIdx] = useState<number | null>(null);

  // Edit dialog
  const [editOpen, setEditOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ specimen_type: "", specimen_date: "", status: "", notes: "" });
  const [newOrgName, setNewOrgName] = useState("");
  const [editSensAntibiotic, setEditSensAntibiotic] = useState("");
  const [editSensResult, setEditSensResult] = useState("S");
  const [editSensOrgId, setEditSensOrgId] = useState<string | null>(null);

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
      const cultureIds = cultureList.map((c) => c.id);

      const { data: orgs } = await supabase
        .from("microbiology_organisms")
        .select("*")
        .in("culture_id", cultureIds)
        .order("created_at");

      const orgList = (orgs || []) as Organism[];
      const orgGrouped: Record<string, Organism[]> = {};
      orgList.forEach((o) => {
        if (!orgGrouped[o.culture_id]) orgGrouped[o.culture_id] = [];
        orgGrouped[o.culture_id].push(o);
      });
      setOrganisms(orgGrouped);

      if (orgList.length > 0) {
        const orgIds = orgList.map((o) => o.id);
        const { data: sens } = await supabase
          .from("microbiology_sensitivities")
          .select("*")
          .in("organism_id", orgIds)
          .order("antibiotic");

        const sensGrouped: Record<string, Sensitivity[]> = {};
        (sens || []).forEach((s: Sensitivity) => {
          if (!sensGrouped[s.organism_id]) sensGrouped[s.organism_id] = [];
          sensGrouped[s.organism_id].push(s);
        });
        setSensitivities(sensGrouped);
      } else {
        setSensitivities({});
      }
    } else {
      setOrganisms({});
      setSensitivities({});
    }
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, [patientId]);

  // ---- Add culture ----
  const resetAddForm = () => {
    setAddForm({ specimen_type: "Blood", specimen_date: new Date().toISOString().slice(0, 10), status: "pending", notes: "" });
    setAddOrganisms([]);
    setAddOrgName("");
    setAddSensOrgIdx(null);
  };

  const addLocalOrganism = () => {
    if (!addOrgName.trim()) return;
    setAddOrganisms((prev) => [...prev, { name: addOrgName.trim(), sensitivities: [] }]);
    setAddOrgName("");
  };

  const addLocalSensitivity = (orgIdx: number) => {
    if (!addSensAntibiotic.trim()) return;
    setAddOrganisms((prev) => prev.map((o, i) =>
      i === orgIdx ? { ...o, sensitivities: [...o.sensitivities, { antibiotic: addSensAntibiotic.trim(), result: addSensResult }] } : o
    ));
    setAddSensAntibiotic("");
    setAddSensResult("S");
  };

  const removeLocalSensitivity = (orgIdx: number, sensIdx: number) => {
    setAddOrganisms((prev) => prev.map((o, i) =>
      i === orgIdx ? { ...o, sensitivities: o.sensitivities.filter((_, j) => j !== sensIdx) } : o
    ));
  };

  const addCulture = async () => {
    const { data, error } = await supabase.from("microbiology_cultures").insert({
      patient_id: patientId,
      ...addForm,
      created_by: user?.id,
    }).select("id").single();
    if (error || !data) { toast.error(error?.message || "Error"); return; }

    // Insert organisms and their sensitivities
    for (const org of addOrganisms) {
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

    toast.success("Culture added");
    resetAddForm();
    setAddOpen(false);
    fetchData();
  };

  // ---- Edit culture ----
  const openEdit = (culture: Culture) => {
    setEditId(culture.id);
    setEditForm({
      specimen_type: culture.specimen_type,
      specimen_date: culture.specimen_date,
      status: culture.status,
      notes: culture.notes || "",
    });
    setNewOrgName("");
    setEditSensOrgId(null);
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

  // Organism CRUD (edit dialog)
  const addOrganism = async () => {
    if (!editId || !newOrgName.trim()) return;
    await supabase.from("microbiology_organisms").insert({ culture_id: editId, name: newOrgName.trim() });
    setNewOrgName("");
    fetchData();
  };

  const deleteOrganism = async (id: string) => {
    await supabase.from("microbiology_organisms").delete().eq("id", id);
    fetchData();
  };

  // Sensitivity CRUD (edit dialog)
  const addSensitivityToOrg = async () => {
    if (!editSensOrgId || !editSensAntibiotic.trim()) return;
    await supabase.from("microbiology_sensitivities").insert({
      organism_id: editSensOrgId,
      antibiotic: editSensAntibiotic.trim(),
      result: editSensResult,
    });
    setEditSensAntibiotic("");
    setEditSensResult("S");
    fetchData();
  };

  const updateSensResult = async (id: string, result: string) => {
    await supabase.from("microbiology_sensitivities").update({ result }).eq("id", id);
    fetchData();
  };

  const deleteSensitivity = async (id: string) => {
    await supabase.from("microbiology_sensitivities").delete().eq("id", id);
    fetchData();
  };

  if (loading) return <div className="py-8 text-center text-muted-foreground">Loading...</div>;

  const editOrgs = editId ? (organisms[editId] || []) : [];

  return (
    <div className="space-y-4">
      {/* ===== Add Culture Dialog ===== */}
      <Dialog open={addOpen} onOpenChange={(o) => { setAddOpen(o); if (!o) resetAddForm(); }}>
        <DialogTrigger asChild>
          <Button size="sm"><Plus className="mr-1 h-4 w-4" /> Add Culture</Button>
        </DialogTrigger>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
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

            {/* Organisms section */}
            <div className="border-t border-border pt-3">
              <p className="text-sm font-medium mb-2">Organisms</p>

              {addOrganisms.map((org, orgIdx) => (
                <div key={orgIdx} className="mb-3 rounded border border-border p-2">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-semibold">{org.name}</span>
                    <button onClick={() => setAddOrganisms((prev) => prev.filter((_, i) => i !== orgIdx))} className="text-destructive text-sm">×</button>
                  </div>

                  {/* Sensitivities for this organism */}
                  {org.sensitivities.length > 0 && (
                    <div className="space-y-0.5 mb-1">
                      {org.sensitivities.map((s, sIdx) => (
                        <div key={sIdx} className="flex items-center justify-between text-sm px-1">
                          <span>{s.antibiotic}</span>
                          <div className="flex items-center gap-1">
                            {getSensitivityBadge(s.result)}
                            <button onClick={() => removeLocalSensitivity(orgIdx, sIdx)} className="text-destructive ml-1">×</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Add sensitivity to this organism */}
                  {addSensOrgIdx === orgIdx ? (
                    <div className="flex items-end gap-1.5 mt-1">
                      <div className="flex-1">
                        <AutocompleteInput value={addSensAntibiotic} onChange={setAddSensAntibiotic} suggestions={COMMON_ANTIBIOTICS} placeholder="Antibiotic" />
                      </div>
                      <Select value={addSensResult} onValueChange={setAddSensResult}>
                        <SelectTrigger className="h-8 w-24 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {SENSITIVITY_RESULTS.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <Button size="sm" className="h-8 text-xs" onClick={() => addLocalSensitivity(orgIdx)}>Add</Button>
                      <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => setAddSensOrgIdx(null)}>Done</Button>
                    </div>
                  ) : (
                    <Button variant="ghost" size="sm" className="h-6 text-xs text-muted-foreground" onClick={() => { setAddSensOrgIdx(orgIdx); setAddSensAntibiotic(""); setAddSensResult("S"); }}>
                      <Plus className="mr-1 h-3 w-3" /> Add Sensitivity
                    </Button>
                  )}
                </div>
              ))}

              {/* Add organism */}
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <AutocompleteInput value={addOrgName} onChange={setAddOrgName} suggestions={COMMON_ORGANISMS} placeholder="Organism name" />
                </div>
                <Button size="sm" className="h-8" onClick={addLocalOrganism}>Add Organism</Button>
              </div>
            </div>

            <Button onClick={addCulture} className="w-full">Add Culture</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ===== Edit Culture Dialog ===== */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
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

            {/* Organisms in edit dialog */}
            <div className="border-t border-border pt-3">
              <p className="text-sm font-medium mb-2">Organisms</p>

              {editOrgs.map((org) => {
                const orgSens = sensitivities[org.id] || [];
                const isAddingSens = editSensOrgId === org.id;
                return (
                  <div key={org.id} className="mb-3 rounded border border-border p-2">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-semibold">{org.name}</span>
                      <button onClick={() => deleteOrganism(org.id)} className="text-destructive text-sm">×</button>
                    </div>

                    {orgSens.length > 0 && (
                      <table className="w-full text-sm border-collapse mb-1">
                        <thead>
                          <tr className="border-b border-border">
                            <th className="text-left py-0.5 px-1 font-medium text-muted-foreground text-xs">Antibiotic</th>
                            <th className="text-left py-0.5 px-1 font-medium text-muted-foreground text-xs w-28">Result</th>
                            <th className="w-6"></th>
                          </tr>
                        </thead>
                        <tbody>
                          {orgSens.map((s) => (
                            <tr key={s.id} className="border-b border-border/50">
                              <td className="py-1 px-1 font-medium">{s.antibiotic}</td>
                              <td className="py-1 px-1">
                                <Select value={s.result} onValueChange={(v) => updateSensResult(s.id, v)}>
                                  <SelectTrigger className="h-6 w-auto border-0 px-1 text-xs">
                                    {getSensitivityBadge(s.result)}
                                  </SelectTrigger>
                                  <SelectContent>
                                    {SENSITIVITY_RESULTS.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                                  </SelectContent>
                                </Select>
                              </td>
                              <td className="py-1 px-0.5">
                                <button onClick={() => deleteSensitivity(s.id)} className="text-destructive text-xs">×</button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}

                    {isAddingSens ? (
                      <div className="flex items-end gap-1.5 mt-1">
                        <div className="flex-1">
                          <AutocompleteInput value={editSensAntibiotic} onChange={setEditSensAntibiotic} suggestions={COMMON_ANTIBIOTICS} placeholder="Antibiotic" />
                        </div>
                        <Select value={editSensResult} onValueChange={setEditSensResult}>
                          <SelectTrigger className="h-8 w-24 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {SENSITIVITY_RESULTS.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        <Button size="sm" className="h-8 text-xs" onClick={addSensitivityToOrg}>Add</Button>
                        <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => setEditSensOrgId(null)}>Done</Button>
                      </div>
                    ) : (
                      <Button variant="ghost" size="sm" className="h-6 text-xs text-muted-foreground" onClick={() => { setEditSensOrgId(org.id); setEditSensAntibiotic(""); setEditSensResult("S"); }}>
                        <Plus className="mr-1 h-3 w-3" /> Add Sensitivity
                      </Button>
                    )}
                  </div>
                );
              })}

              {/* Add organism */}
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <AutocompleteInput value={newOrgName} onChange={setNewOrgName} suggestions={COMMON_ORGANISMS} placeholder="Organism name" />
                </div>
                <Button size="sm" className="h-8" onClick={addOrganism}>Add Organism</Button>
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

      {/* ===== Culture Cards (read-only) ===== */}
      {cultures.length === 0 ? (
        <div className="flex flex-col items-center py-12 text-muted-foreground">
          <FlaskConical className="mb-2 h-10 w-10" />
          <p>No microbiology results yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {cultures.map((culture) => {
            const cultureOrgs = organisms[culture.id] || [];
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
                        {cultureOrgs.map((o, idx) => (
                          <span key={o.id} className={`text-sm font-medium ${cultureOrgs.length > 1 ? ORGANISM_COLORS[idx % ORGANISM_COLORS.length] : ""}`}>
                            {cultureOrgs.length > 1 ? `${idx + 1}. ` : ""}{o.name}
                          </span>
                        ))}
                      </div>
                      {culture.notes && <p className="text-xs text-muted-foreground">{culture.notes}</p>}
                    </div>
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(culture)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardHeader>
                {cultureOrgs.some((o) => (sensitivities[o.id] || []).length > 0) && (
                  <CardContent className="pt-0 space-y-3">
                    {cultureOrgs.map((org, idx) => {
                      const orgSens = sensitivities[org.id] || [];
                      if (orgSens.length === 0) return null;
                      return (
                        <div key={org.id}>
                          <p className={`text-sm font-semibold mb-1 ${cultureOrgs.length > 1 ? ORGANISM_COLORS[idx % ORGANISM_COLORS.length] : ""}`}>
                            {cultureOrgs.length > 1 ? `${idx + 1}. ` : ""}{org.name}
                          </p>
                          <table className="w-full text-sm border-collapse">
                            <thead>
                              <tr className="border-b border-border">
                                <th className="text-left py-1 px-2 font-medium text-muted-foreground">Antibiotic</th>
                                <th className="text-left py-1 px-2 font-medium text-muted-foreground w-32">Sensitivity</th>
                              </tr>
                            </thead>
                            <tbody>
                              {orgSens.map((s) => {
                                const rowBg = s.result === "S" ? "bg-green-50 dark:bg-green-950/30"
                                  : s.result === "R" ? "bg-red-50 dark:bg-red-950/30"
                                  : s.result === "I" ? "bg-yellow-50 dark:bg-yellow-950/30" : "";
                                return (
                                  <tr key={s.id} className={`border-b border-border/50 ${rowBg}`}>
                                    <td className="py-1.5 px-2 font-medium">{s.antibiotic}</td>
                                    <td className="py-1.5 px-2">{getSensitivityBadge(s.result)}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      );
                    })}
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
