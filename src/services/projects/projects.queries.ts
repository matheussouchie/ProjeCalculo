import "server-only";

import { requireSupabaseRenderContext } from "@/lib/supabase/server";

import { mapProjectToCompletedProjectValues } from "@/services/projects/project-mappers";

export async function getCurrentUserProjectForEditing(projectId: string) {
  const { supabase, user } = await requireSupabaseRenderContext();

  const { data, error } = await supabase
    .from("projects")
    .select(
      "id,prediction_id,name,total_square_meters,predicted_days,actual_days,complexity_score,calculation_mode,created_at,updated_at,completed_at,project_rooms(id,project_id,user_room_id,room_type,room_label,quantity,square_meters,weight_used,complexity_points)",
    )
    .eq("id", projectId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw new Error("Falha ao carregar dados de trabalho.");
  if (!data) {
    return null;
  }

  return mapProjectToCompletedProjectValues(data);
}
