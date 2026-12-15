import "server-only";

import { requireSupabaseRenderContext } from "@/lib/supabase/server";
import { mapDraftRow } from "@/services/drafts/draft-mappers";
import type { DraftRecord, DraftScope } from "@/types/draft";

export async function getCurrentUserDraft<TPayload>(
  scope: DraftScope,
  entityId?: string | null,
): Promise<DraftRecord<TPayload> | null> {
  const { supabase, user } = await requireSupabaseRenderContext();

  let query = supabase
    .from("drafts")
    .select("*")
    .eq("user_id", user.id)
    .eq("scope", scope)
    .order("updated_at", { ascending: false })
    .limit(1);

  query = entityId ? query.eq("entity_id", entityId) : query.is("entity_id", null);

  const { data, error } = await query.maybeSingle();

  if (error) throw new Error("Falha ao carregar dados de trabalho.");
  return data ? mapDraftRow<TPayload>(data) : null;
}
