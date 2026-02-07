import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Trash2, FileIcon, ImageIcon } from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";

type Photo = Tables<"photos">;

export default function PhotosTab({ patientId }: { patientId: string }) {
  const { user } = useAuth();
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const fetchPhotos = async () => {
    const { data } = await supabase
      .from("photos")
      .select("*")
      .eq("patient_id", patientId)
      .order("created_at", { ascending: false });
    setPhotos(data || []);
  };

  useEffect(() => { fetchPhotos(); }, [patientId]);

  const uploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);

    const path = `${patientId}/${Date.now()}-${file.name}`;
    const { error: uploadError } = await supabase.storage
      .from("patient-photos")
      .upload(path, file);

    if (uploadError) { toast.error(uploadError.message); setUploading(false); return; }

    const { error: dbError } = await supabase.from("photos").insert({
      patient_id: patientId,
      storage_path: path,
      file_name: file.name,
      uploaded_by: user?.id,
    });

    if (dbError) toast.error(dbError.message);
    else { toast.success("Attachment uploaded"); fetchPhotos(); }
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
  };

  const deletePhoto = async (photo: Photo) => {
    await supabase.storage.from("patient-photos").remove([photo.storage_path]);
    await supabase.from("photos").delete().eq("id", photo.id);
    fetchPhotos();
  };

  const getUrl = (path: string) => {
    const { data } = supabase.storage.from("patient-photos").getPublicUrl(path);
    return data.publicUrl;
  };

  return (
    <div className="space-y-4">
      <div>
        <input ref={fileRef} type="file" className="hidden" onChange={uploadPhoto} />
        <Button onClick={() => fileRef.current?.click()} disabled={uploading} size="sm">
          <Plus className="mr-1 h-4 w-4" /> {uploading ? "Uploading..." : "Upload Attachment"}
        </Button>
      </div>

      {photos.length === 0 ? (
        <div className="flex flex-col items-center py-12 text-muted-foreground">
          <FileIcon className="mb-2 h-10 w-10" />
          <p>No attachments yet.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {photos.map((photo) => {
            const url = getUrl(photo.storage_path);
            const isImage = /\.(jpe?g|png|gif|webp|bmp|svg)$/i.test(photo.file_name);
            return (
              <Card key={photo.id} className="group relative overflow-hidden">
                <CardContent className="p-0">
                  {isImage ? (
                    <img
                      src={url}
                      alt={photo.file_name}
                      className="aspect-square w-full object-cover"
                    />
                  ) : (
                    <a href={url} target="_blank" rel="noopener noreferrer" className="flex flex-col items-center justify-center aspect-square w-full bg-muted hover:bg-muted/80 transition-colors">
                      <FileIcon className="h-10 w-10 text-muted-foreground mb-2" />
                      <span className="text-xs text-muted-foreground text-center px-2 truncate max-w-full">{photo.file_name}</span>
                    </a>
                  )}
                  <Button
                    variant="destructive"
                    size="icon"
                    className="absolute right-2 top-2 h-7 w-7 opacity-0 transition-opacity group-hover:opacity-100"
                    onClick={(e) => { e.stopPropagation(); deletePhoto(photo); }}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
