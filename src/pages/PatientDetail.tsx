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
import DischargeLettersTab from "@/components/patient/DischargeLettersTab";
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
        fullWidth
        left={
          <>
            <Cross className="h-6 w-6 text-primary shrink-0" />
            <h1 className="text-xl font-bold tracking-tight truncate">IDBase</h1>
          </>
        }
        right={
          <div className="flex flex-wrap items-center gap-2 text-sm">
            {/* Actions */}
            <div className="flex items-center gap-2">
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
                  <Printer className="mr-1 h-3.5 w-3.5" /> Print
                </Button>
              </Link>
              {!patient.discharged_at && (
                <DischargePatientDialog patient={patient} />
              )}
              {patient.discharged_at && (
                <ReAdmitPatientDialog patient={patient} onReadmitted={fetchPatient} />
              )}
            </div>
            {/* Patient info */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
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
        }
      />

      <main className="mx-auto max-w-6xl p-4 sm:p-4 px-2">
        <Tabs defaultValue="bloods" className="w-full">
          <div className="flex flex-col gap-2 mb-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-1.5 flex-1">
                <TabsList className="h-auto w-full flex flex-wrap justify-start gap-1 bg-muted p-1">
                  <TabsTrigger value="bloods" className="text-xs sm:text-sm">Lab Results</TabsTrigger>
                  <TabsTrigger value="microbiology" className="text-xs sm:text-sm">Microbiology</TabsTrigger>
                  <TabsTrigger value="radiology" className="text-xs sm:text-sm">Radiology</TabsTrigger>
                  <TabsTrigger value="notes" className="text-xs sm:text-sm">Clinical Notes</TabsTrigger>
                  <TabsTrigger value="case-summaries" className="text-xs sm:text-sm">Case Summaries</TabsTrigger>
                  <TabsTrigger value="appointments" className="text-xs sm:text-sm">Appointments</TabsTrigger>
                  <TabsTrigger value="medications" className="text-xs sm:text-sm">Medications</TabsTrigger>
                  <TabsTrigger value="surgical" className="text-xs sm:text-sm">Surgical Procedures</TabsTrigger>
                  <TabsTrigger value="cardiac" className="text-xs sm:text-sm">Cardiac Investigations</TabsTrigger>
                  <TabsTrigger value="vaccines" className="text-xs sm:text-sm">Vaccines</TabsTrigger>
                </TabsList>
              </div>
              <ScanResultsDialog patientId={patient.id} onResultsAdded={fetchPatient} />
            </div>
          </div>
          <TabsContent value="bloods">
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
          <TabsContent value="case-summaries">
            <DischargeLettersTab patientId={patient.id} />
          </TabsContent>
          <TabsContent value="appointments">
            <div className="text-sm text-muted-foreground py-12 text-center border border-dashed border-border rounded-lg">
              Appointments tracking coming soon.
            </div>
          </TabsContent>
          <TabsContent value="medications">
            <div className="text-sm text-muted-foreground py-12 text-center border border-dashed border-border rounded-lg">
              Medications list coming soon.
            </div>
          </TabsContent>
          <TabsContent value="surgical">
            <div className="text-sm text-muted-foreground py-12 text-center border border-dashed border-border rounded-lg">
              Surgical procedures log coming soon.
            </div>
          </TabsContent>
          <TabsContent value="cardiac">
            <div className="text-sm text-muted-foreground py-12 text-center border border-dashed border-border rounded-lg">
              Cardiac investigations (ECG, Echo, etc.) coming soon.
            </div>
          </TabsContent>
          <TabsContent value="vaccines">
            <div className="text-sm text-muted-foreground py-12 text-center border border-dashed border-border rounded-lg">
              Vaccination history coming soon.
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
