import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { FileText, Pencil, Printer, Save, Trash2, X } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Link } from "react-router-dom";

interface Letter {
  id: string;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
}

export default function DischargeLettersTab({ patientId }: { patientId: string }) {
  const [letters, setLetters] = useState<Letter[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");

  const fetchLetters = async () => {
    const { data } = await supabase
      .from("discharge_letters")
      .select("id, title, content, created_at, updated_at")
      .eq("patient_id", patientId)
      .order("created_at", { ascending: false });
    setLetters(data || []);
    setLoading(false);
  };

  useEffect(() => { fetchLetters(); }, [patientId]);

  const startEdit = (letter: Letter) => {
    setEditingId(letter.id);
    setEditContent(letter.content);
  };

  const cancelEdit = () => { setEditingId(null); setEditContent(""); };

  const saveEdit = async () => {
    if (!editingId) return;
    const { error } = await supabase.from("discharge_letters").update({ content: editContent }).eq("id", editingId);
    if (error) { toast.error("Failed to save"); return; }
    toast.success("Letter updated");
    setEditingId(null);
    fetchLetters();
  };

  const deleteLetter = async (id: string) => {
    const { error } = await supabase.from("discharge_letters").delete().eq("id", id);
    if (error) { toast.error("Failed to delete"); return; }
    toast.success("Letter deleted");
    fetchLetters();
  };

  if (loading) return <div className="text-center text-muted-foreground py-8">Loading...</div>;

  if (letters.length === 0) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          <FileText className="mx-auto mb-2 h-8 w-8 opacity-40" />
          No discharge letters yet.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {letters.map((letter) => (
        <Card key={letter.id}>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium text-sm">{letter.title}</h3>
                <p className="text-xs text-muted-foreground">
                  Created {new Date(letter.created_at).toLocaleDateString()} · Updated {new Date(letter.updated_at).toLocaleDateString()}
                </p>
              </div>
              <div className="flex items-center gap-1">
                {editingId === letter.id ? (
                  <>
                    <Button size="sm" variant="ghost" onClick={cancelEdit}><X className="h-3.5 w-3.5" /></Button>
                    <Button size="sm" onClick={saveEdit}><Save className="h-3.5 w-3.5 mr-1" /> Save</Button>
                  </>
                ) : (
                  <>
                    <Button size="sm" variant="ghost" onClick={() => startEdit(letter)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Link to={`/patient/${patientId}/letter/${letter.id}/print`}>
                      <Button size="sm" variant="ghost"><Printer className="h-3.5 w-3.5" /></Button>
                    </Link>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button size="sm" variant="ghost"><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete this letter?</AlertDialogTitle>
                          <AlertDialogDescription>This cannot be undone.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={() => deleteLetter(letter.id)}>Delete</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </>
                )}
              </div>
            </div>

            {editingId === letter.id ? (
              <Textarea value={editContent} onChange={(e) => setEditContent(e.target.value)} rows={20} className="font-mono text-xs" />
            ) : (
              <pre className="whitespace-pre-wrap text-sm bg-muted/30 rounded p-3 max-h-60 overflow-y-auto">{letter.content}</pre>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
