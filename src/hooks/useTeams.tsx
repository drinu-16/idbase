import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";

export interface Team {
  id: string;
  name: string;
  created_by: string | null;
  created_at: string;
}

const STORAGE_KEY = "default-team-id";

export function useTeams() {
  const { user } = useAuth();
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTeamId, setSelectedTeamIdState] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) || null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  const setSelectedTeamId = (id: string | null) => {
    setSelectedTeamIdState(id);
    if (id) {
      localStorage.setItem(STORAGE_KEY, id);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  };

  const fetchTeams = async () => {
    if (!user) return;

    const { data: teamsData } = await supabase
      .from("teams")
      .select("*")
      .order("name");

    const list = teamsData || [];
    setTeams(list);

    // If saved team is still valid, keep it; otherwise pick first
    if (selectedTeamId && list.some((t) => t.id === selectedTeamId)) {
      // keep current selection
    } else if (list.length > 0) {
      setSelectedTeamId(list[0].id);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchTeams();
  }, [user]);

  const selectedTeam = teams.find((t) => t.id === selectedTeamId) || null;

  return { teams, selectedTeam, selectedTeamId, setSelectedTeamId, loading, refetch: fetchTeams };
}
