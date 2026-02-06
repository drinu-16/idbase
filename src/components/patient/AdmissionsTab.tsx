import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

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

  if (loading) return <p className="text-sm text-muted-foreground py-4">Loading...</p>;

  if (admissions.length === 0) {
    return <p className="text-sm text-muted-foreground py-4">No admission records yet.</p>;
  }

  return (
    <div className="space-y-3">
      {admissions.map((a, i) => (
        <Card key={a.id}>
          <CardContent className="py-4 px-5">
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-sm font-semibold">
                Admission {admissions.length - i}
              </h4>
              <Badge variant="outline">{a.discharge_type || "—"}</Badge>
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
              <div className="col-span-2">
                <span className="text-muted-foreground">Diagnosis: </span>
                {a.diagnosis || "—"}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
