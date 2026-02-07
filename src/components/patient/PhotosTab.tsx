import { useEffect, useState, useRef, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Plus, Trash2, FileIcon } from "lucide-react";
import { toast } from "sonner";
import type { Tables } from "@/integrations/supabase/types";
import InvestigationToolbar from "@/components/patient/InvestigationToolbar";

type Photo = Tables<"photos">;

const SORT_OPTIONS = [
  { value: "date-desc", label: "Newest first" },
  { value: "date-asc", label: "Oldest first" },
  { value: "alpha", label: "A → Z" },
  { value: "alpha-desc", label: "Z → A" },
];

function getFileExtension(name: string) {
  const ext = name.split(".").pop()?.toUpperCase() || "FILE";
  return ext;
}

export default function PhotosTab({ patientId }: { patientId: string }) {
  const { user } = useAuth();
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Toolbar state
  const [search, setSearch] = useState("");
  const [selectedFilters, setSelectedFilters] = useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = useState("date-desc");
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);

  const fetchPhotos = async () => {
    const { data } = await supabase
      .from("photos")
      .select("*")
      .eq("patient_id", patientId)
      .order("created_at", { ascending: false });
    setPhotos(data || []);
  };

  useEffect(() => { fetchPhotos(); }, [patientId]);

  const filterItems = useMemo(() => {
    const exts = new Set(photos.map((p) => getFileExtension(p.file_name)));
    return Array.from(exts).sort();
  }, [photos]);

  const filteredPhotos = useMemo(() => {
    let filtered = photos;
    if (search) {
      const q = search.toLowerCase();
      filtered = filtered.filter((p) => p.file_name.toLowerCase().includes(q));
    }
    if (selectedFilters.size > 0) {
      filtered = filtered.filter((p) => selectedFilters.has(getFileExtension(p.file_name)));
    }
    const sorted = [...filtered];
    switch (sortBy) {
      case "date-asc": sorted.sort((a, b) => a.created_at.localeCompare(b.created_at)); break;
      case "date-desc": sorted.sort((a, b) => b.created_at.localeCompare(a.created_at)); break;
      case "alpha": sorted.sort((a, b) => a.file_name.localeCompare(b.file_name)); break;
      case "alpha-desc": sorted.sort((a, b) => b.file_name.localeCompare(a.file_name)); break;
    }
    return sorted;
  }, [photos, search, selectedFilters, sortBy]);

  const toggleFilter = (name: string) => {
    setSelectedFilters((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name); else next.add(name);
      return next;
    });
  };

  const uploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const path = `${patientId}/${Date.now()}-${file.name}`;
    const { error: uploadError } = await supabase.storage.from("patient-photos").upload(path, file);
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
        groupStoragePrefix="attachments"
        activeGroupId={activeGroupId}
        onActiveGroupChange={setActiveGroupId}
        onApplyGroup={setSelectedFilters}
        searchPlaceholder="Search attachments..."
      />

      <div>
        <input ref={fileRef} type="file" className="hidden" onChange={uploadPhoto} />
        <Button onClick={() => fileRef.current?.click()} disabled={uploading} size="sm">
          <Plus className="mr-1 h-4 w-4" /> {uploading ? "Uploading..." : "Upload Attachment"}
        </Button>
      </div>

      {filteredPhotos.length === 0 ? (
        <div className="flex flex-col items-center py-12 text-muted-foreground">
          <FileIcon className="mb-2 h-10 w-10" />
          <p>No attachments found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {filteredPhotos.map((photo) => {
            const url = getUrl(photo.storage_path);
            const isImage = /\.(jpe?g|png|gif|webp|bmp|svg)$/i.test(photo.file_name);
            return (
              <Card key={photo.id} className="group relative overflow-hidden">
                <CardContent className="p-0">
                  {isImage ? (
                    <img src={url} alt={photo.file_name} className="aspect-square w-full object-cover" />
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
