import { ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState } from "../components/ui";
import { useAuth } from "../context/AuthContext";

export default function Forbidden() {
  const { home } = useAuth();
  return (
    <div className="card mx-auto mt-10 max-w-lg">
      <EmptyState icon={ShieldAlert} title="Access denied" text="Your account doesn’t have permission to open this page."
        action={<Link className="btn-primary" to={home}>Back to my dashboard</Link>} />
    </div>
  );
}
