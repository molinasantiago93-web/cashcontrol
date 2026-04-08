"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Landmark,
  ShoppingCart,
  Receipt,
  Package,
  BarChart2,
  Settings,
  Store,
  PawPrint,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useOrg, OrgSlug } from "@/lib/org-context";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/caja", label: "Caja", icon: Landmark },
  { href: "/ventas", label: "Ventas", icon: ShoppingCart },
  { href: "/gastos", label: "Gastos", icon: Receipt },
  { href: "/stock", label: "Stock", icon: Package },
  { href: "/reportes", label: "Reportes", icon: BarChart2 },
];

const orgOptions: { value: OrgSlug; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }[] = [
  { value: "petshop", label: "Petshop", icon: PawPrint },
  { value: "minimarket", label: "Minimarket", icon: Store },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { org, setOrg } = useOrg();

  return (
    <aside className="w-56 bg-white border-r flex flex-col shrink-0">
      <div className="p-5 border-b">
        <span className="font-bold text-lg text-indigo-600">CashFlow</span>
      </div>

      {/* Selector de negocio */}
      <div className="p-3 border-b">
        <p className="text-xs text-gray-400 mb-1.5 font-medium px-1">Negocio</p>
        <div className="flex gap-1">
          {orgOptions.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              onClick={() => setOrg(value)}
              className={cn(
                "flex-1 flex items-center justify-center gap-1 py-1.5 rounded-md text-xs font-medium transition-colors",
                org === value
                  ? "bg-indigo-600 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              )}
            >
              <Icon size={13} />
              {label}
            </button>
          ))}
        </div>
      </div>

      <nav className="flex-1 p-3 space-y-1">
        {navItems.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
              pathname.startsWith(href)
                ? "bg-indigo-50 text-indigo-700"
                : "text-gray-600 hover:bg-gray-100"
            )}
          >
            <Icon size={16} />
            {label}
          </Link>
        ))}
      </nav>

      <div className="p-3 border-t">
        <Link
          href="/configuracion"
          className={cn(
            "flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors",
            pathname.startsWith("/configuracion")
              ? "bg-indigo-50 text-indigo-700"
              : "text-gray-600 hover:bg-gray-100"
          )}
        >
          <Settings size={16} />
          Configuración
        </Link>
      </div>
    </aside>
  );
}
