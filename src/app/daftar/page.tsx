import { supabaseServer } from "@/lib/supabase/server";
import { PublicHeader } from "@/components/PublicHeader";
import { RegistrationForm } from "./RegistrationForm";
export const metadata = { title: "Start a project · Suspend-cy" };
export default async function Daftar() {
  const { data } = await supabaseServer().from("services").select("id,kind,name,category,description,needs_brief").eq("visible", true).order("sort");
  return <div className="light"><PublicHeader /><main className="wrap" style={{ maxWidth: 720, padding: "32px 16px 64px" }}>
    <h1>Tell us about your project</h1><p className="mute">Four short steps, about 3 minutes. Your answers are saved automatically on this device.</p>
    <RegistrationForm services={data ?? []} />
  </main></div>;
}
