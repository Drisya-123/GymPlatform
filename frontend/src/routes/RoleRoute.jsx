import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

/** Strict URL protection by role: <RoleRoute roles={["ADMIN"]} /> wraps every /admin/* route, etc.
 *  A Trainer or Member typing an Admin URL lands on the "Access denied" page. The API enforces the same rules. */
export default function RoleRoute({ roles }) {
  const { role } = useAuth();
  if (roles && !roles.includes(role)) return <Navigate to="/forbidden" replace />;
  return <Outlet />;
}

/** Module gate: the route only renders if the backend granted the user this module
 *  (role + the Admin's Access-Control toggles). */
export function Gate({ module, children }) {
  const { hasModule } = useAuth();
  if (!hasModule(module)) return <Navigate to="/forbidden" replace />;
  return children;
}
