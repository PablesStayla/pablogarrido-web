"use client";

import type { ReactNode } from "react";
import { AdminToast } from "@/components/admin/admin-toast";
import { AdminWorkspace } from "@/components/admin/admin-workspace";
import { AdminCommandPalette } from "@/components/admin/command-palette";
import { AdminFormGuard } from "@/components/admin/form-guard";
import { AdminShortcuts } from "@/components/admin/shortcuts";
import { ThemeToggle } from "@/components/theme-toggle";

export { AdminWorkspace };

/**
 * Shell administrativo compuesto sobre AdminWorkspace (estado elevado en contexto,
 * sin prop drilling booleano entre Topbar, Rail, Palette y Shortcuts).
 */
export function AdminShell({
  email,
  unread,
  pendingSuggestions,
  children,
}: {
  email: string;
  unread: number;
  pendingSuggestions: number;
  children: ReactNode;
}) {
  return (
    <AdminWorkspace.Provider email={email} unread={unread} pendingSuggestions={pendingSuggestions}>
      <AdminWorkspace.Rail />
      <AdminWorkspace.Frame>
        <AdminWorkspace.Topbar>
          <AdminWorkspace.SearchTrigger />
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
          <AdminWorkspace.AccountMenu />
        </AdminWorkspace.Topbar>
        <AdminWorkspace.Main>{children}</AdminWorkspace.Main>
      </AdminWorkspace.Frame>
      <AdminCommandPalette />
      <AdminShortcuts />
      <AdminToast />
      <AdminFormGuard />
    </AdminWorkspace.Provider>
  );
}
