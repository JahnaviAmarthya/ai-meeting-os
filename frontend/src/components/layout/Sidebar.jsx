import {
  BarChart3,
  Bot,
  Calendar,
  FileText,
  LayoutDashboard,
  LogOut,
  Mic,
  Search,
  Settings,
  Upload,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import Logo from "../ui/Logo";
import { useAuth } from "../../context/AuthContext";

const NAV_ITEMS = [
  { to: "/dashboard", icon: LayoutDashboard, label: "Overview", end: true },
  { to: "/dashboard/live-meeting", icon: Mic, label: "Live Meeting" },
  { to: "/dashboard/meetings", icon: Calendar, label: "Meetings" },
  { to: "/dashboard/upload", icon: Upload, label: "Upload" },
  { to: "/dashboard/copilot", icon: Bot, label: "Copilot" },
  { to: "/dashboard/search", icon: Search, label: "Memory search" },
  { to: "/dashboard/analytics", icon: BarChart3, label: "Analytics" },
  { to: "/dashboard/documents", icon: FileText, label: "Documents" },
];

export default function Sidebar() {
  const { user, logout } = useAuth();

  return (
    <aside className="fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-border-subtle bg-bg-secondary/60 backdrop-blur-xl">
      <div className="px-5 py-6">
        <Logo />
      </div>

      <nav className="flex-1 space-y-1 px-3">
        {NAV_ITEMS.map(({ to, icon: Icon, label, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-accent-soft text-accent-hover"
                  : "text-text-secondary hover:bg-white/[0.04] hover:text-text-primary"
              }`
            }
          >
            <Icon size={17} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-border-subtle p-3">
        <NavLink
          to="/dashboard/settings"
          className={({ isActive }) =>
            `mb-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
              isActive ? "bg-accent-soft text-accent-hover" : "text-text-secondary hover:bg-white/[0.04] hover:text-text-primary"
            }`
          }
        >
          <Settings size={17} /> Settings
        </NavLink>

        <div className="mt-2 flex items-center gap-3 rounded-xl px-3 py-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-accent-gradient text-xs font-semibold text-white">
            {user?.full_name?.[0]?.toUpperCase() || "?"}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-text-primary">{user?.full_name}</p>
            <p className="truncate text-[11px] text-text-secondary">{user?.email}</p>
          </div>
          <button
            onClick={logout}
            title="Log out"
            className="rounded-lg p-1.5 text-text-secondary transition-colors hover:bg-white/[0.06] hover:text-danger"
          >
            <LogOut size={15} />
          </button>
        </div>
      </div>
    </aside>
  );
}
