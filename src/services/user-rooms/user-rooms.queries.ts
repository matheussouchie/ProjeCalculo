import "server-only";

import { requireSupabaseRenderContext } from "@/lib/supabase/server";
import {
  getFallbackCalculatorRoomOptions,
  mapUserRoomToCalculatorOption,
} from "@/services/user-rooms/user-room-mappers";

export async function getCurrentUserRooms() {
  const { supabase, user } = await requireSupabaseRenderContext();

  const { data, error } = await supabase
    .from("user_rooms")
    .select("*")
    .eq("user_id", user.id)
    .order("is_active", { ascending: false })
    .order("name", { ascending: true });

  if (error) throw new Error("Falha ao carregar dados de trabalho.");
  return data ?? [];
}

export async function getCurrentUserActiveRoomOptions() {
  const rooms = await getCurrentUserRooms();
  const activeRooms = rooms.filter((room) => room.is_active);

  if (activeRooms.length === 0) {
    return getFallbackCalculatorRoomOptions();
  }

  return activeRooms.map(mapUserRoomToCalculatorOption);
}
