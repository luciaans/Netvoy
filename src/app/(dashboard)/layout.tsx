import { redirect } from "next/navigation";
import { status } from "@/lib/auth";
import Nav from "@/components/Nav";
import DotField from "@/components/DotField";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await status();
  if (!session.authenticated)
    redirect(session.needsSetup ? "/setup" : "/login");
  return (
    <>
      <DotField />
      <Nav role={session.user!.role} />
      <main className="workspace">{children}</main>
    </>
  );
}
