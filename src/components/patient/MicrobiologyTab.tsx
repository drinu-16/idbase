import { useEffect, useState, useRef, useMemo } from "react";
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
import InvestigationToolbar from "@/components/patient/InvestigationToolbar";

interface Culture {
  id: string;
  patient_id: string;
  specimen_type: string;
  specimen_date: string;
  specimen_time: string | null;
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

const SORT_OPTIONS = [
  { value: "date-desc", label: "Newest first" },
  { value: "date-asc", label: "Oldest first" },
  { value: "alpha", label: "A → Z" },
  { value: "alpha-desc", label: "Z → A" },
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

  // Toolbar state
  const [search, setSearch] = useState("");
  const [selectedFilters, setSelectedFilters] = useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = useState("date-desc");
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);

  // Add dialog
  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({ specimen_type: "Blood", specimen_date: new Date().toISOString().slice(0, 10), specimen_time: "", status: "pending", notes: "" });
  const [addOrganisms, setAddOrganisms] = useState<LocalOrganism[]>([]);
  const [addOrgName, setAddOrgName] = useState("");
  const [addSensAntibiotic, setAddSensAntibiotic] = useState("");
  const [addSensResult, setAddSensResult] = useState("S");
  const [addSensOrgIdx, setAddSensOrgIdx] = useState<number | null>(null);

