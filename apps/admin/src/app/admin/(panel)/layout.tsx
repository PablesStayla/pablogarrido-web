import { AdminShell } from "@/components/admin/admin-shell";
import { requireAdminPage } from "@/lib/admin-session";
import { adminUnreadMessageCount } from "@/lib/data";

export default async function AdminPanelLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await requireAdminPage();
  const unread = await adminUnreadMessageCount();

  return (
    <AdminShell email={session.email} unread={unread}>
      {children}
    </AdminShell>
  );
}
