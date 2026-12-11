import { VaultApp } from "@/components/VaultApp";
import { resolveProfileData } from "@/lib/resolveProfileData";

// Admin overrides (custom sections, section visibility/order, profile
// edits) are read from disk on every request so changes made in /admin
// show up immediately — this page intentionally opts out of static
// generation.
export const dynamic = "force-dynamic";

export default async function Home() {
  const data = await resolveProfileData();
  return <VaultApp initialData={data} />;
}
