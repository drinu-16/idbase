import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";

type Note = Tables<"patient_notes"> & { author_name?: string };

export default function NotesTab({ patientId }: { patientId: string }) {
  const { user } = useAuth();
  const [notes, setNotes] = useState<Note[]>([]);
  const [newNote, setNewNote] = useState("");
  const [adding, setAdding] = useState(false);

  const fetchNotes = async () => {
    const { data } = await supabase
      .from("patient_notes")
      .select("*")
      .eq("patient_id", patientId)
      .order("created_at", { ascending: false });

    if (data) {
      // Fetch author names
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

      {notes.length === 0 ? (
        <p className="text-muted-foreground">No notes yet.</p>
      ) : (
        <div className="space-y-2">
          {notes.map((note) => (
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
