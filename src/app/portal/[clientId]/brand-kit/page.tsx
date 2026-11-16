import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { supabaseServer } from "@/lib/supabase/server";
import { PublicHeader } from "@/components/PublicHeader";
import { BrandKitForm, type Kit, type Asset } from "./BrandKitForm";
import { igEnabled } from "@/lib/integrations/instagram";
import { metaEnabled } from "@/lib/integrations/meta";
export default async function BrandKit({ params, searchParams }: { params: { clientId: string }; searchParams: { ig?: string; meta?: string } }) {
  await requireRole(["klien", "owner"], `/portal/${params.clientId}/brand-kit`);
  const sb = supabaseServer();
  const [{ data: kit }, { data: assets }, { data: igs }, { data: c }] = await Promise.all([
    sb.from("brand_profiles").select("*").eq("client_id", params.clientId).maybeSingle(),
    sb.from("assets").select("id,kind,label,url,storage_path,mime").eq("client_id", params.clientId).in("kind", ["logo", "icon", "reference", "social"]).order("created_at"),
    sb.from("ig_status").select("username").eq("client_id", params.clientId).maybeSingle(),
    sb.from("clients").select("name").eq("id", params.clientId).maybeSingle()
  ]);
  const { data: info } = await sb.rpc("ig_connection_info", { p_client: params.clientId });
  const ci = ((info as { via: string | null; page_name: string | null; can_publish: boolean; last_error: string | null }[] | null) ?? [])[0];
  if (!kit || !c) notFound();
  const signed = await Promise.all((assets ?? []).map(async (a: Asset) => a.storage_path ? { ...a, signed_url: (await sb.storage.from("assets").createSignedUrl(a.storage_path, 600)).data?.signedUrl ?? null } : a));
  return <div className="light"><PublicHeader /><main className="wrap" style={{ maxWidth: 820, padding: "32px 16px 64px" }}>
    <p className="mute small"><Link href={`/portal/${params.clientId}`}>{c.name}</Link> / Brand kit</p>
    <h1>Brand kit</h1><p className="mute">The information we need so every design reflects your brand from the start. It does not need to be complete now; you can save and continue at any time.</p>
    <BrandKitForm clientId={params.clientId} kit={kit as Kit} assets={signed} ig={{ enabled: igEnabled(), username: (igs as { username: string | null } | null)?.username ?? null, status: searchParams.ig ?? null, meta: { enabled: metaEnabled(), status: searchParams.meta ?? null, page: ci?.page_name ?? null, canPublish: !!ci?.can_publish, via: ci?.via ?? null, error: ci?.last_error ?? null } }} />
  </main></div>;
}
