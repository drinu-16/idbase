import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { toast } from "sonner";
import type { AppRole } from "@/hooks/useUserRole";

const ALL_ROLES: { value: AppRole; label: string; description: string }[] = [
  { value: "FY", label: "FY", description: "Foundation Year – Read only" },
  { value: "BST", label: "BST", description: "Basic Specialist Trainee – Read/Write/Delete" },
  { value: "HST", label: "HST", description: "Higher Specialist Trainee – Full access" },
  { value: "RS", label: "RS", description: "Registrar/Specialist – Full access" },
  { value: "Consultant", label: "Consultant", description: "Consultant – Full access" },
];

interface Props {
  currentRole: AppRole;
  onChangeRole: (role: AppRole, password: string) => Promise<{ success: boolean; error?: string }>;
}

export default function RoleSelector({ currentRole, onChangeRole }: Props) {
  const [open, setOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState<AppRole | null>(null);
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSelectRole = (role: AppRole) => {
    if (role === currentRole) return;
    if (role === "FY") {
      // FY needs no password
      handleSubmit(role, "");
      return;
    }
    setSelectedRole(role);
    setPassword("");
  };

  const handleSubmit = async (role: AppRole, pwd: string) => {
    setSubmitting(true);
    const result = await onChangeRole(role, pwd);
    setSubmitting(false);
    if (result.success) {
      toast.success(`Role changed to ${role}`);
      setSelectedRole(null);
      setPassword("");
      setOpen(false);
    } else {
      toast.error(result.error || "Failed to change role");
    }
  };

  const roleColor: Record<AppRole, string> = {
    FY: "bg-muted text-muted-foreground",
    BST: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
    HST: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
    RS: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
    Consultant: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  };

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setSelectedRole(null); setPassword(""); } }}>
      <PopoverTrigger asChild>
        <button className="cursor-pointer">
          <Badge className={`${roleColor[currentRole]} hover:opacity-80 transition-opacity`}>
            {currentRole}
          </Badge>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72" align="start">
        {!selectedRole ? (
          <div className="space-y-1">
            <p className="text-sm font-medium mb-2">Select Role</p>
            {ALL_ROLES.map((r) => (
              <button
                key={r.value}
                onClick={() => handleSelectRole(r.value)}
                disabled={r.value === currentRole}
                className={`w-full text-left rounded-md px-3 py-2 text-sm hover:bg-secondary/50 disabled:opacity-50 disabled:cursor-not-allowed ${
                  r.value === currentRole ? "bg-secondary" : ""
                }`}
              >
                <span className="font-medium">{r.label}</span>
                <span className="block text-xs text-muted-foreground">{r.description}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm font-medium">Enter password for {selectedRole}</p>
            <div className="space-y-1">
              <Label htmlFor="role-password">Password</Label>
              <Input
                id="role-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSubmit(selectedRole, password)}
                autoFocus
              />
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setSelectedRole(null)} className="flex-1">
                Back
              </Button>
              <Button
                size="sm"
                onClick={() => handleSubmit(selectedRole, password)}
                disabled={!password || submitting}
                className="flex-1"
              >
                {submitting ? "..." : "Confirm"}
              </Button>
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
