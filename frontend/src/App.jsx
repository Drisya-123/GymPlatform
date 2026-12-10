import { Navigate, Route, Routes } from "react-router-dom";
import AppShell from "./layouts/AppShell";
import { useAuth } from "./context/AuthContext";
import ProtectedRoute from "./routes/ProtectedRoute";
import RoleRoute, { Gate } from "./routes/RoleRoute";
import Attendance from "./pages/Attendance";
import Classes from "./pages/Classes";
import Forbidden from "./pages/Forbidden";
import Login from "./pages/Login";
import Members from "./pages/Members";
import AccessControl from "./pages/admin/AccessControl";
import AdminDashboard from "./pages/admin/AdminDashboard";
import ExpiryAlerts from "./pages/admin/ExpiryAlerts";
import Plans from "./pages/admin/Plans";
import Subscriptions from "./pages/admin/Subscriptions";
import Trainers from "./pages/admin/Trainers";
import MemberDashboard from "./pages/member/MemberDashboard";
import MemberPrograms from "./pages/member/MemberPrograms";
import StaffPrograms from "./pages/trainer/StaffPrograms";
import TrainerDashboard from "./pages/trainer/TrainerDashboard";

function RoleHome() {
  const { home } = useAuth();
  return <Navigate to={home} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route element={<ProtectedRoute />}>
        <Route path="/" element={<RoleHome />} />
        <Route element={<AppShell />}>
          <Route path="/forbidden" element={<Forbidden />} />

          {/* ───────── Admin interface ───────── */}
          <Route path="/admin" element={<RoleRoute roles={["ADMIN"]} />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="members" element={<Members />} />
            <Route path="trainers" element={<Trainers />} />
            <Route path="plans" element={<Plans />} />
            <Route path="subscriptions" element={<Subscriptions />} />
            <Route path="expiry-alerts" element={<ExpiryAlerts />} />
            <Route path="programs" element={<StaffPrograms />} />
            <Route path="classes" element={<Classes />} />
            <Route path="attendance" element={<Attendance />} />
            <Route path="access-control" element={<AccessControl />} />
          </Route>

          {/* ───────── Trainer interface (modules follow the Admin's toggles) ───────── */}
          <Route path="/trainer" element={<RoleRoute roles={["TRAINER"]} />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<TrainerDashboard />} />
            <Route path="members" element={<Gate module="members"><Members /></Gate>} />
            <Route path="programs" element={<Gate module="programs"><StaffPrograms /></Gate>} />
            <Route path="classes" element={<Gate module="classes"><Classes /></Gate>} />
            <Route path="attendance" element={<Gate module="attendance"><Attendance /></Gate>} />
          </Route>

          {/* ───────── Member portal ───────── */}
          <Route path="/member" element={<RoleRoute roles={["MEMBER"]} />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<MemberDashboard />} />
            <Route path="programs" element={<Gate module="programs"><MemberPrograms /></Gate>} />
            <Route path="classes" element={<Gate module="classes"><Classes /></Gate>} />
            <Route path="attendance" element={<Gate module="attendance"><Attendance /></Gate>} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<RoleHome />} />
    </Routes>
  );
}
