import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export type AppRole = "FY" | "BST" | "HST" | "RS" | "Consultant";

export interface RolePermissions {
  canWrite: boolean;
  canDelete: boolean;
}

const ROLE_PERMISSIONS: Record<AppRole, RolePermissions> = {
  FY: { canWrite: false, canDelete: false },
  BST: { canWrite: true, canDelete: true },
  HST: { canWrite: true, canDelete: true },
  RS: { canWrite: true, canDelete: true },
  Consultant: { canWrite: true, canDelete: true },
};

export function useUserRole() {
  const { user } = useAuth();
  const [role, setRole] = useState<AppRole>("FY");
  const [loading, setLoading] = useState(true);

  const fetchRole = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();
    if (data?.role) setRole(data.role as AppRole);
    setLoading(false);
  };

  useEffect(() => {
    fetchRole();
  }, [user]);

  const changeRole = async (newRole: AppRole, password: string): Promise<{ success: boolean; error?: string }> => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return { success: false, error: "Not authenticated" };

    const res = await supabase.functions.invoke("change-role", {
      body: { role: newRole, password },
    });

    if (res.error) return { success: false, error: res.error.message };
    if (res.data?.error) return { success: false, error: res.data.error };

    setRole(newRole);
    return { success: true };
  };

  const permissions = ROLE_PERMISSIONS[role];

  return { role, permissions, loading, changeRole, refetch: fetchRole };
}
