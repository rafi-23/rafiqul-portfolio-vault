import { cookies } from "next/headers";
import type { Metadata } from "next";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { ADMIN_SESSION_COOKIE, verifySessionToken } from "@/lib/adminSession";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  const authenticated = verifySessionToken(token);

  return (
    <div className="min-h-screen bg-background text-foreground">
      {authenticated ? <AdminDashboard /> : <AdminLoginForm />}
    </div>
  );
}
