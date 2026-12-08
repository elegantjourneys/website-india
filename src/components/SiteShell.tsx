"use client";

import { usePathname } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { FloatingWhatsApp } from "@/components/FloatingWhatsApp";
import type { NavDestinationMenu } from "@/lib/queries";

export function SiteShell({
  children,
  navMenus,
}: {
  children: React.ReactNode;
  navMenus: NavDestinationMenu[];
}) {
  const pathname = usePathname();
  const isAdminRoute = pathname.startsWith("/admin");

  if (isAdminRoute) {
    return <main className="min-h-screen flex-1">{children}</main>;
  }

  return (
    <>
      <Navbar menus={navMenus} />
      <main className="flex-1">{children}</main>
      <Footer menus={navMenus} />
      <FloatingWhatsApp />
    </>
  );
}
