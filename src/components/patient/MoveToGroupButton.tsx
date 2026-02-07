import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { FolderInput, Check } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface MoveToGroupButtonProps {
  testName: string;
  currentGroup: string;
  availableGroups: string[];
  onMoved: (testName: string, fromGroup: string, toGroup: string) => void;
}

export default function MoveToGroupButton({
  testName,
  currentGroup,
  availableGroups,
  onMoved,
}: MoveToGroupButtonProps) {
  const [open, setOpen] = useState(false);

  const handleMove = async (targetGroup: string) => {
    if (targetGroup === currentGroup) {
      setOpen(false);
      return;
    }

    try {
      // Upsert override in the database so AI learns
      const { error } = await supabase
        .from("blood_test_group_overrides" as any)
        .upsert(
          { test_name: testName, group_name: targetGroup, created_by: (await supabase.auth.getUser()).data.user?.id },
          { onConflict: "test_name" }
        );

      if (error) throw error;

      onMoved(testName, currentGroup, targetGroup);
      toast.success(`Moved "${testName}" to ${targetGroup}`);
    } catch (err: any) {
      toast.error(err.message || "Failed to move test");
    }

    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6"
          onClick={(e) => {
            e.stopPropagation();
            setOpen(true);
          }}
          title="Move to group"
        >
          <FolderInput className="h-3 w-3 text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-52 p-0" align="start" onClick={(e) => e.stopPropagation()}>
        <Command>
          <CommandInput placeholder="Select group..." />
          <CommandList>
            <CommandEmpty>No groups found.</CommandEmpty>
            <CommandGroup>
              {availableGroups.map((group) => (
                <CommandItem
                  key={group}
                  value={group}
                  onSelect={() => handleMove(group)}
                  className="flex items-center gap-2"
                >
                  {group === currentGroup && <Check className="h-3 w-3" />}
                  <span className={group === currentGroup ? "font-medium" : ""}>{group}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