  // Edit dialog
  const [editOpen, setEditOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ specimen_type: "", specimen_date: "", specimen_time: "", status: "", notes: "" });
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

  // Filter items = unique specimen types
  const filterItems = useMemo(() => {
    const types = new Set(cultures.map((c) => c.specimen_type));
    return Array.from(types).sort();
  }, [cultures]);

  const filteredCultures = useMemo(() => {
    let filtered = cultures;
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter((c) => {
        const orgs = organisms[c.id] || [];
        const orgMatch = orgs.some((o) => o.name.toLowerCase().includes(q));
        return c.specimen_type.toLowerCase().includes(q) ||
          c.status.toLowerCase().includes(q) ||
          (c.notes || "").toLowerCase().includes(q) ||
          orgMatch;
      });
    }
    if (selectedFilters.size > 0) {
      filtered = filtered.filter((c) => selectedFilters.has(c.specimen_type));
    }
    const sorted = [...filtered];
    switch (sortBy) {
      case "date-asc": sorted.sort((a, b) => a.specimen_date.localeCompare(b.specimen_date)); break;
      case "date-desc": sorted.sort((a, b) => b.specimen_date.localeCompare(a.specimen_date)); break;
      case "alpha": sorted.sort((a, b) => a.specimen_type.localeCompare(b.specimen_type)); break;
      case "alpha-desc": sorted.sort((a, b) => b.specimen_type.localeCompare(a.specimen_type)); break;
    }
    return sorted;
  }, [cultures, organisms, search, selectedFilters, sortBy]);

  const toggleFilter = (name: string) => {
    setSelectedFilters((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name); else next.add(name);
      return next;
    });
  };

  // ---- Add culture ----
  const resetAddForm = () => {
    setAddForm({ specimen_type: "Blood", specimen_date: new Date().toISOString().slice(0, 10), specimen_time: "", status: "pending", notes: "" });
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
      specimen_type: addForm.specimen_type,
      specimen_date: addForm.specimen_date,
      specimen_time: addForm.specimen_time || null,
      status: addForm.status,
      notes: addForm.notes,
      created_by: user?.id,
    } as any).select("id").single();
    if (error || !data) { toast.error(error?.message || "Error"); return; }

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
      specimen_time: culture.specimen_time || "",
      status: culture.status,
      notes: culture.notes || "",
    });
    setNewOrgName("");
    setEditSensOrgId(null);
    setEditOpen(true);
  };

  const saveEdit = async () => {
    if (!editId) return;
    await supabase.from("microbiology_cultures").update({ ...editForm, specimen_time: editForm.specimen_time || null } as any).eq("id", editId);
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
      <InvestigationToolbar
        search={search}
        onSearchChange={setSearch}
        filterItems={filterItems}
        selectedFilters={selectedFilters}
        onToggleFilter={toggleFilter}
        onClearFilters={() => setSelectedFilters(new Set())}
        sortBy={sortBy}
        onSortChange={setSortBy}
        sortOptions={SORT_OPTIONS}
        patientId={patientId}
        groupStoragePrefix="microbiology"
        activeGroupId={activeGroupId}
        onActiveGroupChange={setActiveGroupId}
        onApplyGroup={setSelectedFilters}
        searchPlaceholder="Search microbiology..."
      />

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
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Time <span className="text-muted-foreground font-normal">(optional)</span></Label>
                <Input type="time" value={addForm.specimen_time} onChange={(e) => setAddForm((f) => ({ ...f, specimen_time: e.target.value }))} />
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

                  {addSensOrgIdx === orgIdx ? (
                    <div className="flex items-end gap-1.5 mt-1">
                      <div className="flex-1">
                        <AutocompleteInput value={addSensAntibiotic} onChange={setAddSensAntibiotic} suggestions={COMMON_ANTIBIOTICS} placeholder="Antibiotic" />
                      </div>
                      <Select value={addSensResult} onValueChange={setAddSensResult}>
                        <SelectTrigger className="h-8 w-24 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {SENSITIVITY_RESULTS.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <Button size="sm" className="h-8" onClick={() => addLocalSensitivity(orgIdx)}>Add</Button>
                      <Button size="sm" variant="ghost" className="h-8" onClick={() => setAddSensOrgIdx(null)}>×</Button>
                    </div>
                  ) : (
                    <Button size="sm" variant="ghost" className="h-7 text-xs mt-1" onClick={() => { setAddSensOrgIdx(orgIdx); setAddSensAntibiotic(""); }}>
                      + Sensitivity
                    </Button>
                  )}
                </div>
              ))}

              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <AutocompleteInput value={addOrgName} onChange={setAddOrgName} suggestions={COMMON_ORGANISMS} placeholder="Organism name..." />
                </div>
                <Button size="sm" className="h-8" onClick={addLocalOrganism} disabled={!addOrgName.trim()}>
                  <Plus className="mr-1 h-3 w-3" /> Add Organism
                </Button>
              </div>
            </div>

            <Button className="w-full" onClick={addCulture}>Save Culture</Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ===== Culture Cards ===== */}
      {filteredCultures.length === 0 && (
        <div className="py-8 text-center text-muted-foreground">
          <FlaskConical className="mx-auto mb-2 h-8 w-8" />
          <p>No microbiology results found.</p>
        </div>
      )}

      {filteredCultures.map((culture) => {
        const cultureOrgs = organisms[culture.id] || [];
        return (
          <Card key={culture.id} className="group">
            <CardHeader className="pb-2 flex flex-row items-center justify-between">
              <div className="flex items-center gap-2 flex-wrap">
                <CardTitle className="text-base">{culture.specimen_type}</CardTitle>
                <span className="text-xs text-muted-foreground">
                  {culture.specimen_date}
                  {culture.specimen_time && <span className="ml-1">{culture.specimen_time}</span>}
                </span>
                <StatusLabel status={culture.status} />
              </div>
              <div className="flex items-center gap-1">
                <Button size="icon" variant="ghost" className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => openEdit(culture)}>
                  <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                </Button>
                <Button size="icon" variant="ghost" className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => deleteCulture(culture.id)}>
                  <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              {culture.notes && <p className="text-sm text-muted-foreground mb-2">{culture.notes}</p>}
              {cultureOrgs.length === 0 ? (
                <p className="text-xs text-muted-foreground italic">No organisms isolated</p>
              ) : (
                <div className="space-y-2">
                  {cultureOrgs.map((org, orgIdx) => {
                    const orgSens = sensitivities[org.id] || [];
                    return (
                      <div key={org.id} className="rounded border border-border p-2">
                        <p className={`text-sm font-semibold ${ORGANISM_COLORS[orgIdx % ORGANISM_COLORS.length]}`}>{org.name}</p>
                        {orgSens.length > 0 && (
                          <div className="mt-1 grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-0.5">
                            {orgSens.map((s) => (
                              <div key={s.id} className="flex items-center justify-between text-sm">
                                <span>{s.antibiotic}</span>
                                {getSensitivityBadge(s.result)}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}

      {/* ===== Edit Dialog ===== */}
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
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Time <span className="text-muted-foreground font-normal">(optional)</span></Label>
                <Input type="time" value={editForm.specimen_time} onChange={(e) => setEditForm((f) => ({ ...f, specimen_time: e.target.value }))} />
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
            </div>
            <div>
              <Label>Notes</Label>
              <Textarea value={editForm.notes} onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))} rows={2} />
            </div>

            {/* Organisms in edit mode */}
            <div className="border-t border-border pt-3">
              <p className="text-sm font-medium mb-2">Organisms</p>
              {editOrgs.map((org, orgIdx) => {
                const orgSens = sensitivities[org.id] || [];
                return (
                  <div key={org.id} className="mb-3 rounded border border-border p-2">
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-sm font-semibold ${ORGANISM_COLORS[orgIdx % ORGANISM_COLORS.length]}`}>{org.name}</span>
                      <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => deleteOrganism(org.id)}>
                        <Trash2 className="h-3 w-3 text-muted-foreground" />
                      </Button>
                    </div>
                    {orgSens.length > 0 && (
                      <div className="space-y-0.5 mb-1">
                        {orgSens.map((s) => (
                          <div key={s.id} className="flex items-center justify-between text-sm px-1">
                            <span>{s.antibiotic}</span>
                            <div className="flex items-center gap-1">
                              <Select value={s.result} onValueChange={(v) => updateSensResult(s.id, v)}>
                                <SelectTrigger className="h-6 w-24 text-xs border-none"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  {SENSITIVITY_RESULTS.map((sr) => <SelectItem key={sr.value} value={sr.value}>{sr.label}</SelectItem>)}
                                </SelectContent>
                              </Select>
                              <Button size="icon" variant="ghost" className="h-5 w-5" onClick={() => deleteSensitivity(s.id)}>
                                <Trash2 className="h-3 w-3 text-muted-foreground" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {editSensOrgId === org.id ? (
                      <div className="flex items-end gap-1.5 mt-1">
                        <div className="flex-1">
                          <AutocompleteInput value={editSensAntibiotic} onChange={setEditSensAntibiotic} suggestions={COMMON_ANTIBIOTICS} placeholder="Antibiotic" />
                        </div>
                        <Select value={editSensResult} onValueChange={setEditSensResult}>
                          <SelectTrigger className="h-8 w-24 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {SENSITIVITY_RESULTS.map((sr) => <SelectItem key={sr.value} value={sr.value}>{sr.label}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        <Button size="sm" className="h-8" onClick={addSensitivityToOrg}>Add</Button>
                        <Button size="sm" variant="ghost" className="h-8" onClick={() => setEditSensOrgId(null)}>×</Button>
                      </div>
                    ) : (
                      <Button size="sm" variant="ghost" className="h-7 text-xs mt-1" onClick={() => { setEditSensOrgId(org.id); setEditSensAntibiotic(""); }}>
                        + Sensitivity
                      </Button>
                    )}
                  </div>
                );
              })}
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <AutocompleteInput value={newOrgName} onChange={setNewOrgName} suggestions={COMMON_ORGANISMS} placeholder="Add organism..." />
                </div>
                <Button size="sm" className="h-8" onClick={addOrganism} disabled={!newOrgName.trim()}>
                  <Plus className="mr-1 h-3 w-3" /> Add
                </Button>
              </div>
            </div>

            <Button className="w-full" onClick={saveEdit}>Save Changes</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
