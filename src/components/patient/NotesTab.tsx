import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, FileText } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";
import InvestigationToolbar from "@/components/patient/InvestigationToolbar";

type Note = Tables<"patient_notes"> & {
  author_name?: string;
  template?: string;
  body?: string;
};

const SORT_OPTIONS = [
  { value: "date-desc", label: "Newest first" },
  { value: "date-asc", label: "Oldest first" },
  { value: "template", label: "By template" },
];

// Note templates - each has a name and a structured body skeleton
const TEMPLATES: Record<string, string> = {
  "Outpatients Review":
    "REASON FOR VISIT:\n\nINTERVAL HISTORY:\n\nEXAMINATION:\n\nINVESTIGATIONS:\n\nIMPRESSION:\n\nPLAN:\n",
  "Ward Round Note":
    "S (Subjective):\n\nO (Objective):\n- Obs:\n- Exam:\n- Bloods/Imaging:\n\nA (Assessment):\n\nP (Plan):\n",
  "Emergency Note":
    "PRESENTING COMPLAINT:\n\nHPC:\n\nPMH / DH / ALLERGIES:\n\nEXAMINATION:\n- Vitals:\n- Systems:\n\nINVESTIGATIONS:\n\nIMPRESSION:\n\nPLAN:\n- Disposition:\n",
  "Medical Admission Note":
    "PC:\n\nHPC:\n\nPMH:\n\nDH:\n\nALLERGIES:\n\nSH:\n\nFH:\n\nSYSTEMS REVIEW:\n\nEXAMINATION:\n- General:\n- CVS:\n- RS:\n- Abdo:\n- Neuro:\n\nINVESTIGATIONS:\n\nIMPRESSION:\n\nPLAN:\n",
  "Infectious Diseases Note":
    "REASON FOR REVIEW:\n\nHPC / TIMELINE:\n\nMICROBIOLOGY:\n- Cultures:\n- Sensitivities:\n\nIMAGING:\n\nCURRENT ANTIMICROBIALS:\n\nIMPRESSION:\n\nPLAN:\n- Antibiotic recommendation:\n- Duration:\n- Follow-up:\n",
  "Procedure Note":
    "PROCEDURE:\n\nINDICATION:\n\nCONSENT:\n\nOPERATOR / ASSISTANT:\n\nDESCRIPTION:\n\nFINDINGS:\n\nCOMPLICATIONS:\n\nPOST-PROCEDURE PLAN:\n",
  "Discharge Summary":
    "REASON FOR ADMISSION:\n\nDIAGNOSES:\n\nHOSPITAL COURSE:\n\nINVESTIGATIONS:\n\nMEDICATIONS ON DISCHARGE:\n\nFOLLOW-UP:\n\nINFORMATION GIVEN TO PATIENT:\n",
  "Family Meeting":
    "ATTENDEES:\n\nSUMMARY OF DISCUSSION:\n\nQUESTIONS RAISED:\n\nDECISIONS MADE:\n\nPLAN / NEXT STEPS:\n",
  "Handover Note":
    "ACTIVE ISSUES:\n\nJOBS TO DO:\n\nPENDING RESULTS:\n\nESCALATION CONCERNS:\n",
  "Progress Note":
    "INTERVAL EVENTS:\n\nCURRENT STATUS:\n\nCHANGES TO MANAGEMENT:\n\nPLAN:\n",
  "Free Text":
    "",
};

const TEMPLATE_NAMES = Object.keys(TEMPLATES);

// Encode template metadata at the start of content for storage in the existing schema
const HEADER_RE = /^\[\[NOTE\|template=(.+?)\]\]\n?/;
const encodeContent = (template: string, body: string) => `[[NOTE|template=${template}]]\n${body}`;
const decodeContent = (raw: string): { template: string; body: string } => {
  const m = raw.match(HEADER_RE);
  if (m) return { template: m[1], body: raw.replace(HEADER_RE, "") };
  return { template: "Free Text", body: raw };
};

