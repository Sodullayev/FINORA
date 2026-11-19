import type { ReactNode } from "react";
import { Workspace } from "@/components/layout/workspace";
import { signOut } from "@/features/auth/actions";
import { getWorkspace } from "@/lib/supabase/server";

export default async function PrivateLayout({ children }: { children: ReactNode }) {
  const { supabase, profile, user, locale } = await getWorkspace();
  const notifications = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .is("read_at", null);
  if (notifications.error)
    console.warn("FINORA unread notification count failed", notifications.error.code);
  return (
    <Workspace
      locale={locale}
      name={profile.display_name || user.email || "FINORA"}
      email={user.email}
      currency={profile.base_currency}
      unread={notifications.count ?? 0}
      signOut={signOut}
    >
      {children}
    </Workspace>
  );
}
