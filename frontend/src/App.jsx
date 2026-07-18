import { FileText } from "lucide-react";
import { Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import DashboardLayout from "./components/layout/DashboardLayout";
import Analytics from "./pages/Analytics";
import ComingSoon from "./pages/ComingSoon";
import Copilot from "./pages/Copilot";
import DashboardOverview from "./pages/DashboardOverview";
import Landing from "./pages/Landing";
import LiveMeeting from "./pages/LiveMeeting";
import Login from "./pages/Login";
import MeetingDetail from "./pages/MeetingDetail";
import Meetings from "./pages/Meetings";
import MemorySearch from "./pages/MemorySearch";
import OAuthCallback from "./pages/OAuthCallback";
import Register from "./pages/Register";
import SettingsPage from "./pages/Settings";
import UploadMeeting from "./pages/UploadMeeting";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/oauth/callback" element={<OAuthCallback />} />

      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardOverview />} />
        <Route path="live-meeting" element={<LiveMeeting />} />
        <Route path="live-meeting/:roomId" element={<LiveMeeting />} />
        <Route path="meetings" element={<Meetings />} />
        <Route path="meetings/:id" element={<MeetingDetail />} />
        <Route path="upload" element={<UploadMeeting />} />
        <Route path="copilot" element={<Copilot />} />
        <Route path="search" element={<MemorySearch />} />
        <Route path="analytics" element={<Analytics />} />
        <Route
          path="documents"
          element={
            <ComingSoon
              icon={FileText}
              title="Documents"
              phase="a future release"
              body="A unified cross-meeting document library is planned. For now, generate and export BRDs, user stories, summaries, and more from any meeting's detail page."
            />
          }
        />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
    </Routes>
  );
}
