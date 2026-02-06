import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Cross, Home } from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";
import BloodResultsTab from "@/components/patient/BloodResultsTab";
import NotesTab from "@/components/patient/NotesTab";
import PhotosTab from "@/components/patient/PhotosTab";

type Patient = Tables<"patients">;

export default function PatientDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [patient, setPatient] = useState<Patient | null>(null);

  useEffect(() => {
    if (!id) return;
    supabase.from("patients").select("*").eq("id", id).single()
      .then(({ data, error }) => {
        if (error) { toast.error("Patient not found"); navigate("/"); }
        else setPatient(data);
      });
  }, [id]);

  if (!patient) return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading...</div>;

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-10 border-b border-border bg-card/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <Cross className="h-6 w-6 text-primary" />
          <h1 className="text-xl font-bold tracking-tight">IDBase</h1>
          <Button variant="ghost" size="icon" onClick={() => navigate("/")} className="ml-1">
            <Home className="h-4 w-4" />
          </Button>
          <div className="ml-auto">
            <p className="text-sm font-medium">{patient.name} {patient.surname || ""}</p>
            <p className="text-xs text-muted-foreground">
              {patient.medical_record_number && `ID: ${patient.medical_record_number}`}
              {patient.date_of_birth && ` · DOB: ${patient.date_of_birth}`}
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl p-4">
        <Tabs defaultValue="blood" className="w-full">
          <TabsList className="mb-4">
            <TabsTrigger value="blood">Blood Results</TabsTrigger>
            <TabsTrigger value="notes">Notes</TabsTrigger>
            <TabsTrigger value="photos">Photos</TabsTrigger>
          </TabsList>
          <TabsContent value="blood">
            <BloodResultsTab patientId={patient.id} />
          </TabsContent>
          <TabsContent value="notes">
            <NotesTab patientId={patient.id} />
          </TabsContent>
          <TabsContent value="photos">
            <PhotosTab patientId={patient.id} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
