import { AdminShell } from "@/components/admin/admin-shell";
import { requireAdminPage } from "@/lib/admin-session";
import { adminPendingSuggestionCount, adminUnreadMessageCount } from "@/lib/data";

export default async function AdminPanelLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await requireAdminPage();
  const unread = await adminUnreadMessageCount();
  // Badge "Mejora IA": si la tabla ai_suggestions aún no existe (migración
  // 0005 pendiente de aplicar), el panel sigue funcionando sin badge.
  const pendingSuggestions = await adminPendingSuggestionCount().catch(() => 0);

  return (
    <AdminShell email={session.email} unread={unread} pendingSuggestions={pendingSuggestions}>
      {children}
    </AdminShell>
  );
}
