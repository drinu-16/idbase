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

    // Get teams the user is a member of
    const { data: memberRows } = await supabase
      .from("team_members")
      .select("team_id")
      .eq("user_id", user.id);

    const teamIds = (memberRows || []).map((m) => m.team_id);

    if (teamIds.length === 0) {
      // Auto-create a default team for the user
      const { data: newTeam, error } = await supabase
        .from("teams")
        .insert({ name: "My Team", created_by: user.id })
        .select()
        .single();

      if (newTeam && !error) {
        await supabase.from("team_members").insert({
          team_id: newTeam.id,
          user_id: user.id,
          role: "admin",
        });
        setTeams([newTeam]);
        setSelectedTeamId(newTeam.id);
      }
      setLoading(false);
      return;
    }

    const { data: teamsData } = await supabase
      .from("teams")
      .select("*")
      .in("id", teamIds)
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
