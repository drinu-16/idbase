import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Droplets, Plus, Search, LogOut, ListTodo, ArrowUpRight, ArrowDownRight, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";

type Patient = Tables<"patients">;

interface PatientWithResults extends Patient {
  bloodSummary: { test_name: string; first: number | null; latest: number | null }[];
}

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [patients, setPatients] = useState<PatientWithResults[]>([]);
  const [search, setSearch] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDob, setNewDob] = useState("");
  const [newMrn, setNewMrn] = useState("");
  const [loading, setLoading] = useState(true);

  const fetchPatients = async () => {
    const { data: patientsData, error } = await supabase
      .from("patients")
      .select("*")
      .order("name");

    if (error) { toast.error(error.message); return; }

    // Fetch blood results summary for each patient
    const enriched: PatientWithResults[] = await Promise.all(
      (patientsData || []).map(async (p) => {
        const { data: results } = await supabase
          .from("blood_results")
          .select("test_name, result_value, collected_at")
          .eq("patient_id", p.id)
          .order("collected_at", { ascending: true });

        const grouped: Record<string, { first: number | null; latest: number | null }> = {};
        (results || []).forEach((r) => {
          if (!grouped[r.test_name]) {
            grouped[r.test_name] = { first: r.result_value, latest: r.result_value };
          } else {
            grouped[r.test_name].latest = r.result_value;
          }
        });

        return {
          ...p,
          bloodSummary: Object.entries(grouped).map(([test_name, vals]) => ({
            test_name,
            ...vals,
          })),
        };
      })
    );

    setPatients(enriched);
    setLoading(false);
  };

  useEffect(() => { fetchPatients(); }, []);

  const addPatient = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("patients").insert({
      name: newName,
      date_of_birth: newDob || null,
      medical_record_number: newMrn || null,
      created_by: user?.id,
    });
    if (error) toast.error(error.message);
    else {
      toast.success("Patient added");
      setAddOpen(false);
      setNewName(""); setNewDob(""); setNewMrn("");
      fetchPatients();
    }
  };

  const filtered = patients.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.medical_record_number?.toLowerCase().includes(search.toLowerCase())
  );

  const getTrendIcon = (first: number | null, latest: number | null) => {
    if (first === null || latest === null) return <ArrowRight className="h-3 w-3 text-muted-foreground" />;
    if (latest > first) return <ArrowUpRight className="h-3 w-3 text-destructive" />;
    if (latest < first) return <ArrowDownRight className="h-3 w-3 text-success" />;
    return <ArrowRight className="h-3 w-3 text-muted-foreground" />;
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-10 border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <Droplets className="h-6 w-6 text-primary" />
            <h1 className="text-xl font-bold tracking-tight">BloodTrack</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => navigate("/tasks")}>
              <ListTodo className="mr-1 h-4 w-4" /> Tasks
            </Button>
            <Button variant="ghost" size="icon" onClick={signOut}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl p-4">
        {/* Search + Add */}
        <div className="mb-6 flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search patients..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="mr-1 h-4 w-4" /> Add Patient</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Patient</DialogTitle>
              </DialogHeader>
              <form onSubmit={addPatient} className="space-y-4">
                <Input placeholder="Patient name" value={newName} onChange={(e) => setNewName(e.target.value)} required />
                <Input type="date" placeholder="Date of birth" value={newDob} onChange={(e) => setNewDob(e.target.value)} />
                <Input placeholder="Medical record number" value={newMrn} onChange={(e) => setNewMrn(e.target.value)} />
                <Button type="submit" className="w-full">Add Patient</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Patient List */}
        {loading ? (
          <div className="text-center text-muted-foreground py-12">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center text-muted-foreground py-12">
            {patients.length === 0 ? "No patients yet. Add your first patient." : "No patients match your search."}
          </div>
        ) : (
          <div className="grid gap-3">
            {filtered.map((patient) => (
              <Card
                key={patient.id}
                className="cursor-pointer transition-colors hover:bg-secondary/50"
                onClick={() => navigate(`/patient/${patient.id}`)}
              >
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-semibold">{patient.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {patient.medical_record_number && `MRN: ${patient.medical_record_number}`}
                      {patient.date_of_birth && ` · DOB: ${patient.date_of_birth}`}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs">
                    {patient.bloodSummary.slice(0, 3).map((b) => (
                      <span key={b.test_name} className="flex items-center gap-1 rounded-md bg-secondary px-2 py-1">
                        <span className="text-muted-foreground">{b.test_name}:</span>
                        <span>{b.first}</span>
                        {getTrendIcon(b.first, b.latest)}
                        <span className="font-medium">{b.latest}</span>
                      </span>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
