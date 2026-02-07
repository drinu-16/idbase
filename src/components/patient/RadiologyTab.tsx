import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

interface RadiologyResult {
  id: string;
  investigation_type: string;
  date_performed: string | null;
  result: string;
  reporting_doctor: string | null;
  status: string;
  addendum: string | null;
  created_at: string;
}

export default function RadiologyTab({ patientId }: { patientId: string }) {
  const [results, setResults] = useState<RadiologyResult[]>([]);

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

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("radiology_results" as any).delete().eq("id", id);
    if (error) toast.error(error.message);
    else fetchResults();
  };

  if (results.length === 0) {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-muted-foreground text-sm">No radiology results yet. Use Scan Results to extract radiology reports.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-2">
      {results.map((r) => (
        <Card key={r.id} className="group">
          <CardContent className="p-4 flex items-start gap-4">
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-sm">{r.investigation_type}</span>
                {r.date_performed && (
                  <span className="text-xs text-muted-foreground">{r.date_performed}</span>
                )}
                <Badge
                  variant={r.status === "abnormal" ? "destructive" : "outline"}
                  className="text-xs capitalize"
                >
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
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
              onClick={() => handleDelete(r.id)}
            >
              <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
