import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Printer, ArrowLeft } from "lucide-react";
import { toast } from "sonner";

export default function PrintDischargeLetterPage() {
  const { id, letterId } = useParams<{ id: string; letterId: string }>();
  const navigate = useNavigate();
  const [letter, setLetter] = useState<any>(null);
  const [patient, setPatient] = useState<any>(null);

  useEffect(() => {
    if (!id || !letterId) return;
    Promise.all([
      supabase.from("discharge_letters").select("*").eq("id", letterId).single(),
      supabase.from("patients").select("*").eq("id", id).single(),
    ]).then(([letterRes, patientRes]) => {
      if (letterRes.error || patientRes.error) {
        toast.error("Not found");
        navigate(`/patient/${id}`);
        return;
      }
      setLetter(letterRes.data);
      setPatient(patientRes.data);
    });
  }, [id, letterId]);

  if (!letter || !patient) return <div className="flex min-h-screen items-center justify-center text-muted-foreground">Loading...</div>;

  return (
    <div className="min-h-screen bg-background">
      <div className="print:hidden flex items-center gap-2 p-4 border-b">
        <Button variant="ghost" size="sm" onClick={() => navigate(`/patient/${id}`)}>
          <ArrowLeft className="mr-1 h-4 w-4" /> Back
        </Button>
        <Button size="sm" onClick={() => window.print()}>
          <Printer className="mr-1 h-4 w-4" /> Print
        </Button>
      </div>
      <main className="mx-auto max-w-3xl p-8 print:p-0">
        <div className="mb-6 print:mb-4">
          <h1 className="text-xl font-bold">{letter.title}</h1>
          <p className="text-sm text-muted-foreground print:text-black">
            Patient: {patient.name} {patient.surname || ""} {patient.medical_record_number ? `(ID: ${patient.medical_record_number})` : ""}
          </p>
          <p className="text-sm text-muted-foreground print:text-black">
            Date: {new Date(letter.created_at).toLocaleDateString()}
          </p>
        </div>
        <div className="prose prose-sm max-w-none print:prose-black">
          <pre className="whitespace-pre-wrap font-sans text-sm">{letter.content}</pre>
        </div>
      </main>
    </div>
  );
}
