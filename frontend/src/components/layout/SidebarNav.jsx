import { Link } from "react-router-dom";
import {
  ShoppingCart,
  Receipt,
  LayoutDashboard,
  Boxes,
  Settings2,
  ClipboardList,
  ChartColumn,
} from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_ICONS = {
  pos: ShoppingCart,
  transactions: Receipt,
  dashboard: LayoutDashboard,
  inventory: Boxes,
  master: Settings2,
  restock: ClipboardList,
  analytics: ChartColumn,
};

const OPERATIONAL_KEYS = new Set(["pos", "transactions"]);

function NavLinkItem({ item, currentPath, onNavigate }) {
  const Icon = NAV_ICONS[item.key];
  const active = currentPath === item.to;
  return (
    <Link
      to={item.to}
      aria-current={active ? "page" : undefined}
      onClick={onNavigate}
      className={cn(
        "flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
        active
          ? "bg-shell-surface text-accent"
          : "text-on-shell-surface hover:bg-shell-surface",
      )}
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{item.label}</span>
    </Link>
  );
}

export function SidebarNav({ navItems, currentPath, onNavigate }) {
  const operationalNav = navItems.filter((item) =>
    OPERATIONAL_KEYS.has(item.key),
  );
  const adminNav = navItems.filter((item) => !OPERATIONAL_KEYS.has(item.key));

  return (
    <div className="flex flex-col gap-1">
      <p className="px-3 py-1 text-[11px] font-semibold text-shell-muted">
        Operasional
      </p>
      {operationalNav.map((item) => (
        <NavLinkItem
          key={item.to}
          item={item}
          currentPath={currentPath}
          onNavigate={onNavigate}
        />
      ))}

      {adminNav.length > 0 && (
        <>
          <p className="px-3 pt-4 pb-1 text-[11px] font-semibold text-shell-muted">
            Administrasi
          </p>
          {adminNav.map((item) => (
            <NavLinkItem
              key={item.to}
              item={item}
              currentPath={currentPath}
              onNavigate={onNavigate}
            />
          ))}
        </>
      )}
    </div>
  );
}
