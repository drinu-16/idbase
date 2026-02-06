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

export function useTeams() {
  const { user } = useAuth();
  const [teams, setTeams] = useState<Team[]>([]);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchTeams = async () => {
    if (!user) return;

    const { data: teamsData } = await supabase
      .from("teams")
      .select("*")
      .order("name");

    setTeams(teamsData || []);
    if (!selectedTeamId && teamsData && teamsData.length > 0) {
      setSelectedTeamId(teamsData[0].id);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchTeams();
  }, [user]);

  const selectedTeam = teams.find((t) => t.id === selectedTeamId) || null;

  return { teams, selectedTeam, selectedTeamId, setSelectedTeamId, loading, refetch: fetchTeams };
}
