import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import InvestigationToolbar from "@/components/patient/InvestigationToolbar";

interface Admission {
  id: string;
  admitted_at: string | null;
  discharged_at: string | null;
  discharge_type: string | null;
  ward: string | null;
  bed: string | null;
  diagnosis: string | null;
}

interface Props {
  patientId: string;
}

function getLOS(admitted: string | null, discharged: string | null): number | null {
  if (!admitted || !discharged) return null;
  const diff = new Date(discharged).getTime() - new Date(admitted).getTime();
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
}

const SORT_OPTIONS = [
  { value: "date-desc", label: "Newest first" },
  { value: "date-asc", label: "Oldest first" },
  { value: "alpha", label: "Ward A → Z" },
];

export default function AdmissionsTab({ patientId }: Props) {
  const [admissions, setAdmissions] = useState<Admission[]>([]);
  const [loading, setLoading] = useState(true);

  // Toolbar state
  const [search, setSearch] = useState("");
  const [selectedFilters, setSelectedFilters] = useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = useState("date-desc");
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);

  useEffect(() => {
    const fetch = async () => {
      setLoading(true);
      const { data } = await supabase
        .from("admissions")
        .select("*")
        .eq("patient_id", patientId)
        .order("admitted_at", { ascending: false });
      setAdmissions(data || []);
      setLoading(false);
    };
    fetch();
  }, [patientId]);

  const filterItems = useMemo(() => {
    const wards = new Set(admissions.map((a) => a.ward || "Unknown").filter(Boolean));
    return Array.from(wards).sort();
  }, [admissions]);

  const filteredAdmissions = useMemo(() => {
    let filtered = admissions;
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter((a) =>
        (a.diagnosis || "").toLowerCase().includes(q) ||
        (a.ward || "").toLowerCase().includes(q) ||
        (a.bed || "").toLowerCase().includes(q) ||
        (a.discharge_type || "").toLowerCase().includes(q)
      );
    }
    if (selectedFilters.size > 0) {
      filtered = filtered.filter((a) => selectedFilters.has(a.ward || "Unknown"));
    }
    const sorted = [...filtered];
    switch (sortBy) {
      case "date-asc": sorted.sort((a, b) => (a.admitted_at || "").localeCompare(b.admitted_at || "")); break;
      case "date-desc": sorted.sort((a, b) => (b.admitted_at || "").localeCompare(a.admitted_at || "")); break;
      case "alpha": sorted.sort((a, b) => (a.ward || "").localeCompare(b.ward || "")); break;
    }
    return sorted;
  }, [admissions, search, selectedFilters, sortBy]);

  const toggleFilter = (name: string) => {
    setSelectedFilters((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name); else next.add(name);
      return next;
    });
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("admissions").delete().eq("id", id);
    if (error) {
      toast.error(error.message);
    } else {
      setAdmissions((prev) => prev.filter((a) => a.id !== id));
      toast.success("Admission log deleted");
    }
  };

  if (loading) return <p className="text-sm text-muted-foreground py-4">Loading...</p>;

  const renderCard = (a: Admission) => {
    const los = getLOS(a.admitted_at, a.discharged_at);
    const isDAMA = a.discharge_type === "DAMA";

    return (
      <Card key={a.id}>
        <CardContent className="py-4 px-5">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-sm font-semibold">{a.diagnosis || "Admission"}</h4>
            <div className="flex items-center gap-2">
              {los != null && <Badge variant="secondary">{los}d stay</Badge>}
              <Badge variant="outline" className={isDAMA ? "border-destructive text-destructive" : ""}>
                {a.discharge_type || "—"}
              </Badge>
              <Button size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground hover:text-destructive" onClick={() => handleDelete(a.id)}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
            <div><span className="text-muted-foreground">Admitted: </span>{a.admitted_at || "—"}</div>
            <div><span className="text-muted-foreground">Discharged: </span>{a.discharged_at ? new Date(a.discharged_at).toLocaleDateString() : "—"}</div>
            <div><span className="text-muted-foreground">Ward: </span>{a.ward || "—"}</div>
            <div><span className="text-muted-foreground">Bed: </span>{a.bed || "—"}</div>
          </div>
        </CardContent>
      </Card>
    );
  };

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
        groupStoragePrefix="admissions"
        activeGroupId={activeGroupId}
        onActiveGroupChange={setActiveGroupId}
        onApplyGroup={setSelectedFilters}
        searchPlaceholder="Search admissions..."
      />

      {filteredAdmissions.length === 0 ? (
        <p className="text-sm text-muted-foreground py-4">No admission records found.</p>
      ) : (
        <div className="space-y-3">
          {filteredAdmissions.map((a) => renderCard(a))}
        </div>
      )}
    </div>
  );
}
