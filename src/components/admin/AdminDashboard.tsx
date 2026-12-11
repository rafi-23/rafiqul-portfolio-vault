"use client";

import { ArrowUpRight, LogOut } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AdminBackupTab } from "./AdminBackupTab";
import { AdminMessagesTab } from "./AdminMessagesTab";
import { AdminProfileTab } from "./AdminProfileTab";
import { AdminSectionsTab } from "./AdminSectionsTab";
import { AdminVaultItemsTab } from "./AdminVaultItemsTab";

const TABS = [
  {
    id: "vault-items",
    label: "Vault Items",
    title: "Vault items",
    description: "Add, edit and reorder projects, recordings, documents, links, events and CVs.",
  },
  {
    id: "profile",
    label: "Profile & Site",
    title: "Profile & site",
    description: "Identity, role tracks, contact links, and which core sections appear — in what order.",
  },
  {
    id: "sections",
    label: "Custom Sections",
    title: "Custom sections",
    description: "Compose your own sections as cards, a list, a timeline, or a media grid.",
  },
  {
    id: "messages",
    label: "Messages",
    title: "Messages",
    description: "Notes sent through the contact form — read, reply, mark and delete.",
  },
  {
    id: "backup",
    label: "Backup",
    title: "Backup, export & import",
    description: "Download a full copy of your edits, or restore from a previous export.",
  },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function AdminDashboard() {
  const router = useRouter();
  const [tab, setTab] = useState<TabId>("vault-items");
  const active = TABS.find((item) => item.id === tab) ?? TABS[0];
  const activePosition = TABS.findIndex((item) => item.id === tab);

  async function handleLogout(): Promise<void> {
    await fetch("/api/admin/logout", { method: "POST" });
    router.refresh();
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-3 lg:px-10">
          <div className="flex items-baseline gap-3">
            <h1 className="font-serif text-lg leading-none text-foreground">Studio</h1>
            <span className="ed-eyebrow hidden sm:inline">Archive editor</span>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/" className="ed-btn ed-btn-sm border-transparent text-muted hover:text-foreground">
              View site
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            <button type="button" onClick={handleLogout} className="ed-btn ed-btn-sm">
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Log out
            </button>
          </div>
        </div>
      </header>

      <div className="flex flex-1 flex-col lg:flex-row">
        <nav
          aria-label="Studio sections"
          className="border-b border-border lg:sticky lg:top-[3.55rem] lg:h-[calc(100vh-3.55rem)] lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r"
        >
          <p className="ed-eyebrow hidden px-6 pb-2 pt-8 lg:block lg:px-8">Contents</p>
          <ol className="flex gap-1 overflow-x-auto px-4 py-2 lg:flex-col lg:gap-0 lg:px-4 lg:py-0">
            {TABS.map((item, position) => {
              const selected = tab === item.id;
              return (
                <li key={item.id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => setTab(item.id)}
                    aria-current={selected ? "page" : undefined}
                    className={`group relative flex w-full items-baseline gap-3 rounded-[2px] px-3 py-2.5 text-left text-sm transition-colors lg:px-4 ${
                      selected ? "bg-surface text-foreground" : "text-muted hover:bg-surface/60 hover:text-foreground"
                    }`}
                  >
                    {selected && <span aria-hidden="true" className="absolute inset-y-1.5 left-0 w-0.5 bg-accent" />}
                    <span className={`ed-num ${selected ? "text-accent" : ""}`}>{String(position + 1).padStart(2, "0")}</span>
                    <span className="whitespace-nowrap font-medium">{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <main className="min-w-0 flex-1 px-6 pb-24 pt-10 lg:px-12 lg:pt-12">
          <div className="mx-auto max-w-5xl">
            <header className="mb-10 border-b border-border pb-8">
              <p className="ed-eyebrow">
                <span className="text-accent">§ {String(activePosition + 1).padStart(2, "0")}</span> — Studio
              </p>
              <h2 className="ed-title mt-3">{active.title}</h2>
              <p className="ed-lede mt-3">{active.description}</p>
            </header>

            {tab === "vault-items" && <AdminVaultItemsTab />}
            {tab === "profile" && <AdminProfileTab />}
            {tab === "sections" && <AdminSectionsTab />}
            {tab === "messages" && <AdminMessagesTab />}
            {tab === "backup" && <AdminBackupTab />}
          </div>
        </main>
      </div>
    </div>
  );
}
