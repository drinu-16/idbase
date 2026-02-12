import { useState, useMemo, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Mail, ChevronsUpDown, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useTeams } from "@/hooks/useTeams";
import { cn } from "@/lib/utils";
import type { Tables } from "@/integrations/supabase/types";

type Patient = Tables<"patients">;

interface Props {
  patients?: Patient[];
}

export default function RequestAppointmentDialog({ patients: propPatients }: Props) {
  const { selectedTeamId } = useTeams();
  const [open, setOpen] = useState(false);
  const [allPatients, setAllPatients] = useState<Patient[]>([]);

  const [recipient, setRecipient] = useState("rakela.quattromani@gov.mt");
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [patientPopoverOpen, setPatientPopoverOpen] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customSurname, setCustomSurname] = useState("");
  const [customId, setCustomId] = useState("");
  const [ccEmails, setCcEmails] = useState("");
  const [emailBody, setEmailBody] = useState("");

  const senderEmail = localStorage.getItem("default-sender-email") || "";
  const senderName = localStorage.getItem("default-sender-name") || "";

  const isNewPatient = selectedPatientId === "__new__";

  // Fetch all patients (inpatients + discharged) for the team
  useEffect(() => {
    if (!open || !selectedTeamId) return;
    const fetchAll = async () => {
      const { data } = await supabase
        .from("patients")
        .select("*")
        .eq("team_id", selectedTeamId)
        .order("name");
      setAllPatients(data || []);
    };
    fetchAll();
  }, [open, selectedTeamId]);

  const patientList = allPatients.length > 0 ? allPatients : (propPatients || []);

  const selectedPatient = useMemo(
    () => patientList.find((p) => p.id === selectedPatientId),
    [patientList, selectedPatientId]
  );

  const formatPatientLabel = (p: Patient) => {
    const name = `${p.name} ${p.surname || ""}`.trim();
    const id = p.medical_record_number;
    const tag = p.discharged_at ? " [Discharged]" : p.ward ? ` [${p.ward}]` : " [OP]";
    return `${name}${id ? ` (${id})` : ""}${tag}`;
  };

  const subjectPatientText = useMemo(() => {
    if (isNewPatient) {
      const parts = [customName.trim(), customSurname.trim()].filter(Boolean).join(" ");
      const id = customId.trim();
      return parts ? `${parts}${id ? ` (${id})` : ""}` : "";
    }
    if (selectedPatient) {
      const parts = [selectedPatient.name, selectedPatient.surname].filter(Boolean).join(" ");
      const id = selectedPatient.medical_record_number;
      return `${parts}${id ? ` (${id})` : ""}`;
    }
    return "";
  }, [isNewPatient, selectedPatient, customName, customSurname, customId]);

  const subject = subjectPatientText ? `MOP Appointment - ${subjectPatientText}` : "MOP Appointment";

  // Extract first name from recipient email for greeting
  const recipientGreeting = useMemo(() => {
    const localPart = recipient.split("@")[0] || "";
    const firstName = localPart.split(".")[0] || "";
    return firstName.charAt(0).toUpperCase() + firstName.slice(1).toLowerCase();
  }, [recipient]);

  const defaultBody = `Dear ${recipientGreeting},

Kindly issue an MOP appointment to this patient with Dr Piscopo.

Timeframe: 

Thank you,
${senderName}`;

  // Initialize body when dialog opens or greeting/name changes
  useEffect(() => {
    if (open) setEmailBody(defaultBody);
  }, [open, recipientGreeting, senderName]);

  const handleSend = () => {
    const parts: string[] = [];
    parts.push(`subject=${encodeURIComponent(subject)}`);
    parts.push(`body=${encodeURIComponent(emailBody)}`);
    if (ccEmails.trim()) parts.push(`cc=${encodeURIComponent(ccEmails.trim())}`);
    const mailto = `mailto:${encodeURIComponent(recipient)}?${parts.join("&")}`;
    const a = document.createElement("a");
    a.href = mailto;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleReset = () => {
    setSelectedPatientId("");
    setCustomName("");
    setCustomSurname("");
    setCustomId("");
    setCcEmails("");
    setEmailBody("");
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
            <Input
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder="recipient@email.com"
            />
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

          {/* Patient / Subject — searchable combobox */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Patient (for subject)</Label>
            <Popover open={patientPopoverOpen} onOpenChange={setPatientPopoverOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  role="combobox"
                  className="w-full justify-between font-normal"
                >
                  {isNewPatient
                    ? "+ Other patient"
                    : selectedPatient
                      ? formatPatientLabel(selectedPatient)
                      : "Select patient..."}
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
                <Command>
                  <CommandInput placeholder="Search patient..." />
                  <CommandList>
                    <CommandEmpty>No patient found.</CommandEmpty>
                    <CommandGroup>
                      <CommandItem
                        value="__new__"
                        onSelect={() => { setSelectedPatientId("__new__"); setPatientPopoverOpen(false); }}
                        className="font-medium text-primary"
                      >
                        <Check className={cn("mr-2 h-4 w-4", isNewPatient ? "opacity-100" : "opacity-0")} />
                        + Other patient
                      </CommandItem>
                      {patientList.map((p) => (
                        <CommandItem
                          key={p.id}
                          value={`${p.name} ${p.surname || ""} ${p.medical_record_number || ""}`}
                          onSelect={() => { setSelectedPatientId(p.id); setPatientPopoverOpen(false); }}
                        >
                          <Check className={cn("mr-2 h-4 w-4", selectedPatientId === p.id ? "opacity-100" : "opacity-0")} />
                          {formatPatientLabel(p)}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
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

          {/* Editable body */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Email body</Label>
            <Textarea value={emailBody} onChange={(e) => setEmailBody(e.target.value)} rows={6} className="text-sm" />
          </div>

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
