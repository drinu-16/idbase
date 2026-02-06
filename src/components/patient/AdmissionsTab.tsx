import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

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

function isOver3Months(discharged: string | null): boolean {
  if (!discharged) return false;
  const threeMonthsMs = 90 * 24 * 60 * 60 * 1000;
  return Date.now() - new Date(discharged).getTime() > threeMonthsMs;
}

export default function AdmissionsTab({ patientId }: Props) {
  const [admissions, setAdmissions] = useState<Admission[]>([]);
  const [loading, setLoading] = useState(true);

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

  if (admissions.length === 0) {
    return <p className="text-sm text-muted-foreground py-4">No admission records yet.</p>;
  }

  // Group: recent (< 3 months) vs older (>= 3 months)
  const recent = admissions.filter((a) => !isOver3Months(a.discharged_at));
  const older = admissions.filter((a) => isOver3Months(a.discharged_at));

  const renderCard = (a: Admission, idx: number, total: number) => {
    const los = getLOS(a.admitted_at, a.discharged_at);
    const isDAMA = a.discharge_type === "DAMA";
    const over3 = isOver3Months(a.discharged_at);

    return (
      <Card key={a.id} className={over3 ? "opacity-70 border-dashed" : ""}>
        <CardContent className="py-4 px-5">
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-sm font-semibold">
              {a.diagnosis || "Admission"}
            </h4>
            <div className="flex items-center gap-2">
              {los != null && (
                <Badge variant="secondary">{los}d stay</Badge>
              )}
              <Badge
                variant="outline"
                className={isDAMA ? "border-destructive text-destructive" : ""}
              >
                {a.discharge_type || "—"}
              </Badge>
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 text-muted-foreground hover:text-destructive"
                onClick={() => handleDelete(a.id)}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm">
            <div>
              <span className="text-muted-foreground">Admitted: </span>
              {a.admitted_at || "—"}
            </div>
            <div>
              <span className="text-muted-foreground">Discharged: </span>
              {a.discharged_at ? new Date(a.discharged_at).toLocaleDateString() : "—"}
            </div>
            <div>
              <span className="text-muted-foreground">Ward: </span>
              {a.ward || "—"}
            </div>
            <div>
              <span className="text-muted-foreground">Bed: </span>
              {a.bed || "—"}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-4">
      {recent.length > 0 && (
        <div className="space-y-3">
          {recent.map((a, i) => renderCard(a, i, recent.length))}
        </div>
      )}
      {older.length > 0 && (
        <>
          <div className="flex items-center gap-3 pt-2">
            <Separator className="flex-1" />
            <span className="text-xs text-muted-foreground whitespace-nowrap">Over 3 months ago</span>
            <Separator className="flex-1" />
          </div>
          <div className="space-y-3">
            {older.map((a, i) => renderCard(a, i, older.length))}
          </div>
        </>
      )}
    </div>
  );
}
