import {
  Banknote,
  FolderKanban,
  LayoutDashboard,
  MapPin,
  MessageSquareText,
  Radar,
  ScanEye,
  ShieldCheck,
  Smartphone,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { Permission } from "@/lib/constants";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  permission?: Permission;
  badge?: string;
}

/**
 * The staff map. Shared by the shell (sidebar, command menu) and by the
 * standalone agent workspace, which renders outside the shell.
 */
export const APP_NAV: { section: string; items: NavItem[] }[] = [
  {
    section: "Overview",
    items: [
      { href: "/dashboard", label: "Command centre", icon: LayoutDashboard },
      { href: "/portfolio", label: "Portfolio & cases", icon: FolderKanban },
      { href: "/risk", label: "Risk intelligence", icon: Radar },
    ],
  },
  {
    section: "Operations",
    items: [
      { href: "/field", label: "Field operations", icon: MapPin },
      { href: "/agent", label: "Agent workspace", icon: Smartphone },
      { href: "/digital", label: "Digital recovery", icon: MessageSquareText, permission: "digital.view" },
      { href: "/payments", label: "Payments & PTP", icon: Wallet },
      { href: "/applications", label: "Loan requests", icon: Banknote, permission: "applications.view" },
    ],
  },
  {
    section: "Intelligence & governance",
    items: [
      { href: "/sentiment", label: "Borrower sentiment", icon: ScanEye },
      { href: "/compliance", label: "Compliance & audit", icon: ShieldCheck, permission: "compliance.view" },
    ],
  },
];
