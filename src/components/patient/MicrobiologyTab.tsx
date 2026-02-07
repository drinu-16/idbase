import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, FlaskConical } from "lucide-react";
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

export default function MicrobiologyTab({ patientId }: { patientId: string }) {
  const { user } = useAuth();
  const [cultures, setCultures] = useState<Culture[]>([]);
  const [sensitivities, setSensitivities] = useState<Record<string, Sensitivity[]>>({});
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);

  // Add culture form
  const [specimenType, setSpecimenType] = useState("Blood");
  const [specimenDate, setSpecimenDate] = useState(new Date().toISOString().slice(0, 10));
  const [organism, setOrganism] = useState("");
  const [status, setStatus] = useState("pending");
  const [notes, setNotes] = useState("");

  // Add sensitivity form
  const [sensAddCultureId, setSensAddCultureId] = useState<string | null>(null);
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

  const resetForm = () => {
    setSpecimenType("Blood");
    setSpecimenDate(new Date().toISOString().slice(0, 10));
    setOrganism("");
    setStatus("pending");
    setNotes("");
  };

  const addCulture = async () => {
    const { error } = await supabase.from("microbiology_cultures").insert({
      patient_id: patientId,
      specimen_type: specimenType,
      specimen_date: specimenDate,
      organism,
      status,
      notes,
      created_by: user?.id,
    });
    if (error) { toast.error(error.message); return; }
    toast.success("Culture added");
    resetForm();
    setAddOpen(false);
    fetchData();
  };

  const deleteCulture = async (id: string) => {
    await supabase.from("microbiology_cultures").delete().eq("id", id);
    toast.success("Culture deleted");
    fetchData();
  };

  const updateCulture = async (id: string, fields: Record<string, string>) => {
    await supabase.from("microbiology_cultures").update(fields).eq("id", id);
    fetchData();
  };

  const updateSensitivityResult = async (id: string, result: string) => {
    await supabase.from("microbiology_sensitivities").update({ result }).eq("id", id);
    fetchData();
  };

  const addSensitivity = async () => {
    if (!sensAddCultureId || !newAntibiotic.trim()) return;
    const { error } = await supabase.from("microbiology_sensitivities").insert({
      culture_id: sensAddCultureId,
      antibiotic: newAntibiotic.trim(),
      result: newSensResult,
    });
    if (error) { toast.error(error.message); return; }
    setNewAntibiotic("");
    setNewSensResult("S");
    fetchData();
  };

  const deleteSensitivity = async (id: string) => {
    await supabase.from("microbiology_sensitivities").delete().eq("id", id);
    fetchData();
  };

  if (loading) return <div className="py-8 text-center text-muted-foreground">Loading...</div>;

  return (
    <div className="space-y-4">
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogTrigger asChild>
          <Button size="sm"><Plus className="mr-1 h-4 w-4" /> Add Culture</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Culture / Specimen</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Specimen Type</Label>
                <Select value={specimenType} onValueChange={setSpecimenType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {SPECIMEN_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Specimen Date</Label>
                <Input type="date" value={specimenDate} onChange={(e) => setSpecimenDate(e.target.value)} />
              </div>
            </div>
            <div>
              <Label>Organism (leave blank if pending)</Label>
              <Input value={organism} onChange={(e) => setOrganism(e.target.value)} placeholder="e.g. E. coli, MRSA, No growth" />
            </div>
            <div>
              <Label>Status</Label>
              <Select value={status} onValueChange={setStatus}>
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
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Additional notes..." rows={2} />
            </div>
            <Button onClick={addCulture} className="w-full">Add Culture</Button>
          </div>
        </DialogContent>
      </Dialog>

      {cultures.length === 0 ? (
        <div className="flex flex-col items-center py-12 text-muted-foreground">
          <FlaskConical className="mb-2 h-10 w-10" />
          <p>No microbiology results yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {cultures.map((culture) => {
            const cultureSens = sensitivities[culture.id] || [];
            const isAddingSens = sensAddCultureId === culture.id;
            return (
              <Card key={culture.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1.5 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Select value={culture.specimen_type} onValueChange={(v) => updateCulture(culture.id, { specimen_type: v })}>
                          <SelectTrigger className="h-8 w-auto border-0 px-1 text-base font-semibold">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {SPECIMEN_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        <Input
                          type="date"
                          className="h-7 w-36 text-sm text-muted-foreground"
                          value={culture.specimen_date}
                          onChange={(e) => updateCulture(culture.id, { specimen_date: e.target.value })}
                        />
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <StatusBadge status={culture.status} onChange={(s) => updateCulture(culture.id, { status: s })} />
                        <Input
                          className="h-7 w-56 text-sm font-medium"
                          value={culture.organism || ""}
                          placeholder="Add organism..."
                          onChange={(e) => {
                            // Optimistic local update
                            setCultures((prev) => prev.map((c) => c.id === culture.id ? { ...c, organism: e.target.value } : c));
                          }}
                          onBlur={(e) => updateCulture(culture.id, { organism: e.target.value })}
                          onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                        />
                      </div>
                      <Input
                        className="h-7 text-xs text-muted-foreground border-dashed"
                        value={culture.notes || ""}
                        placeholder="Add notes..."
                        onChange={(e) => {
                          setCultures((prev) => prev.map((c) => c.id === culture.id ? { ...c, notes: e.target.value } : c));
                        }}
                        onBlur={(e) => updateCulture(culture.id, { notes: e.target.value })}
                        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                      />
                    </div>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteCulture(culture.id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  {/* Sensitivities */}
                  {cultureSens.length > 0 && (
                    <div className="mb-2">
                      <p className="text-sm font-medium text-muted-foreground mb-1">Sensitivities</p>
                      <table className="w-full text-sm border-collapse">
                        <thead>
                          <tr className="border-b border-border">
                            <th className="text-left py-1 px-2 font-medium text-muted-foreground">Antibiotic</th>
                            <th className="text-left py-1 px-2 font-medium text-muted-foreground w-32">Sensitivity</th>
                            <th className="w-8"></th>
                          </tr>
                        </thead>
                        <tbody>
                          {cultureSens.map((s) => (
                            <tr key={s.id} className="border-b border-border/50 group">
                              <td className="py-1.5 px-2 font-medium">
                                <Input
                                  className="h-7 border-0 px-0 text-sm font-medium bg-transparent"
                                  defaultValue={s.antibiotic}
                                  onBlur={(e) => {
                                    if (e.target.value.trim() && e.target.value.trim() !== s.antibiotic) {
                                      supabase.from("microbiology_sensitivities").update({ antibiotic: e.target.value.trim() }).eq("id", s.id).then(() => fetchData());
                                    }
                                  }}
                                  onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                                />
                              </td>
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
                                <button
                                  onClick={() => deleteSensitivity(s.id)}
                                  className="opacity-0 group-hover:opacity-100 transition-opacity text-destructive text-sm"
                                >
                                  ×
                                </button>
                              </td>
                            </tr>
                          ))}

                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Add sensitivity inline */}
                  {isAddingSens ? (
                    <div className="flex items-end gap-2 mt-1">
                      <div className="flex-1">
                        <Input
                          className="h-7 text-sm"
                          placeholder="Antibiotic name"
                          value={newAntibiotic}
                          onChange={(e) => setNewAntibiotic(e.target.value)}
                          onKeyDown={(e) => { if (e.key === "Enter") addSensitivity(); }}
                          autoFocus
                        />
                      </div>
                      <Select value={newSensResult} onValueChange={setNewSensResult}>
                        <SelectTrigger className="h-7 w-24 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {SENSITIVITY_RESULTS.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}
                        </SelectContent>
                      </Select>
                      <Button size="sm" className="h-7 text-xs" onClick={addSensitivity}>Add</Button>
                      <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setSensAddCultureId(null)}>Done</Button>
                    </div>
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs text-muted-foreground"
                      onClick={() => { setSensAddCultureId(culture.id); setNewAntibiotic(""); setNewSensResult("S"); }}
                    >
                      <Plus className="mr-1 h-3 w-3" /> Add Sensitivity
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status, onChange }: { status: string; onChange: (s: string) => void }) {
  const colors: Record<string, string> = {
    pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
    preliminary: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
    final: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
    "no growth": "bg-muted text-muted-foreground",
  };
  return (
    <Select value={status} onValueChange={onChange}>
      <SelectTrigger className={`h-6 w-auto border-0 px-2 py-0 text-xs font-medium rounded-full ${colors[status] || ""}`}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="pending">Pending</SelectItem>
        <SelectItem value="preliminary">Preliminary</SelectItem>
        <SelectItem value="final">Final</SelectItem>
        <SelectItem value="no growth">No Growth</SelectItem>
      </SelectContent>
    </Select>
  );
}
