import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ArrowUpRight, ArrowDownRight, ArrowRight, ChevronDown } from "lucide-react";
import { format } from "date-fns";
import type { Tables } from "@/integrations/supabase/types";

type BloodResult = Tables<"blood_results">;

interface GroupedResult {
  test_name: string;
  unit: string | null;
  first: number | null;
  latest: number | null;
  history: { value: number | null; date: string }[];
}

export default function BloodResultsTab({ patientId }: { patientId: string }) {
  const [grouped, setGrouped] = useState<GroupedResult[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("blood_results")
      .select("*")
      .eq("patient_id", patientId)
      .order("collected_at", { ascending: true })
      .then(({ data }) => {
        const map: Record<string, GroupedResult> = {};
        (data || []).forEach((r) => {
          if (!map[r.test_name]) {
            map[r.test_name] = {
              test_name: r.test_name,
              unit: r.unit,
              first: r.result_value,
              latest: r.result_value,
              history: [],
            };
          } else {
            map[r.test_name].latest = r.result_value;
          }
          map[r.test_name].history.push({
            value: r.result_value,
            date: r.collected_at,
          });
        });
        setGrouped(Object.values(map));
        setLoading(false);
      });
  }, [patientId]);

  const getTrend = (first: number | null, latest: number | null) => {
    if (first === null || latest === null) return { icon: <ArrowRight className="h-4 w-4" />, color: "text-muted-foreground" };
    if (latest > first) return { icon: <ArrowUpRight className="h-4 w-4" />, color: "text-destructive" };
    if (latest < first) return { icon: <ArrowDownRight className="h-4 w-4" />, color: "text-success" };
    return { icon: <ArrowRight className="h-4 w-4" />, color: "text-muted-foreground" };
  };

  if (loading) return <p className="text-muted-foreground">Loading results...</p>;
  if (grouped.length === 0) return <p className="text-muted-foreground">No blood results yet. Results will appear once synced from your spreadsheet.</p>;

  return (
    <div className="space-y-2">
      {grouped.map((g) => {
        const trend = getTrend(g.first, g.latest);
        return (
          <Collapsible key={g.test_name}>
            <Card>
              <CollapsibleTrigger asChild>
                <CardContent className="flex cursor-pointer items-center justify-between p-4">
                  <span className="font-medium">{g.test_name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">{g.first}{g.unit && ` ${g.unit}`}</span>
                    <span className={trend.color}>{trend.icon}</span>
                    <span className="font-semibold">{g.latest}{g.unit && ` ${g.unit}`}</span>
                    <ChevronDown className="ml-2 h-4 w-4 text-muted-foreground" />
                  </div>
                </CardContent>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <div className="border-t border-border px-4 py-3">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-muted-foreground">
                        <th className="text-left font-medium pb-1">Date</th>
                        <th className="text-right font-medium pb-1">Value</th>
                      </tr>
                    </thead>
                    <tbody>
                      {g.history.map((h, i) => (
                        <tr key={i} className="border-t border-border/50">
                          <td className="py-1">{format(new Date(h.date), "MMM d, yyyy")}</td>
                          <td className="text-right py-1">{h.value}{g.unit && ` ${g.unit}`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CollapsibleContent>
            </Card>
          </Collapsible>
        );
      })}
    </div>
  );
}
