import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useTeams } from "@/hooks/useTeams";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowLeft, Archive, Search } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Patient = Tables<"patients">;

export default function DischargeArchivePage() {
  const navigate = useNavigate();
  const { teams, selectedTeamId, setSelectedTeamId, loading: teamsLoading } = useTeams();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const fetchDischarged = async () => {
    if (!selectedTeamId) return;
    setLoading(true);
    const { data } = await supabase
      .from("patients")
      .select("*")
      .eq("team_id", selectedTeamId)
      .not("discharged_at", "is", null)
      .order("discharged_at", { ascending: false });
    setPatients(data || []);
    setLoading(false);
  };

  useEffect(() => {
    if (selectedTeamId) fetchDischarged();
  }, [selectedTeamId]);

  const filtered = patients.filter((p) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      p.name?.toLowerCase().includes(q) ||
      p.surname?.toLowerCase().includes(q) ||
      p.medical_record_number?.toLowerCase().includes(q) ||
      p.discharge_type?.toLowerCase().includes(q) ||
      p.diagnosis?.toLowerCase().includes(q)
    );
  });

  if (teamsLoading) {
    return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <Archive className="h-5 w-5 text-primary" />
            <h1 className="text-xl font-bold tracking-tight">Discharge Archive</h1>
          </div>
          <Select value={selectedTeamId || ""} onValueChange={setSelectedTeamId}>
            <SelectTrigger className="w-44 h-9">
              <SelectValue placeholder="Select team" />
            </SelectTrigger>
            <SelectContent>
              {teams.map((t) => (
                <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </header>

      <main className="mx-auto max-w-6xl p-4 space-y-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search discharged patients..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        {loading ? (
          <div className="text-center text-muted-foreground py-12">Loading...</div>
        ) : filtered.length === 0 ? (
          <Card>
            <CardContent className="py-8">
              <p className="text-sm text-muted-foreground text-center">
                {search ? "No matching discharged patients." : "No discharged patients yet."}
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Surname</TableHead>
                      <TableHead>ID</TableHead>
                      <TableHead>Diagnosis</TableHead>
                      <TableHead>Discharge Type</TableHead>
                      <TableHead>Discharged On</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((p) => (
                      <TableRow
                        key={p.id}
                        className="cursor-pointer hover:bg-secondary/50"
                        onClick={() => navigate(`/patient/${p.id}`)}
                      >
                        <TableCell className="font-medium">{p.name}</TableCell>
                        <TableCell>{p.surname || "—"}</TableCell>
                        <TableCell className="text-muted-foreground">{p.medical_record_number || "—"}</TableCell>
                        <TableCell>{p.diagnosis || "—"}</TableCell>
                        <TableCell><Badge variant="outline">{p.discharge_type || "—"}</Badge></TableCell>
                        <TableCell className="text-muted-foreground">
                          {p.discharged_at ? new Date(p.discharged_at).toLocaleDateString() : "—"}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
