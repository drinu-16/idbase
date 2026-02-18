import { useState, useMemo, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ChevronsUpDown, Check, Copy, Mail } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useTeams } from "@/hooks/useTeams";
import { cn } from "@/lib/utils";
import type { Tables } from "@/integrations/supabase/types";

type Patient = Tables<"patients">;

interface OutpatientEntry {
  id: string;
  patient_name: string;
  patient_surname: string | null;
  patient_id_number: string | null;
}

interface PatientOption {
  id: string;
  name: string;
  surname: string;
  mrn: string;
  label: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  outpatientEntries?: OutpatientEntry[];
}

export default function ScheduleAppointmentDialog({ open, onOpenChange, outpatientEntries = [] }: Props) {
  const { user } = useAuth();
  const { selectedTeamId } = useTeams();

  const userEmail = user?.email || "";
  const senderName = localStorage.getItem("default-sender-name") || "";

  const [toEmail, setToEmail] = useState("rakela.quattromani@gov.mt");
  const [fromEmail, setFromEmail] = useState(userEmail);
  const [ccEmail, setCcEmail] = useState("");
  const [patientPopoverOpen, setPatientPopoverOpen] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState("");
  const [customName, setCustomName] = useState("");
  const [customSurname, setCustomSurname] = useState("");
  const [customId, setCustomId] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [copied, setCopied] = useState(false);

  const [dbPatients, setDbPatients] = useState<Patient[]>([]);

  // Fetch team patients from DB when dialog opens
  useEffect(() => {
    if (!open || !selectedTeamId) return;
    supabase
      .from("patients")
      .select("*")
      .eq("team_id", selectedTeamId)
      .order("name")
      .then(({ data }) => setDbPatients(data || []));
  }, [open, selectedTeamId]);

  // Reset from email when user changes
  useEffect(() => {
    setFromEmail(userEmail);
  }, [userEmail]);

  const isNewPatient = selectedPatientId === "__new__";

  // Build unified patient options: outpatient entries + DB patients (deduplicated by id)
  const patientOptions: PatientOption[] = useMemo(() => {
    const opts: PatientOption[] = [];

    // Outpatient entries first
    outpatientEntries.forEach((e) => {
      const name = e.patient_name;
      const surname = e.patient_surname || "";
      const mrn = e.patient_id_number || "";
      const label = [name, surname].filter(Boolean).join(" ") + (mrn ? ` (${mrn})` : "") + " [OP]";
      opts.push({ id: `op_${e.id}`, name, surname, mrn, label });
    });

    // DB patients
    dbPatients.forEach((p) => {
      const name = p.name;
      const surname = p.surname || "";
      const mrn = p.medical_record_number || "";
      const tag = p.discharged_at ? " [Discharged]" : p.ward ? ` [${p.ward}]` : "";
      const label = [name, surname].filter(Boolean).join(" ") + (mrn ? ` (${mrn})` : "") + tag;
      opts.push({ id: p.id, name, surname, mrn, label });
    });

    return opts;
  }, [outpatientEntries, dbPatients]);

  const selectedOption = patientOptions.find((p) => p.id === selectedPatientId);

  const subjectPatientText = useMemo(() => {
    if (isNewPatient) {
      const namePart = [customName.trim(), customSurname.trim()].filter(Boolean).join(" ");
      const idPart = customId.trim();
      return [namePart, idPart].filter(Boolean).join(", ");
    }
    if (selectedOption) {
      const namePart = [selectedOption.name, selectedOption.surname].filter(Boolean).join(" ");
      return [namePart, selectedOption.mrn].filter(Boolean).join(", ");
    }
    return "";
  }, [isNewPatient, selectedOption, customName, customSurname, customId]);

  const subject = subjectPatientText ? `RE: [${subjectPatientText}] MOP` : "RE: MOP";

  const defaultBody = useMemo(() => `Dear Rakela,

Kindly schedule an MOP appointment for the above patient with Dr Piscopo.

Timeframe: 

Thank you,
${senderName}`, [senderName]);

  useEffect(() => {
    if (open) setEmailBody(defaultBody);
  }, [open, defaultBody]);

  const handleReset = () => {
    setSelectedPatientId("");
    setCustomName("");
    setCustomSurname("");
    setCustomId("");
    setCcEmail("");
    setToEmail("rakela.quattromani@gov.mt");
    setFromEmail(userEmail);
  };

  const handleOpenOutlook = () => {
    const parts: string[] = [];
    parts.push(`subject=${encodeURIComponent(subject)}`);
    parts.push(`body=${encodeURIComponent(emailBody)}`);
    if (ccEmail.trim()) parts.push(`cc=${encodeURIComponent(ccEmail.trim())}`);
    const mailto = `mailto:${encodeURIComponent(toEmail)}?${parts.join("&")}`;
    const a = document.createElement("a");
    a.href = mailto;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleCopy = async () => {
    const text = [
      `To: ${toEmail}`,
      ccEmail.trim() ? `CC: ${ccEmail.trim()}` : null,
      fromEmail.trim() ? `From: ${fromEmail.trim()}` : null,
      `Subject: ${subject}`,
      "",
      emailBody,
    ]
      .filter((l) => l !== null)
      .join("\n");
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) handleReset(); }}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Schedule Appointment</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* To */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">To</Label>
            <Input
              value={toEmail}
              onChange={(e) => setToEmail(e.target.value)}
              placeholder="recipient@email.com"
            />
          </div>

          {/* CC */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">CC (comma-separated)</Label>
            <Input
              value={ccEmail}
              onChange={(e) => setCcEmail(e.target.value)}
              placeholder="e.g. colleague@hospital.mt"
            />
          </div>

          {/* From */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">From</Label>
            <Input
              type="email"
              value={fromEmail}
              onChange={(e) => setFromEmail(e.target.value)}
              placeholder="your.email@hospital.mt"
            />
          </div>

          {/* Patient selector */}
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
                    ? "+ New / other patient"
                    : selectedOption
                      ? selectedOption.label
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
                        + New / other patient
                      </CommandItem>
                      {patientOptions.map((p) => (
                        <CommandItem
                          key={p.id}
                          value={`${p.name} ${p.surname} ${p.mrn} ${p.label}`}
                          onSelect={() => { setSelectedPatientId(p.id); setPatientPopoverOpen(false); }}
                        >
                          <Check className={cn("mr-2 h-4 w-4", selectedPatientId === p.id ? "opacity-100" : "opacity-0")} />
                          {p.label}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          {/* New patient fields */}
          {isNewPatient && (
            <div className="space-y-2 rounded-md border p-3 bg-muted/30">
              <Label className="text-xs text-muted-foreground">Patient Details</Label>
              <div className="grid grid-cols-2 gap-2">
                <Input placeholder="Name *" value={customName} onChange={(e) => setCustomName(e.target.value)} />
                <Input placeholder="Surname" value={customSurname} onChange={(e) => setCustomSurname(e.target.value)} />
              </div>
              <Input placeholder="ID / MRN" value={customId} onChange={(e) => setCustomId(e.target.value)} />
            </div>
          )}

          {/* Subject (read-only preview) */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Subject</Label>
            <Input value={subject} disabled className="text-sm bg-muted/30" />
          </div>

          {/* Email body */}
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">Email body</Label>
            <Textarea
              value={emailBody}
              onChange={(e) => setEmailBody(e.target.value)}
              rows={8}
              className="text-sm font-mono"
            />
          </div>
        </div>

        <DialogFooter className="mt-2 flex-wrap gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button variant="outline" onClick={handleCopy} className="gap-1.5">
            {copied ? <Check className="h-4 w-4 text-primary" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied!" : "Copy Email"}
          </Button>
          <Button onClick={handleOpenOutlook} className="gap-1.5">
            <Mail className="h-4 w-4" /> Open in Outlook
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
