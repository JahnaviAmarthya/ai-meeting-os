import { Outlet } from "react-router-dom";
import NotificationBell from "./NotificationBell";
import Sidebar from "./Sidebar";

export default function DashboardLayout() {
  return (
    <div className="min-h-screen">
      <Sidebar />
      <div className="ml-64 min-h-screen">
        <header className="flex items-center justify-end border-b border-border-subtle px-8 py-3">
          <NotificationBell />
        </header>
        <main className="px-8 py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
