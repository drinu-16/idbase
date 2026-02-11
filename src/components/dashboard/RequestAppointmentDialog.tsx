import { useState, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Mail } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Patient = Tables<"patients">;

const DEFAULT_RECIPIENT = "rakela.quattromani@gov.mt";

interface Props {
  patients: Patient[];
  teamMembers?: { email: string; name: string }[];
}

export default function RequestAppointmentDialog({ patients, teamMembers = [] }: Props) {
  const [open, setOpen] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState("none");
  const [customName, setCustomName] = useState("");
  const [customSurname, setCustomSurname] = useState("");
  const [customId, setCustomId] = useState("");
  const [ccEmails, setCcEmails] = useState("");
  const [appointmentDetails, setAppointmentDetails] = useState("");

  const senderEmail = localStorage.getItem("default-sender-email") || "";
  const senderName = localStorage.getItem("default-sender-name") || "Adrian";

  const isNewPatient = selectedPatientId === "__new__";

  const selectedPatient = useMemo(
    () => patients.find((p) => p.id === selectedPatientId),
    [patients, selectedPatientId]
  );

  const subjectPatientText = useMemo(() => {
    if (isNewPatient) {
      const parts = [customName.trim(), customSurname.trim()].filter(Boolean).join(" ");
      const id = customId.trim();
      return parts ? `${parts}${id ? ` (${id})` : ""}` : "New Patient";
    }
    if (selectedPatient) {
      const parts = [selectedPatient.name, selectedPatient.surname].filter(Boolean).join(" ");
      const id = selectedPatient.medical_record_number;
      return `${parts}${id ? ` (${id})` : ""}`;
    }
    return "";
  }, [isNewPatient, selectedPatient, customName, customSurname, customId]);

  const subject = subjectPatientText ? `MOP Appointment - ${subjectPatientText}` : "MOP Appointment";

  const body = `Dear Rakela,

Kindly issue an MOP appointment to this patient with Dr Piscopo in ${appointmentDetails || "..."}.

Thank you,
${senderName}`;

  const handleSend = () => {
    const params = new URLSearchParams();
    params.set("subject", subject);
    params.set("body", body);
    if (ccEmails.trim()) params.set("cc", ccEmails.trim());
    const mailto = `mailto:${DEFAULT_RECIPIENT}?${params.toString()}`;
    window.open(mailto, "_blank");
  };

  const handleReset = () => {
    setSelectedPatientId("none");
    setCustomName("");
    setCustomSurname("");
    setCustomId("");
    setCcEmails("");
    setAppointmentDetails("");
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) handleReset(); }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <Mail className="h-4 w-4" />
          Request Appointment
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Request MOP Appointment</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* To */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">To</Label>
            <Input value={DEFAULT_RECIPIENT} disabled />
          </div>

          {/* CC */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">CC (comma-separated)</Label>
            <Input
              placeholder="e.g. colleague@hospital.mt, other@hospital.mt"
              value={ccEmails}
              onChange={(e) => setCcEmails(e.target.value)}
            />
          </div>

          {/* Patient / Subject */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Patient (for subject)</Label>
            <Select value={selectedPatientId} onValueChange={setSelectedPatientId}>
              <SelectTrigger><SelectValue placeholder="Select patient" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">— Select patient —</SelectItem>
                <SelectItem value="__new__" className="font-medium text-primary">+ Other patient</SelectItem>
                {patients.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {`${p.name} ${p.surname || ""}`.trim()} {p.medical_record_number ? `(${p.medical_record_number})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {isNewPatient && (
            <div className="space-y-2 rounded-md border p-3">
              <Label className="text-xs text-muted-foreground">Other Patient Details</Label>
              <div className="grid grid-cols-2 gap-2">
                <Input placeholder="Name *" value={customName} onChange={(e) => setCustomName(e.target.value)} />
                <Input placeholder="Surname" value={customSurname} onChange={(e) => setCustomSurname(e.target.value)} />
              </div>
              <Input placeholder="ID / MRN" value={customId} onChange={(e) => setCustomId(e.target.value)} />
            </div>
          )}

          {/* Subject preview */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Subject</Label>
            <Input value={subject} disabled className="text-sm" />
          </div>

          {/* Appointment location/details */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Appointment details (location/date)</Label>
            <Input
              placeholder="e.g. the General Medicine Clinic on 15th March"
              value={appointmentDetails}
              onChange={(e) => setAppointmentDetails(e.target.value)}
            />
          </div>

          {/* Body preview */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Email body</Label>
            <Textarea value={body} readOnly rows={6} className="text-sm bg-muted/50" />
          </div>

          {/* Sender email info */}
          {senderEmail && (
            <p className="text-xs text-muted-foreground">Sending from: {senderEmail}</p>
          )}
        </div>

        <DialogFooter className="mt-2">
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={handleSend} className="gap-1.5">
            <Mail className="h-4 w-4" /> Open in Email Client
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
