import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Badge } from "@/components/ui/badge";
import { Check, FolderPlus, Trash2, Star } from "lucide-react";
import { toast } from "sonner";

export interface FilterGroup {
  id: string;
  name: string;
  tests: string[];
}

interface FilterGroupManagerProps {
  patientId: string;
  availableTests: string[];
  onApplyGroup: (tests: Set<string>) => void;
  activeGroupId: string | null;
  onActiveGroupChange: (id: string | null) => void;
}

const getStorageKey = (patientId: string) => `filter-groups-${patientId}`;

export function useFilterGroups(patientId: string) {
  const [groups, setGroups] = useState<FilterGroup[]>(() => {
    try {
      const saved = localStorage.getItem(getStorageKey(patientId));
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const persist = (next: FilterGroup[]) => {
    setGroups(next);
    localStorage.setItem(getStorageKey(patientId), JSON.stringify(next));
  };

  const addGroup = (group: FilterGroup) => persist([...groups, group]);
  const deleteGroup = (id: string) => persist(groups.filter((g) => g.id !== id));

  return { groups, addGroup, deleteGroup };
}

export default function FilterGroupManager({
  patientId,
  availableTests,
  onApplyGroup,
  activeGroupId,
  onActiveGroupChange,
}: FilterGroupManagerProps) {
  const { groups, addGroup, deleteGroup } = useFilterGroups(patientId);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [selectedTests, setSelectedTests] = useState<Set<string>>(new Set());

  const toggleTest = (name: string) => {
    setSelectedTests((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const handleCreate = () => {
    if (!groupName.trim()) {
      toast.error("Enter a group name");
      return;
    }
    if (selectedTests.size === 0) {
      toast.error("Select at least one test");
      return;
    }
    const newGroup: FilterGroup = {
      id: crypto.randomUUID(),
      name: groupName.trim(),
      tests: Array.from(selectedTests),
    };
    addGroup(newGroup);
    toast.success(`Group "${newGroup.name}" created`);
    setGroupName("");
    setSelectedTests(new Set());
    setDialogOpen(false);
  };

  const handleApply = (group: FilterGroup) => {
    if (activeGroupId === group.id) {
      onActiveGroupChange(null);
      onApplyGroup(new Set());
    } else {
      onActiveGroupChange(group.id);
      onApplyGroup(new Set(group.tests));
    }
  };

  const handleDelete = (id: string) => {
    if (activeGroupId === id) {
      onActiveGroupChange(null);
      onApplyGroup(new Set());
    }
    deleteGroup(id);
    toast.success("Group deleted");
  };

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {groups.map((group) => (
        <Badge
          key={group.id}
          variant={activeGroupId === group.id ? "default" : "outline"}
          className="cursor-pointer gap-1 pr-1 select-none"
        >
          <button
            type="button"
            className="flex items-center gap-1"
            onClick={() => handleApply(group)}
          >
            <Star className="h-3 w-3" />
            {group.name}
            <span className="text-[10px] opacity-70">({group.tests.length})</span>
          </button>
          <button
            type="button"
            className="ml-0.5 rounded p-0.5 hover:bg-destructive/20"
            onClick={(e) => {
              e.stopPropagation();
              handleDelete(group.id);
            }}
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </Badge>
      ))}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogTrigger asChild>
          <Button variant="ghost" size="sm" className="h-7 text-xs gap-1">
            <FolderPlus className="h-3.5 w-3.5" />
            New Group
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Filter Group</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Input
              placeholder="Group name (e.g. Liver Panel)"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Select investigations to include ({selectedTests.size} selected)
            </p>
            <Command className="border border-border rounded-md">
              <CommandInput placeholder="Search tests..." />
              <CommandList className="max-h-48">
                <CommandEmpty>No tests found.</CommandEmpty>
                <CommandGroup>
                  {availableTests.map((name) => (
                    <CommandItem
                      key={name}
                      value={name}
                      onSelect={() => toggleTest(name)}
                      className="flex items-center gap-2"
                    >
                      <div
                        className={`flex h-4 w-4 items-center justify-center rounded border ${
                          selectedTests.has(name)
                            ? "bg-primary border-primary"
                            : "border-muted-foreground/30"
                        }`}
                      >
                        {selectedTests.has(name) && (
                          <Check className="h-3 w-3 text-primary-foreground" />
                        )}
                      </div>
                      <span>{name}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
            <Button onClick={handleCreate} className="w-full">
              Create Group
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
