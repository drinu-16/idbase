import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export type AppRole = "FY" | "BST" | "HST" | "RS" | "Consultant";

export interface RolePermissions {
  canWrite: boolean;
  canDelete: boolean;
  canAccessAdmin: boolean;
  canWriteConsults: boolean;
}

const ROLE_PERMISSIONS: Record<AppRole, RolePermissions> = {
  FY: { canWrite: true, canDelete: true, canAccessAdmin: false, canWriteConsults: false },
  BST: { canWrite: true, canDelete: true, canAccessAdmin: false, canWriteConsults: false },
  HST: { canWrite: true, canDelete: true, canAccessAdmin: true, canWriteConsults: true },
  RS: { canWrite: true, canDelete: true, canAccessAdmin: true, canWriteConsults: true },
  Consultant: { canWrite: true, canDelete: true, canAccessAdmin: true, canWriteConsults: true },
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

  const permissions = ROLE_PERMISSIONS[role];

  return { role, permissions, loading, refetch: fetchRole };
}