export default function NotesTab({ patientId }: { patientId: string }) {
  const { user } = useAuth();
  const [notes, setNotes] = useState<Note[]>([]);

  // Toolbar state
  const [search, setSearch] = useState("");
  const [selectedFilters, setSelectedFilters] = useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = useState("date-desc");
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);

  // New-note dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<string>("");
  const [noteBody, setNoteBody] = useState("");
  const [saving, setSaving] = useState(false);

  const fetchNotes = async () => {
    const { data } = await supabase
      .from("patient_notes")
      .select("*")
      .eq("patient_id", patientId)
      .order("created_at", { ascending: false });

    if (data) {
      const userIds = [...new Set(data.map((n) => n.created_by).filter(Boolean))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name")
        .in("user_id", userIds as string[]);

      const profileMap: Record<string, string> = {};
      profiles?.forEach((p) => {
        profileMap[p.user_id] = p.full_name;
      });

      setNotes(
        data.map((n) => {
          const { template, body } = decodeContent(n.content);
          return {
            ...n,
            template,
            body,
            author_name: n.created_by ? profileMap[n.created_by] || "Unknown" : "Unknown",
          };
        })
      );
    }
  };

  useEffect(() => {
    fetchNotes();
  }, [patientId]);

  const filterItems = useMemo(() => {
    const set = new Set<string>();
    notes.forEach((n) => {
      if (n.template) set.add(n.template);
      if (n.author_name) set.add(n.author_name);
    });
    return Array.from(set).sort();
  }, [notes]);

  const filteredNotes = useMemo(() => {
    let filtered = notes;
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter(
        (n) =>
          (n.body || "").toLowerCase().includes(q) ||
          (n.template || "").toLowerCase().includes(q) ||
          (n.author_name || "").toLowerCase().includes(q)
      );
    }
    if (selectedFilters.size > 0) {
      filtered = filtered.filter(
        (n) => selectedFilters.has(n.template || "") || selectedFilters.has(n.author_name || "")
      );
    }
    const sorted = [...filtered];
    switch (sortBy) {
      case "date-asc":
        sorted.sort((a, b) => a.created_at.localeCompare(b.created_at));
        break;
      case "date-desc":
        sorted.sort((a, b) => b.created_at.localeCompare(a.created_at));
        break;
      case "template":
        sorted.sort((a, b) => (a.template || "").localeCompare(b.template || ""));
        break;
    }
    return sorted;
  }, [notes, search, selectedFilters, sortBy]);

  const toggleFilter = (name: string) => {
    setSelectedFilters((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const handleTemplateChange = (tpl: string) => {
    setSelectedTemplate(tpl);
    // Only prefill if user hasn't started writing
    if (!noteBody.trim() || Object.values(TEMPLATES).includes(noteBody)) {
      setNoteBody(TEMPLATES[tpl] || "");
    }
  };

  const saveNote = async () => {
    if (!selectedTemplate) {
      toast.error("Please select a template");
      return;
    }
    if (!noteBody.trim()) {
      toast.error("Note body cannot be empty");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("patient_notes").insert({
      patient_id: patientId,
      content: encodeContent(selectedTemplate, noteBody),
      created_by: user?.id,
    });
    if (error) {
      toast.error(error.message);
    } else {
      toast.success("Note added");
      setDialogOpen(false);
      setSelectedTemplate("");
      setNoteBody("");
      fetchNotes();
    }
    setSaving(false);
  };

  const deleteNote = async (id: string) => {
    const { error } = await supabase.from("patient_notes").delete().eq("id", id);
    if (error) toast.error(error.message);
    else fetchNotes();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex-1">
          <InvestigationToolbar
            search={search}
            onSearchChange={setSearch}
            filterItems={filterItems}
            selectedFilters={selectedFilters}
            onToggleFilter={toggleFilter}
            onClearFilters={() => setSelectedFilters(new Set())}
            sortBy={sortBy}
            onSortChange={setSortBy}
            sortOptions={SORT_OPTIONS}
            patientId={patientId}
            groupStoragePrefix="notes"
            activeGroupId={activeGroupId}
            onActiveGroupChange={setActiveGroupId}
            onApplyGroup={setSelectedFilters}
            searchPlaceholder="Search notes..."
          />
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="shrink-0">
              <Plus className="mr-1 h-4 w-4" /> New Note
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>New Clinical Note</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label>Template</Label>
                <Select value={selectedTemplate} onValueChange={handleTemplateChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a template..." />
                  </SelectTrigger>
                  <SelectContent>
                    {TEMPLATE_NAMES.map((name) => (
                      <SelectItem key={name} value={name}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Note</Label>
                <Textarea
                  value={noteBody}
                  onChange={(e) => setNoteBody(e.target.value)}
                  rows={16}
                  className="font-mono text-sm"
                  placeholder="Select a template above to load its skeleton..."
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={saveNote} disabled={saving}>
                  {saving ? "Saving..." : "Save Note"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {filteredNotes.length === 0 ? (
        <p className="text-muted-foreground py-8 text-center">No notes yet. Click "New Note" to create one from a template.</p>
      ) : (
        <div className="space-y-2">
          {filteredNotes.map((note) => (
            <Card key={note.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <Badge variant="secondary" className="gap-1">
                        <FileText className="h-3 w-3" />
                        {note.template || "Free Text"}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {note.author_name} · {format(new Date(note.created_at), "MMM d, yyyy h:mm a")}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap text-sm">{note.body}</p>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => deleteNote(note.id)}>
                    <Trash2 className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
