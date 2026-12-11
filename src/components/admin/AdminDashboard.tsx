"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminBackupTab } from "./AdminBackupTab";
import { AdminProfileTab } from "./AdminProfileTab";
import { AdminSectionsTab } from "./AdminSectionsTab";
import { AdminVaultItemsTab } from "./AdminVaultItemsTab";

const TABS = [
  { id: "vault-items", label: "Vault Items" },
  { id: "profile", label: "Profile & Site" },
  { id: "sections", label: "Custom Sections" },
  { id: "backup", label: "Backup / Export / Import" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function AdminDashboard() {
  const router = useRouter();
  const [tab, setTab] = useState<TabId>("vault-items");

  async function handleLogout(): Promise<void> {
    await fetch("/api/admin/logout", { method: "POST" });
    router.refresh();
  }

  return (
    <div>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-4">
        <h1 className="text-lg font-semibold text-foreground">Admin</h1>
        <div className="flex items-center gap-3">
          <Link href="/" className="text-sm text-foreground/60 hover:text-foreground">
            View site
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-full border border-border px-3 py-1.5 text-sm text-foreground hover:border-accent"
          >
            Log out
          </button>
        </div>
      </header>

      <nav className="flex flex-wrap gap-1 border-b border-border px-6 py-2">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            aria-pressed={tab === item.id}
            className={`rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
              tab === item.id ? "bg-accent text-accent-foreground" : "text-foreground/70 hover:text-foreground"
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <div className="px-6 py-6">
        {tab === "vault-items" && <AdminVaultItemsTab />}
        {tab === "profile" && <AdminProfileTab />}
        {tab === "sections" && <AdminSectionsTab />}
        {tab === "backup" && <AdminBackupTab />}
      </div>
    </div>
  );
}
