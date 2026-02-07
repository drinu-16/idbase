import { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Cross, Pencil, Printer } from "lucide-react";
import AppHeader from "@/components/AppHeader";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";
import BloodResultsTab from "@/components/patient/BloodResultsTab";
import NotesTab from "@/components/patient/NotesTab";
import AdmissionsTab from "@/components/patient/AdmissionsTab";
import PhotosTab from "@/components/patient/PhotosTab";
import MicrobiologyTab from "@/components/patient/MicrobiologyTab";
import RadiologyTab from "@/components/patient/RadiologyTab";
import EditPatientDialog from "@/components/dashboard/EditPatientDialog";
import ReAdmitPatientDialog from "@/components/dashboard/ReAdmitPatientDialog";
import DischargePatientDialog from "@/components/dashboard/DischargePatientDialog";
import ScanResultsDialog from "@/components/patient/ScanResultsDialog";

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
      <AppHeader
        left={
          <>
            <Cross className="h-6 w-6 text-primary shrink-0" />
            <h1 className="text-xl font-bold tracking-tight truncate">IDBase</h1>
          </>
        }
        right={
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <EditPatientDialog
              patient={patient}
              onUpdated={fetchPatient}
              trigger={
                <Button size="sm" variant="outline">
                  <Pencil className="mr-1 h-3.5 w-3.5" /> Edit
                </Button>
              }
            />
            <Link to={`/patient/${patient.id}/print`}>
              <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white">
                <Printer className="mr-1 h-3.5 w-3.5" /> Print Results
              </Button>
            </Link>
            {!patient.discharged_at && (
              <DischargePatientDialog patient={patient} />
            )}
            {patient.discharged_at && (
              <ReAdmitPatientDialog patient={patient} onReadmitted={fetchPatient} />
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
        }
      />

      <main className="mx-auto max-w-6xl p-4">
        <Tabs defaultValue="investigations" className="w-full">
          <div className="flex items-center justify-between mb-4">
            <TabsList>
              <TabsTrigger value="investigations">Blood Investigations</TabsTrigger>
              <TabsTrigger value="microbiology">Microbiology</TabsTrigger>
              <TabsTrigger value="radiology">Radiology</TabsTrigger>
              <TabsTrigger value="notes">Notes</TabsTrigger>
              <TabsTrigger value="attachments">Attachments</TabsTrigger>
              <TabsTrigger value="admissions">Admissions</TabsTrigger>
            </TabsList>
            <ScanResultsDialog patientId={patient.id} onResultsAdded={fetchPatient} />
          </div>
          <TabsContent value="investigations">
            <BloodResultsTab patientId={patient.id} />
          </TabsContent>
          <TabsContent value="microbiology">
            <MicrobiologyTab patientId={patient.id} />
          </TabsContent>
          <TabsContent value="radiology">
            <RadiologyTab patientId={patient.id} />
          </TabsContent>
          <TabsContent value="notes">
            <NotesTab patientId={patient.id} />
          </TabsContent>
          <TabsContent value="attachments">
            <PhotosTab patientId={patient.id} />
          </TabsContent>
          <TabsContent value="admissions">
            <AdmissionsTab patientId={patient.id} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
