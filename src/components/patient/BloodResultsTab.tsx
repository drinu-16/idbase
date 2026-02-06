import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ArrowUpRight, ArrowDownRight, ArrowRight, ChevronDown, Plus, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";

type BloodResult = Tables<"blood_results">;

interface GroupedResult {
  test_name: string;
  unit: string | null;
  first: number | null;
  latest: number | null;
  history: { id: string; value: number | null; date: string }[];
}

export default function BloodResultsTab({ patientId }: { patientId: string }) {
  const [grouped, setGrouped] = useState<GroupedResult[]>([]);
  const [loading, setLoading] = useState(true);

  // Add dialog state
  const [open, setOpen] = useState(false);
  const [testName, setTestName] = useState("");
  const [resultValue, setResultValue] = useState("");
  const [unit, setUnit] = useState("");
  const [collectedAt, setCollectedAt] = useState("");

  const fetchResults = () => {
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
            id: r.id,
            value: r.result_value,
            date: r.collected_at,
          });
        });
        setGrouped(Object.values(map));
        setLoading(false);
      });
  };

  useEffect(() => { fetchResults(); }, [patientId]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("blood_results").insert({
      patient_id: patientId,
      test_name: testName,
      result_value: resultValue ? parseFloat(resultValue) : null,
      unit: unit || null,
      collected_at: collectedAt || new Date().toISOString(),
    });
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Result added");
      setOpen(false);
      setTestName(""); setResultValue(""); setUnit(""); setCollectedAt("");
      fetchResults();
    }
  };

  const deleteResult = async (id: string) => {
    const { error } = await supabase.from("blood_results").delete().eq("id", id);
    if (error) toast.error(error.message);
    else fetchResults();
  };

  const getTrend = (first: number | null, latest: number | null) => {
    if (first === null || latest === null) return { icon: <ArrowRight className="h-4 w-4" />, color: "text-muted-foreground" };
    if (latest > first) return { icon: <ArrowUpRight className="h-4 w-4" />, color: "text-destructive" };
    if (latest < first) return { icon: <ArrowDownRight className="h-4 w-4" />, color: "text-success" };
    return { icon: <ArrowRight className="h-4 w-4" />, color: "text-muted-foreground" };
  };

  if (loading) return <p className="text-muted-foreground">Loading results...</p>;

  return (
    <div className="space-y-3">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button size="sm" variant="outline">
            <Plus className="mr-1 h-4 w-4" /> Add
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Investigation Result</DialogTitle></DialogHeader>
          <form onSubmit={handleAdd} className="space-y-4">
            <div className="space-y-1">
              <Label>Test Name *</Label>
              <Input value={testName} onChange={(e) => setTestName(e.target.value)} required placeholder="e.g. HbA1c, CRP, WBC" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Value</Label>
                <Input type="number" step="any" value={resultValue} onChange={(e) => setResultValue(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Unit</Label>
                <Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="e.g. mmol/L" />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Collected Date</Label>
              <Input type="datetime-local" value={collectedAt} onChange={(e) => setCollectedAt(e.target.value)} />
            </div>
            <Button type="submit" className="w-full">Add Result</Button>
          </form>
        </DialogContent>
      </Dialog>

      {grouped.length === 0 ? (
        <p className="text-muted-foreground">No investigation results yet.</p>
      ) : (
        grouped.map((g) => {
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
                          <th className="w-8"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {g.history.map((h) => (
                          <tr key={h.id} className="border-t border-border/50">
                            <td className="py-1">{format(new Date(h.date), "MMM d, yyyy")}</td>
                            <td className="text-right py-1">{h.value}{g.unit && ` ${g.unit}`}</td>
                            <td className="py-1 text-right">
                              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => deleteResult(h.id)}>
                                <Trash2 className="h-3 w-3 text-muted-foreground" />
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CollapsibleContent>
              </Card>
            </Collapsible>
          );
        })
      )}
    </div>
  );
}
