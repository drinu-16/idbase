import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Cross, Home, Pencil } from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";
import BloodResultsTab from "@/components/patient/BloodResultsTab";
import NotesTab from "@/components/patient/NotesTab";
import PhotosTab from "@/components/patient/PhotosTab";
import EditPatientDialog from "@/components/dashboard/EditPatientDialog";
import DischargePatientDialog from "@/components/dashboard/DischargePatientDialog";

type Patient = Tables<"patients">;

export default function PatientDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [patient, setPatient] = useState<Patient | null>(null);

  const fetchPatient = () => {
    if (!id) return;
    supabase.from("patients").select("*").eq("id", id).single()
      .then(({ data, error }) => {
        if (error) { toast.error("Patient not found"); navigate("/"); }
        else setPatient(data);
      });
  };

  useEffect(() => {
    fetchPatient();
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
          <div className="ml-auto flex items-center gap-4 text-sm">
            <EditPatientDialog
              patient={patient}
              onUpdated={fetchPatient}
              trigger={
                <Button size="sm" variant="outline">
                  <Pencil className="mr-1 h-3.5 w-3.5" /> Edit
                </Button>
              }
            />
            {!patient.discharged_at && (
              <DischargePatientDialog
                patientId={patient.id}
                patientName={`${patient.name} ${patient.surname || ""}`.trim()}
              />
            )}
            {patient.discharged_at && (
              <Button
                size="sm"
                className="bg-green-600 hover:bg-green-700 text-white"
                onClick={async () => {
                  const today = new Date().toISOString().split("T")[0];
                  const { error } = await supabase
                    .from("patients")
                    .update({
                      discharged_at: null,
                      discharge_type: null,
                      date_of_admission: today,
                      ward: null,
                      bed: "",
                    })
                    .eq("id", patient.id);
                  if (error) {
                    toast.error(error.message);
                  } else {
                    toast.success(`${patient.name} re-admitted`);
                    fetchPatient();
                  }
                }}
              >
                Re-admit
              </Button>
            )}
            <span className="font-medium">{patient.name} {patient.surname || ""}</span>
            {patient.medical_record_number && (
              <span className="text-muted-foreground">ID: {patient.medical_record_number}</span>
            )}
            {patient.ward && (
              <span className="text-muted-foreground">Ward: {patient.ward}</span>
            )}
            {(patient as any).bed && (
              <span className="text-muted-foreground">Bed: {(patient as any).bed}</span>
            )}
            {(patient.date_of_birth || patient.age != null) && (
              <span className="text-muted-foreground">
                Age: {patient.date_of_birth
                  ? Math.floor((Date.now() - new Date(patient.date_of_birth).getTime()) / (1000 * 60 * 60 * 24 * 365.25))
                  : patient.age}
              </span>
            )}
            {patient.date_of_admission && (
              <span className="text-muted-foreground">
                LOS: {Math.max(0, Math.floor((Date.now() - new Date(patient.date_of_admission).getTime()) / 86400000))}d
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl p-4">
        <Tabs defaultValue="investigations" className="w-full">
          <TabsList className="mb-4">
            <TabsTrigger value="investigations">Investigations</TabsTrigger>
            <TabsTrigger value="notes">Notes</TabsTrigger>
            <TabsTrigger value="attachments">Attachments</TabsTrigger>
          </TabsList>
          <TabsContent value="investigations">
            <BloodResultsTab patientId={patient.id} />
          </TabsContent>
          <TabsContent value="notes">
            <NotesTab patientId={patient.id} />
          </TabsContent>
          <TabsContent value="attachments">
            <PhotosTab patientId={patient.id} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
