import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { format } from "date-fns";

interface OutpatientVisit {
  id: string;
  patient_name: string;
  patient_surname: string | null;
  patient_id_number: string | null;
  visit_type: string;
  reason_for_visit: string | null;
  pmh: string | null;
  dh: string | null;
  investigations: string | null;
  observations: string | null;
  plan: string | null;
  reviewer_name: string | null;
  reviewer_reg: string | null;
  created_at: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  teamId: string;
  existingVisit?: OutpatientVisit | null;
  onSaved: () => void;
}

export default function OutpatientVisitDialog({ open, onOpenChange, teamId, existingVisit, onSaved }: Props) {
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [surname, setSurname] = useState("");
  const [idNumber, setIdNumber] = useState("");
  const [visitType, setVisitType] = useState<string>("new");
  const [reasonForVisit, setReasonForVisit] = useState("");
  const [pmh, setPmh] = useState("");
  const [dh, setDh] = useState("");
  const [investigations, setInvestigations] = useState("");
  const [observations, setObservations] = useState("");
  const [plan, setPlan] = useState("");
  const [reviewerName, setReviewerName] = useState("");
  const [reviewerReg, setReviewerReg] = useState("");

  useEffect(() => {
    if (open) {
      if (existingVisit) {
        setName(existingVisit.patient_name || "");
        setSurname(existingVisit.patient_surname || "");
        setIdNumber(existingVisit.patient_id_number || "");
        setVisitType(existingVisit.visit_type || "new");
        setReasonForVisit(existingVisit.reason_for_visit || "");
        setPmh(existingVisit.pmh || "");
        setDh(existingVisit.dh || "");
        setInvestigations(existingVisit.investigations || "");
        setObservations(existingVisit.observations || "");
        setPlan(existingVisit.plan || "");
        setReviewerName(existingVisit.reviewer_name || "");
        setReviewerReg(existingVisit.reviewer_reg || "");
      } else {
        setName(""); setSurname(""); setIdNumber("");
        setVisitType("new"); setReasonForVisit("");
        setPmh(""); setDh(""); setInvestigations("");
        setObservations(""); setPlan("");
        setReviewerName(localStorage.getItem("default-sender-name") || "");
        setReviewerReg(localStorage.getItem("user-registration-number") || "");
      }
    }
  }, [open, existingVisit]);

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error("Patient name is required");
      return;
    }

    const payload = {
      team_id: teamId,
      patient_name: name.trim(),
      patient_surname: surname.trim() || null,
      patient_id_number: idNumber.trim() || null,
      visit_type: visitType,
      reason_for_visit: reasonForVisit.trim() || null,
      pmh: pmh.trim() || null,
      dh: dh.trim() || null,
      investigations: investigations.trim() || null,
      observations: observations.trim() || null,
      plan: plan.trim() || null,
      reviewer_name: reviewerName.trim() || null,
      reviewer_reg: reviewerReg.trim() || null,
      created_by: user?.id,
    };

    if (existingVisit) {
      const { error } = await supabase
        .from("outpatient_visits")
        .update(payload)
        .eq("id", existingVisit.id);
      if (error) { toast.error(error.message); return; }
      toast.success("Visit updated");
    } else {
      const { error } = await supabase
        .from("outpatient_visits")
        .insert(payload);
      if (error) { toast.error(error.message); return; }
      toast.success("Visit saved");
    }

    onOpenChange(false);
    onSaved();
  };

  const buildTextContent = () => {
    const lines: string[] = [];
    lines.push("OUTPATIENT VISIT");
    lines.push(`Date: ${existingVisit ? format(new Date(existingVisit.created_at), "dd/MM/yyyy") : format(new Date(), "dd/MM/yyyy")}`);
    lines.push(`Type: ${visitType === "new" ? "New" : "Follow Up"}`);
    lines.push("");

    lines.push("PATIENT DETAILS");
    lines.push(`Name: ${name} ${surname}`.trim());
    if (idNumber) lines.push(`ID: ${idNumber}`);
    lines.push("");

    if (reasonForVisit) { lines.push("REASON FOR VISIT"); lines.push(reasonForVisit); lines.push(""); }
    if (pmh) { lines.push("PMH"); lines.push(pmh); lines.push(""); }
    if (dh) { lines.push("DH"); lines.push(dh); lines.push(""); }
    if (investigations) { lines.push("INVESTIGATIONS"); lines.push(investigations); lines.push(""); }
    if (observations) { lines.push("OBSERVATIONS"); lines.push(observations); lines.push(""); }
    if (plan) { lines.push("PLAN"); lines.push(plan); lines.push(""); }

    if (reviewerName || reviewerReg) {
      lines.push("---");
      if (reviewerName) lines.push(reviewerName);
      if (reviewerReg) lines.push(`Reg: ${reviewerReg}`);
    }

    return lines.join("\n");
  };

  const handleCopyText = () => {
    navigator.clipboard.writeText(buildTextContent()).then(() => {
      toast.success("Copied to clipboard");
    }).catch(() => toast.error("Failed to copy"));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{existingVisit ? "Edit Visit" : "New Outpatient Visit"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          {/* Patient identity */}
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label>Name *</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Surname</Label>
              <Input value={surname} onChange={(e) => setSurname(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>ID</Label>
              <Input value={idNumber} onChange={(e) => setIdNumber(e.target.value)} />
            </div>
          </div>

          {/* Visit type */}
          <div className="space-y-1">
            <Label>Visit Type</Label>
            <Select value={visitType} onValueChange={setVisitType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="new">New</SelectItem>
                <SelectItem value="follow_up">Follow Up</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label>Reason for Visit</Label>
            <Textarea value={reasonForVisit} onChange={(e) => setReasonForVisit(e.target.value)} rows={2} />
          </div>
          <div className="space-y-1">
            <Label>PMH</Label>
            <Textarea value={pmh} onChange={(e) => setPmh(e.target.value)} rows={2} />
          </div>
          <div className="space-y-1">
            <Label>DH</Label>
            <Textarea value={dh} onChange={(e) => setDh(e.target.value)} rows={2} />
          </div>
          <div className="space-y-1">
            <Label>Investigations</Label>
            <Textarea value={investigations} onChange={(e) => setInvestigations(e.target.value)} rows={2} />
          </div>
          <div className="space-y-1">
            <Label>Observations</Label>
            <Textarea value={observations} onChange={(e) => setObservations(e.target.value)} rows={2} />
          </div>
          <div className="space-y-1">
            <Label>Plan</Label>
            <Textarea value={plan} onChange={(e) => setPlan(e.target.value)} rows={2} />
          </div>

          {/* Reviewer */}
          <div className="grid grid-cols-2 gap-3 pt-2 border-t">
            <div className="space-y-1">
              <Label>Reviewer Name</Label>
              <Input value={reviewerName} onChange={(e) => setReviewerName(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Reg Number</Label>
              <Input value={reviewerReg} onChange={(e) => setReviewerReg(e.target.value)} />
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-2">
            <Button onClick={handleSave} className="flex-1">Save</Button>
            <Button variant="secondary" onClick={handleCopyText}>Copy Text</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
