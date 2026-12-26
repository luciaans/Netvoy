import { redirect } from "next/navigation";
import { status } from "@/lib/auth";
import Auth from "@/components/Auth";
export default async function Page() {
  const session = await status();
  if (session.authenticated) redirect("/");
  if (!session.needsSetup) redirect("/login");
  return <Auth setup />;
}
