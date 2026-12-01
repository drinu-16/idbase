import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useUserRole } from "@/hooks/useUserRole";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Printer, Plus, Trash2, Stethoscope, Save, Edit2 } from "lucide-react";
import AppHeader from "@/components/AppHeader";
import { toast } from "sonner";
import { TagBadge } from "@/components/dashboard/TagInput";
import ScanConsultResultsDialog from "@/components/consult/ScanConsultResultsDialog";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";

interface InvRow { name: string; value: string; date?: string; time?: string }
interface MicroRow { date: string; time?: string; specimen: string; organisms: string }
interface RadiologyRow { date: string; time?: string; type: string; result: string; status: string }
interface AntibioticRow { antibiotic: string; start: string; end: string }
interface UpdateRow { id: string; text: string; date: string; time: string }

export default function ConsultPatientProfile() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { permissions } = useUserRole();
  const [consult, setConsult] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [investigations, setInvestigations] = useState<InvRow[]>([]);
  const [microbiology, setMicrobiology] = useState<MicroRow[]>([]);
  const [radiology, setRadiology] = useState<RadiologyRow[]>([]);
  const [antibiotics, setAntibiotics] = useState<AntibioticRow[]>([]);
  const [updates, setUpdates] = useState<UpdateRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [updateDraft, setUpdateDraft] = useState<UpdateRow | null>(null);

  const fetchConsult = async () => {
    if (!id) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("consults")
      .select("*")
      .eq("id", id)
      .single();
    if (error) {
      toast.error("Consult not found");
      navigate("/consults");
      return;
    }
    setConsult(data);
    setInvestigations(Array.isArray(data.investigations) ? (data.investigations as unknown as InvRow[]) : []);
    setMicrobiology(Array.isArray(data.microbiology) ? (data.microbiology as unknown as MicroRow[]) : []);
    setRadiology(Array.isArray((data as any).radiology) ? ((data as any).radiology as RadiologyRow[]) : []);
    setAntibiotics(Array.isArray(data.antibiotic_timeline) ? (data.antibiotic_timeline as unknown as AntibioticRow[]) : []);
    setUpdates(Array.isArray((data as any).updates) ? ((data as any).updates as UpdateRow[]) : []);
    setLoading(false);
  };

  useEffect(() => { fetchConsult(); }, [id]);

  const saveSection = async (field: string, value: any) => {
    if (!id) return;
    setSaving(true);
    const { error } = await supabase
      .from("consults")
      .update({ [field]: value } as any)
      .eq("id", id);
    setSaving(false);
    if (error) toast.error(error.message);
    else toast.success("Saved");
  };

  const handleScanSaved = (inv: InvRow[], micro: MicroRow[], rad: RadiologyRow[]) => {
    setInvestigations(inv);
    setMicrobiology(micro);
    setRadiology(rad);
  };

  const addUpdate = () => {
    const now = new Date();
    setUpdateDraft({ id: crypto.randomUUID(), text: "", date: format(now, "yyyy-MM-dd"), time: format(now, "HH:mm") });
  };

  const persistUpdates = async (next: UpdateRow[]) => {
    if (!id || !permissions.canWriteConsults || saving) return false;
    setSaving(true);
    try {
      const { error } = await supabase.from("consults").update({ updates: next } as any).eq("id", id);
      if (error) throw error;
      setUpdates(next);
      toast.success("Update saved");
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save update");
      return false;
    } finally {
      setSaving(false);
    }
  };

  const saveUpdate = async () => {
    if (!updateDraft || !updateDraft.text.trim() || !updateDraft.date) return;
    const entry = { ...updateDraft, text: updateDraft.text.trim() };
    const next = updates.some(u => u.id === entry.id)
      ? updates.map(u => u.id === entry.id ? entry : u)
      : [entry, ...updates];
    if (await persistUpdates(next)) {
      setUpdateDraft(null);
      setActiveTab("updates");
    }
  };

  if (loading || !consult || !id) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading…</div>;
  }

  const statusColor: Record<string, string> = {
    pending: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300",
    completed: "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
    "follow-up": "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  };

  return (
    <div className="min-h-screen bg-background">
      <AppHeader
        fullWidth
        left={
          <>
            <Button variant="ghost" size="icon" onClick={() => navigate("/consults")} className="-ml-2">
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <Stethoscope className="h-5 w-5 text-primary" />
            <h1 className="text-xl font-bold tracking-tight truncate">{[consult.patient_name, consult.patient_surname].filter(Boolean).join(" ") || "Unknown patient"}</h1>
          </>
        }
        right={
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <ScanConsultResultsDialog
              consultId={id}
              investigations={investigations}
              microbiology={microbiology}
              radiology={radiology}
              onSaved={handleScanSaved}
            />
            {permissions.canWriteConsults && (
              <Button size="sm" onClick={addUpdate}><Plus className="mr-1 h-3.5 w-3.5" /> Add Update</Button>
            )}
            <Button size="sm" variant="outline" onClick={() => navigate(`/consults/${id}/print`)}>
              <Printer className="mr-1 h-3.5 w-3.5" /> Print
            </Button>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-medium">
                {consult.patient_name || "Unknown"} {consult.patient_surname || ""}
              </span>
              {consult.patient_id_number && (
                <span className="text-muted-foreground">ID: {consult.patient_id_number}</span>
              )}
              {consult.ward && (
                <span className="text-muted-foreground">Ward: {consult.ward}</span>
              )}
              {consult.age && (
                <span className="text-muted-foreground">Age: {consult.age}</span>
              )}
              {consult.sex && (
                <span className="text-muted-foreground">{consult.sex}</span>
              )}
              <Badge variant="outline" className={statusColor[consult.status] || ""}>
                {consult.status}
              </Badge>
            </div>
          </div>
        }
      />

      <main className="mx-auto max-w-6xl p-4 sm:p-4 px-2">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <div className="overflow-x-auto -mx-2 px-2 sm:mx-0 sm:px-0 mb-4">
            <TabsList className="w-max">
              <TabsTrigger value="overview" className="text-xs sm:text-sm">Overview</TabsTrigger>
              <TabsTrigger value="updates" className="text-xs sm:text-sm">Updates</TabsTrigger>
              <TabsTrigger value="investigations" className="text-xs sm:text-sm">Investigations</TabsTrigger>
              <TabsTrigger value="microbiology" className="text-xs sm:text-sm">Microbiology</TabsTrigger>
              <TabsTrigger value="radiology" className="text-xs sm:text-sm">Radiology</TabsTrigger>
              <TabsTrigger value="antibiotics" className="text-xs sm:text-sm">Antibiotics</TabsTrigger>
            </TabsList>
          </div>

          {/* Overview - single column */}
          <TabsContent value="overview">
            <div className="space-y-4">
              <Card>
                <CardHeader><CardTitle className="text-sm">Patient Details</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">Name</span><span>{consult.patient_name} {consult.patient_surname || ""}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">ID</span><span>{consult.patient_id_number || "—"}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Age / Sex</span><span>{consult.age || "—"} / {consult.sex || "—"}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Ward</span><span>{consult.ward || "—"}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Diagnosis</span><span>{consult.diagnosis || "—"}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Firm</span><span>{consult.firm || "—"}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Caring Team</span><span>{consult.caring_team || "—"}</span></div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="text-sm">Consult Info</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex justify-between"><span className="text-muted-foreground">Date</span><span>{consult.consult_date || "—"}{consult.consult_time ? ` ${consult.consult_time}` : ""}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Reviewer</span><span>{consult.reviewer_name || "—"}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Reg No.</span><span>{consult.reviewer_reg || "—"}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Grade</span><span>{consult.reviewer_title || "—"}</span></div>
                  {(consult.tags || []).length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {consult.tags.map((t: string) => <TagBadge key={t} tag={t} />)}
                    </div>
                  )}
                </CardContent>
              </Card>
              {consult.pmh && (
                <Card>
                  <CardHeader><CardTitle className="text-sm">Past Medical History</CardTitle></CardHeader>
                  <CardContent><p className="text-sm whitespace-pre-wrap">{consult.pmh}</p></CardContent>
                </Card>
              )}
              {consult.hpc && (
                <Card>
                  <CardHeader><CardTitle className="text-sm">History of Presenting Complaint</CardTitle></CardHeader>
                  <CardContent><p className="text-sm whitespace-pre-wrap">{consult.hpc}</p></CardContent>
                </Card>
              )}
              {consult.parameters && (
                <Card>
                  <CardHeader><CardTitle className="text-sm">Parameters</CardTitle></CardHeader>
                  <CardContent><p className="text-sm whitespace-pre-wrap">{consult.parameters}</p></CardContent>
                </Card>
              )}
              {consult.examination && (
                <Card>
                  <CardHeader><CardTitle className="text-sm">Examination</CardTitle></CardHeader>
                  <CardContent><p className="text-sm whitespace-pre-wrap">{consult.examination}</p></CardContent>
                </Card>
              )}
              {consult.impression && (
                <Card>
                  <CardHeader><CardTitle className="text-sm">Impression</CardTitle></CardHeader>
                  <CardContent><p className="text-sm whitespace-pre-wrap">{consult.impression}</p></CardContent>
                </Card>
              )}
              {consult.plan && (
                <Card>
                  <CardHeader><CardTitle className="text-sm">Plan</CardTitle></CardHeader>
                  <CardContent><p className="text-sm whitespace-pre-wrap">{consult.plan}</p></CardContent>
                </Card>
              )}
            </div>
          </TabsContent>

          {/* Updates Tab */}
          <TabsContent value="updates">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">Updates</h2>
                {permissions.canWriteConsults && <Button size="sm" variant="outline" onClick={addUpdate}><Plus className="mr-1 h-3.5 w-3.5" /> Add Update</Button>}
              </div>
              {updates.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">No updates yet.</p>
              ) : updates.map(u => (
                <Card key={u.id}>
                  <CardHeader className="flex flex-row items-center justify-between gap-2 p-3 pb-2">
                    <span className="text-xs text-muted-foreground font-medium">{u.date}{u.time ? ` ${u.time}` : ""}</span>
                    {permissions.canWriteConsults && (
                      <div className="flex gap-1">
                        <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Edit update" title="Edit update" disabled={saving} onClick={() => setUpdateDraft({ ...u })}><Edit2 className="h-3.5 w-3.5" /></Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Delete update" title="Delete update" disabled={saving} onClick={() => { if (window.confirm("Delete this consult update?")) void persistUpdates(updates.filter(entry => entry.id !== u.id)); }}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
                      </div>
                    )}
                  </CardHeader>
                  <CardContent className="p-3 pt-0"><p className="text-sm whitespace-pre-wrap break-words">{u.text}</p></CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Investigations Tab */}
          <TabsContent value="investigations">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-sm">Investigations</CardTitle>
                <div className="flex gap-2">
                  {permissions.canWrite && (
                    <Button size="sm" variant="outline" onClick={() => setInvestigations([...investigations, { name: "", value: "", date: new Date().toISOString().split("T")[0], time: "" }])}>
                      <Plus className="h-3.5 w-3.5 mr-1" /> Add
                    </Button>
                  )}
                  {permissions.canWrite && investigations.length > 0 && (
                    <Button size="sm" onClick={() => saveSection("investigations", investigations)} disabled={saving}>
                      <Save className="h-3.5 w-3.5 mr-1" /> {saving ? "Saving…" : "Save"}
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {investigations.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4">No investigations recorded.</p>
                ) : (
                  <div className="space-y-2">
                    {investigations.map((row, i) => (
                      <div key={i} className="flex gap-2 items-center">
                        <Input className="w-24" placeholder="Date" type="date" value={row.date || ""} onChange={(e) => { const r = [...investigations]; r[i] = { ...r[i], date: e.target.value }; setInvestigations(r); }} />
                        <Input className="w-20" placeholder="Time" type="time" value={row.time || ""} onChange={(e) => { const r = [...investigations]; r[i] = { ...r[i], time: e.target.value }; setInvestigations(r); }} />
                        <Input className="w-28" placeholder="Test" value={row.name} onChange={(e) => { const r = [...investigations]; r[i] = { ...r[i], name: e.target.value }; setInvestigations(r); }} />
                        <Input className="flex-1" placeholder="Value / Trend" value={row.value} onChange={(e) => { const r = [...investigations]; r[i] = { ...r[i], value: e.target.value }; setInvestigations(r); }} />
                        {permissions.canWrite && (
                          <Button size="icon" variant="ghost" onClick={() => setInvestigations(investigations.filter((_, idx) => idx !== i))}>
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Microbiology Tab */}
          <TabsContent value="microbiology">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-sm">Microbiology</CardTitle>
                <div className="flex gap-2">
                  {permissions.canWrite && (
                    <Button size="sm" variant="outline" onClick={() => setMicrobiology([...microbiology, { date: new Date().toISOString().split("T")[0], time: "", specimen: "", organisms: "" }])}>
                      <Plus className="h-3.5 w-3.5 mr-1" /> Add Culture
                    </Button>
                  )}
                  {permissions.canWrite && microbiology.length > 0 && (
                    <Button size="sm" onClick={() => saveSection("microbiology", microbiology)} disabled={saving}>
                      <Save className="h-3.5 w-3.5 mr-1" /> {saving ? "Saving…" : "Save"}
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {microbiology.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4">No microbiology results recorded.</p>
                ) : (
                  <div className="space-y-3">
                    {microbiology.map((row, i) => (
                      <div key={i} className="border rounded-md p-3 space-y-2 relative">
                        {permissions.canWrite && (
                          <Button size="icon" variant="ghost" className="absolute top-2 right-2 h-6 w-6" onClick={() => setMicrobiology(microbiology.filter((_, idx) => idx !== i))}>
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        )}
                        <div className="grid grid-cols-3 gap-2">
                          <div className="space-y-1">
                            <Label className="text-xs">Date</Label>
                            <Input type="date" value={row.date} onChange={(e) => { const r = [...microbiology]; r[i] = { ...r[i], date: e.target.value }; setMicrobiology(r); }} />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Time</Label>
                            <Input type="time" value={row.time || ""} onChange={(e) => { const r = [...microbiology]; r[i] = { ...r[i], time: e.target.value }; setMicrobiology(r); }} />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Specimen</Label>
                            <Input placeholder="e.g. Wound MC&S" value={row.specimen} onChange={(e) => { const r = [...microbiology]; r[i] = { ...r[i], specimen: e.target.value }; setMicrobiology(r); }} />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Organisms &amp; Sensitivities</Label>
                          <Textarea rows={3} placeholder="E. coli (R) Amoxicillin, (S) Tazocin" value={row.organisms} onChange={(e) => { const r = [...microbiology]; r[i] = { ...r[i], organisms: e.target.value }; setMicrobiology(r); }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Radiology Tab */}
          <TabsContent value="radiology">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-sm">Radiology</CardTitle>
                <div className="flex gap-2">
                  {permissions.canWrite && (
                    <Button size="sm" variant="outline" onClick={() => setRadiology([...radiology, { date: new Date().toISOString().split("T")[0], time: "", type: "", result: "", status: "normal" }])}>
                      <Plus className="h-3.5 w-3.5 mr-1" /> Add
                    </Button>
                  )}
                  {permissions.canWrite && radiology.length > 0 && (
                    <Button size="sm" onClick={() => saveSection("radiology", radiology)} disabled={saving}>
                      <Save className="h-3.5 w-3.5 mr-1" /> {saving ? "Saving…" : "Save"}
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {radiology.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4">No radiology results recorded.</p>
                ) : (
                  <div className="space-y-3">
                    {radiology.map((row, i) => (
                      <div key={i} className="border rounded-md p-3 space-y-2 relative">
                        {permissions.canWrite && (
                          <Button size="icon" variant="ghost" className="absolute top-2 right-2 h-6 w-6" onClick={() => setRadiology(radiology.filter((_, idx) => idx !== i))}>
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        )}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <div className="space-y-1">
                            <Label className="text-xs">Date</Label>
                            <Input type="date" value={row.date} onChange={(e) => { const r = [...radiology]; r[i] = { ...r[i], date: e.target.value }; setRadiology(r); }} />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Time</Label>
                            <Input type="time" value={row.time || ""} onChange={(e) => { const r = [...radiology]; r[i] = { ...r[i], time: e.target.value }; setRadiology(r); }} />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Type</Label>
                            <Input placeholder="e.g. CT Abdomen" value={row.type} onChange={(e) => { const r = [...radiology]; r[i] = { ...r[i], type: e.target.value }; setRadiology(r); }} />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-xs">Status</Label>
                            <Input placeholder="normal / abnormal" value={row.status} onChange={(e) => { const r = [...radiology]; r[i] = { ...r[i], status: e.target.value }; setRadiology(r); }} />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Result</Label>
                          <Textarea rows={2} placeholder="Report findings…" value={row.result} onChange={(e) => { const r = [...radiology]; r[i] = { ...r[i], result: e.target.value }; setRadiology(r); }} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Antibiotics Tab */}
          <TabsContent value="antibiotics">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-sm">Antibiotic Timeline</CardTitle>
                <div className="flex gap-2">
                  {permissions.canWrite && (
                    <Button size="sm" variant="outline" onClick={() => setAntibiotics([...antibiotics, { antibiotic: "", start: "", end: "" }])}>
                      <Plus className="h-3.5 w-3.5 mr-1" /> Add
                    </Button>
                  )}
                  {permissions.canWrite && antibiotics.length > 0 && (
                    <Button size="sm" onClick={() => saveSection("antibiotic_timeline", antibiotics)} disabled={saving}>
                      <Save className="h-3.5 w-3.5 mr-1" /> {saving ? "Saving…" : "Save"}
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent>
                {antibiotics.length === 0 ? (
                  <p className="text-sm text-muted-foreground py-4">No antibiotics recorded.</p>
                ) : (
                  <div className="space-y-2">
                    {antibiotics.map((row, i) => (
                      <div key={i} className="flex gap-2 items-center">
                        <Input className="flex-1" placeholder="Antibiotic" value={row.antibiotic} onChange={(e) => { const r = [...antibiotics]; r[i] = { ...r[i], antibiotic: e.target.value }; setAntibiotics(r); }} />
                        <Input className="w-32" placeholder="Start" value={row.start} onChange={(e) => { const r = [...antibiotics]; r[i] = { ...r[i], start: e.target.value }; setAntibiotics(r); }} />
                        <Input className="w-32" placeholder="End / Ongoing" value={row.end} onChange={(e) => { const r = [...antibiotics]; r[i] = { ...r[i], end: e.target.value }; setAntibiotics(r); }} />
                        {permissions.canWrite && (
                          <Button size="icon" variant="ghost" onClick={() => setAntibiotics(antibiotics.filter((_, idx) => idx !== i))}>
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
      <Dialog open={updateDraft !== null} onOpenChange={open => { if (!open && !saving) setUpdateDraft(null); }}>
        <DialogContent className="max-w-xl max-h-[90dvh] overflow-y-auto" onInteractOutside={event => event.preventDefault()}>
          <DialogHeader>
            <DialogTitle>{updates.some(u => u.id === updateDraft?.id) ? "Edit Consult Update" : "Add Consult Update"}</DialogTitle>
            <DialogDescription>{consult.patient_name} {consult.patient_surname || ""}{consult.patient_id_number ? ` · ID: ${consult.patient_id_number}` : ""}</DialogDescription>
          </DialogHeader>
          {updateDraft && (
            <form onSubmit={event => { event.preventDefault(); void saveUpdate(); }} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1"><Label htmlFor="update-date">Date</Label><Input id="update-date" type="date" required disabled={saving} value={updateDraft.date} onChange={event => setUpdateDraft({ ...updateDraft, date: event.target.value })} /></div>
                <div className="space-y-1"><Label htmlFor="update-time">Time</Label><Input id="update-time" type="time" disabled={saving} value={updateDraft.time} onChange={event => setUpdateDraft({ ...updateDraft, time: event.target.value })} /></div>
              </div>
              <div className="space-y-1"><Label htmlFor="update-text">Clinical update</Label><Textarea id="update-text" rows={7} autoFocus required disabled={saving} placeholder="Write your update here…" value={updateDraft.text} onChange={event => setUpdateDraft({ ...updateDraft, text: event.target.value })} /></div>
              <DialogFooter className="gap-2">
                <Button type="button" variant="outline" disabled={saving} onClick={() => setUpdateDraft(null)}>Cancel</Button>
                <Button type="submit" disabled={saving || !updateDraft.text.trim() || !updateDraft.date}><Save className="mr-1 h-3.5 w-3.5" />{saving ? "Saving…" : "Save Update"}</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
