import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";
import InvestigationToolbar from "@/components/patient/InvestigationToolbar";

type Note = Tables<"patient_notes"> & { author_name?: string };

const SORT_OPTIONS = [
  { value: "date-desc", label: "Newest first" },
  { value: "date-asc", label: "Oldest first" },
];

export default function NotesTab({ patientId }: { patientId: string }) {
  const { user } = useAuth();
  const [notes, setNotes] = useState<Note[]>([]);
  const [newNote, setNewNote] = useState("");
  const [adding, setAdding] = useState(false);

  // Toolbar state
  const [search, setSearch] = useState("");
  const [selectedFilters, setSelectedFilters] = useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = useState("date-desc");
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);

  const fetchNotes = async () => {
    const { data } = await supabase
      .from("patient_notes")
      .select("*")
      .eq("patient_id", patientId)
      .order("created_at", { ascending: false });

    if (data) {
      const userIds = [...new Set(data.map(n => n.created_by).filter(Boolean))];
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, full_name")
        .in("user_id", userIds as string[]);

      const profileMap: Record<string, string> = {};
      profiles?.forEach(p => { profileMap[p.user_id] = p.full_name; });

      setNotes(data.map(n => ({ ...n, author_name: n.created_by ? profileMap[n.created_by] || "Unknown" : "Unknown" })));
    }
  };

  useEffect(() => { fetchNotes(); }, [patientId]);

  const filterItems = useMemo(() => {
    const authors = new Set(notes.map((n) => n.author_name || "Unknown"));
    return Array.from(authors).sort();
  }, [notes]);

  const filteredNotes = useMemo(() => {
    let filtered = notes;
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter((n) =>
        n.content.toLowerCase().includes(q) ||
        (n.author_name || "").toLowerCase().includes(q)
      );
    }
    if (selectedFilters.size > 0) {
      filtered = filtered.filter((n) => selectedFilters.has(n.author_name || "Unknown"));
    }
    const sorted = [...filtered];
    switch (sortBy) {
      case "date-asc": sorted.sort((a, b) => a.created_at.localeCompare(b.created_at)); break;
      case "date-desc": sorted.sort((a, b) => b.created_at.localeCompare(a.created_at)); break;
    }
    return sorted;
  }, [notes, search, selectedFilters, sortBy]);

  const toggleFilter = (name: string) => {
    setSelectedFilters((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name); else next.add(name);
      return next;
    });
  };

  const addNote = async () => {
    if (!newNote.trim()) return;
    setAdding(true);
    const { error } = await supabase.from("patient_notes").insert({
      patient_id: patientId,
      content: newNote,
      created_by: user?.id,
    });
    if (error) toast.error(error.message);
    else { setNewNote(""); fetchNotes(); }
    setAdding(false);
  };

  const deleteNote = async (id: string) => {
    const { error } = await supabase.from("patient_notes").delete().eq("id", id);
    if (error) toast.error(error.message);
    else fetchNotes();
  };

  return (
    <div className="space-y-4">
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

      <div className="space-y-2">
        <Textarea
          placeholder="Write a note..."
          value={newNote}
          onChange={(e) => setNewNote(e.target.value)}
          rows={3}
        />
        <Button onClick={addNote} disabled={adding || !newNote.trim()} size="sm">
          <Plus className="mr-1 h-4 w-4" /> Add Note
        </Button>
      </div>

      {filteredNotes.length === 0 ? (
        <p className="text-muted-foreground">No notes found.</p>
      ) : (
        <div className="space-y-2">
          {filteredNotes.map((note) => (
            <Card key={note.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <p className="whitespace-pre-wrap">{note.content}</p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {note.author_name} · {format(new Date(note.created_at), "MMM d, yyyy h:mm a")}
                    </p>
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
