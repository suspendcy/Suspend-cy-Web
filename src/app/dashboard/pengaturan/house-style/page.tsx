import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { HouseStyleEditor } from "@/components/house-style/HouseStyleEditor";
import type { Ref, Rules } from "@/lib/house-style";
export const metadata = { title: "House Style · Suspend-cy" };
/** Pengaturan → House Style. Owner mengedit (draf otomatis, terbit = versi baru). Tim membaca sebagai acuan kerja. */
export default async function HouseStylePage() {
  const me = await requireRole(["owner", "tim"], "/dashboard/pengaturan/house-style");
  const sb = supabaseServer(), owner = me.role === "owner";
  const [{ data: active }, { data: versions }, { data: refs }, draftRes, { data: clients }] = await Promise.all([
    sb.from("house_style").select("id,version,rules").is("client_id", null).eq("is_active", true).maybeSingle(),
    sb.from("house_style").select("id,version,title,notes,is_active,created_at").is("client_id", null).order("version", { ascending: false }),
    sb.from("house_refs").select("*").is("client_id", null).order("featured", { ascending: false }).order("sort"),
    owner ? sb.from("house_style_drafts").select("rules,updated_at").eq("scope", "agency").maybeSingle() : Promise.resolve({ data: null }),
    sb.from("clients").select("id,name").order("name")
  ]);
  const withThumbs = await Promise.all(((refs ?? []) as Ref[]).map(async (r) => ({ ...r, thumb: r.storage_path ? (await sb.storage.from("assets").createSignedUrl(r.storage_path, 3600)).data?.signedUrl ?? null : r.url })));
  return <HouseStyleEditor canEdit={owner} active={active as { id: string; version: number; rules: Rules } | null} draft={(draftRes.data as { rules: Rules; updated_at: string } | null) ?? null}
    versions={versions ?? []} refs={withThumbs} clients={clients ?? []} />;
}
