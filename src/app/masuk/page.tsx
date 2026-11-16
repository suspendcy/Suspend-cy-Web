import { PublicHeader } from "@/components/PublicHeader";
import { LoginForm } from "./LoginForm";
export const metadata = { title: "Sign in · Suspend-cy" };
export default function Masuk({ searchParams }: { searchParams: { next?: string; error?: string } }) {
  return <div className="light"><PublicHeader /><main className="wrap" style={{ maxWidth: 440, padding: "48px 16px" }}>
    <h1>Sign in</h1><p className="mute">We will email you a sign-in link. No password needed.</p>
    {searchParams.error && <p className="err">This link has expired. Request a new one below.</p>}
    <LoginForm next={searchParams.next} />
  </main></div>;
}
