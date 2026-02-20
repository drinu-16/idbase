import { useEffect, useState, useRef, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Trash2, Plus, ImagePlus, X } from "lucide-react";
import { toast } from "sonner";
import InvestigationToolbar from "@/components/patient/InvestigationToolbar";

interface RadiologyResult {
  id: string;
  investigation_type: string;
  date_performed: string | null;
  time_performed: string | null;
  result: string;
  reporting_doctor: string | null;
  status: string;
  addendum: string | null;
  image_path: string | null;
  created_at: string;
}

const SORT_OPTIONS = [
  { value: "date-desc", label: "Newest first" },
  { value: "date-asc", label: "Oldest first" },
  { value: "alpha", label: "A → Z" },
  { value: "alpha-desc", label: "Z → A" },
];

export default function RadiologyTab({ patientId }: { patientId: string }) {
  const { user } = useAuth();
  const [results, setResults] = useState<RadiologyResult[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [expandedImage, setExpandedImage] = useState<string | null>(null);
  const imageRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Toolbar state
  const [search, setSearch] = useState("");
  const [selectedFilters, setSelectedFilters] = useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = useState("date-desc");
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);

  // Form state
  const [formType, setFormType] = useState("");
  const [formDate, setFormDate] = useState("");
  const [formTime, setFormTime] = useState("");
  const [formResult, setFormResult] = useState("");
  const [formDoctor, setFormDoctor] = useState("");
  const [formStatus, setFormStatus] = useState("normal");
  const [saving, setSaving] = useState(false);

  const fetchResults = async () => {
    const { data, error } = await supabase
      .from("radiology_results" as any)
      .select("*")
      .eq("patient_id", patientId)
      .order("date_performed", { ascending: false, nullsFirst: false });
    if (error) { toast.error(error.message); return; }
    setResults((data as any) || []);
  };

  useEffect(() => { fetchResults(); }, [patientId]);

  const filterItems = useMemo(() => {
    const types = new Set(results.map((r) => r.investigation_type));
    return Array.from(types).sort();
  }, [results]);

  const filteredResults = useMemo(() => {
    let filtered = results;
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter((r) =>
        r.investigation_type.toLowerCase().includes(q) ||
        r.result.toLowerCase().includes(q) ||
        r.reporting_doctor?.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q)
      );
    }
    if (selectedFilters.size > 0) {
      filtered = filtered.filter((r) => selectedFilters.has(r.investigation_type));
    }
    const sorted = [...filtered];
    switch (sortBy) {
      case "date-asc": sorted.sort((a, b) => (a.date_performed || "").localeCompare(b.date_performed || "")); break;
      case "date-desc": sorted.sort((a, b) => (b.date_performed || "").localeCompare(a.date_performed || "")); break;
      case "alpha": sorted.sort((a, b) => a.investigation_type.localeCompare(b.investigation_type)); break;
      case "alpha-desc": sorted.sort((a, b) => b.investigation_type.localeCompare(a.investigation_type)); break;
    }
    return sorted;
  }, [results, search, selectedFilters, sortBy]);

  const toggleFilter = (name: string) => {
    setSelectedFilters((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name); else next.add(name);
      return next;
    });
  };

  const resetForm = () => {
    setFormType(""); setFormDate(""); setFormTime(""); setFormResult(""); setFormDoctor(""); setFormStatus("normal");
  };

  const handleAdd = async () => {
    if (!formType.trim()) { toast.error("Investigation type is required"); return; }
    setSaving(true);
    const { error } = await supabase.from("radiology_results" as any).insert({
      patient_id: patientId,
      investigation_type: formType.trim(),
      date_performed: formDate || null,
      time_performed: formTime || null,
      result: formResult.trim(),
      reporting_doctor: formDoctor.trim() || null,
      status: formStatus,
      created_by: user?.id,
    });
    if (error) toast.error(error.message);
    else { toast.success("Radiology result added"); resetForm(); setShowForm(false); fetchResults(); }
    setSaving(false);
  };

  const handleDelete = async (id: string) => {
    const r = results.find((x) => x.id === id);
    if (r?.image_path) {
      await supabase.storage.from("patient-photos").remove([r.image_path]);
    }
    const { error } = await supabase.from("radiology_results" as any).delete().eq("id", id);
    if (error) toast.error(error.message);
    else fetchResults();
  };

  const handleImageUpload = async (resultId: string, file: File) => {
    const path = `radiology/${patientId}/${resultId}-${Date.now()}-${file.name}`;
    const { error: uploadError } = await supabase.storage.from("patient-photos").upload(path, file);
    if (uploadError) { toast.error(uploadError.message); return; }
    const { error: dbError } = await supabase
      .from("radiology_results" as any)
      .update({ image_path: path })
      .eq("id", resultId);
    if (dbError) toast.error(dbError.message);
    else { toast.success("Image attached"); fetchResults(); }
  };

  const handleRemoveImage = async (r: RadiologyResult) => {
    if (!r.image_path) return;
    await supabase.storage.from("patient-photos").remove([r.image_path]);
    await supabase.from("radiology_results" as any).update({ image_path: null }).eq("id", r.id);
    fetchResults();
  };

  const getImageUrl = (path: string) => {
    const { data } = supabase.storage.from("patient-photos").getPublicUrl(path);
    return data.publicUrl;
  };

  return (
    <div className="space-y-3">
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
        groupStoragePrefix="radiology"
        activeGroupId={activeGroupId}
        onActiveGroupChange={setActiveGroupId}
        onApplyGroup={setSelectedFilters}
        searchPlaceholder="Search radiology..."
      />

      <div>
        <Button size="sm" onClick={() => setShowForm(!showForm)}>
          <Plus className="mr-1 h-4 w-4" /> Add Radiology Result
        </Button>
      </div>

      {showForm && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground">Investigation Type *</label>
                <Input value={formType} onChange={(e) => setFormType(e.target.value)} placeholder="e.g. Chest X-Ray, CT Head, MRI Brain" className="mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Date Performed</label>
                <Input type="date" value={formDate} onChange={(e) => setFormDate(e.target.value)} className="mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Time <span className="text-muted-foreground font-normal">(optional)</span></label>
                <Input type="time" value={formTime} onChange={(e) => setFormTime(e.target.value)} className="mt-1" />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-medium text-muted-foreground">Result / Findings</label>
                <Textarea value={formResult} onChange={(e) => setFormResult(e.target.value)} placeholder="Findings and conclusions..." className="mt-1" rows={3} />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Reporting Doctor</label>
                <Input value={formDoctor} onChange={(e) => setFormDoctor(e.target.value)} placeholder="e.g. Dr Smith" className="mt-1" />
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground">Status</label>
                <Select value={formStatus} onValueChange={setFormStatus}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="normal">Normal</SelectItem>
                    <SelectItem value="abnormal">Abnormal</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" size="sm" onClick={() => { resetForm(); setShowForm(false); }}>Cancel</Button>
              <Button size="sm" onClick={handleAdd} disabled={saving}>{saving ? "Saving..." : "Add"}</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {filteredResults.length === 0 && !showForm && (
        <Card>
          <CardContent className="p-6">
            <p className="text-muted-foreground text-sm">No radiology results found.</p>
          </CardContent>
        </Card>
      )}

      {filteredResults.map((r) => (
        <Card key={r.id} className="group">
          <CardContent className="p-4 flex items-start gap-4">
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-sm">{r.investigation_type}</span>
                {r.date_performed && (
                  <span className="text-xs text-muted-foreground">
                    {r.date_performed}
                    {r.time_performed && <span className="ml-1">{r.time_performed}</span>}
                  </span>
                )}
                <Badge variant={r.status === "abnormal" ? "destructive" : "outline"} className="text-xs capitalize">
                  {r.status}
                </Badge>
              </div>
              <p className="text-sm text-foreground whitespace-pre-wrap">{r.result}</p>
              {r.reporting_doctor && (
                <p className="text-xs text-muted-foreground">Reported by: {r.reporting_doctor}</p>
              )}
              {r.addendum && (
                <div className="mt-2 rounded border border-yellow-500/30 bg-yellow-500/5 p-2">
                  <p className="text-xs font-medium text-yellow-700 dark:text-yellow-400">Addendum</p>
                  <p className="text-sm text-foreground whitespace-pre-wrap">{r.addendum}</p>
                </div>
              )}
            </div>
            {r.image_path && (
              <div className="relative shrink-0">
                <img
                  src={getImageUrl(r.image_path)}
                  alt={r.investigation_type}
                  className="h-16 w-16 rounded object-cover cursor-pointer border border-border hover:opacity-80 transition-opacity"
                  onClick={() => setExpandedImage(getImageUrl(r.image_path!))}
                />
                <button
                  className="absolute -top-1.5 -right-1.5 h-5 w-5 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={() => handleRemoveImage(r)}
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
            <div className="flex flex-col gap-1 shrink-0">
              {!r.image_path && (
                <>
                  <input
                    ref={(el) => { imageRefs.current[r.id] = el; }}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleImageUpload(r.id, file);
                      e.target.value = "";
                    }}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => imageRefs.current[r.id]?.click()}
                    title="Attach image"
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-muted-foreground" />
                  </Button>
                </>
              )}
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={() => handleDelete(r.id)}
              >
                <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}

      <Dialog open={!!expandedImage} onOpenChange={() => setExpandedImage(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] p-2">
          <DialogHeader>
            <DialogTitle className="sr-only">Radiology Image</DialogTitle>
          </DialogHeader>
          {expandedImage && (
            <img src={expandedImage} alt="Radiology" className="w-full h-auto max-h-[80vh] object-contain rounded" />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
