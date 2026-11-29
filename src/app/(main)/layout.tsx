"use client";

import { Sidebar } from "@/components/layout/Sidebar";
import { BottomNav } from "@/components/layout/BottomNav";
import { SyncProvider } from "@/components/providers/SyncProvider";
import { Loading } from "@/components/common/Loading";
import { BackupReminderBanner } from "@/components/common/BackupReminderBanner";
import { useHydration } from "@/hooks/useHydration";
import { useSidebarCollapsed } from "@/hooks/useSidebarCollapsed";
import { cn } from "@/lib/utils";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const hydrated = useHydration();
  const { collapsed, toggle } = useSidebarCollapsed();

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loading size="lg" />
      </div>
    );
  }

  return (
    <SyncProvider>
      <div className="min-h-screen bg-background">
        <Sidebar collapsed={collapsed} onToggle={toggle} />
        <main
          className={cn(
            "pb-20 md:pb-0 transition-[margin] duration-200",
            collapsed ? "md:ml-16" : "md:ml-64",
          )}
        >
          <BackupReminderBanner />
          {children}
        </main>
        <BottomNav />
      </div>
    </SyncProvider>
  );
}
