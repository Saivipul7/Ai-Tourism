import { ShieldAlert } from "lucide-react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { getRoleDashboardPath, ROLE_LABELS } from "../../utils/roles";
import Button from "../ui/Button";
import Card from "../ui/Card";
import Spinner from "../ui/Spinner";

export default function ProtectedRoute({ children, allowedRoles = null }) {
  const { isAuthenticated, role, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Spinner size="lg" label="Restoring your session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (Array.isArray(allowedRoles) && !allowedRoles.includes(role)) {
    const myDashboard = getRoleDashboardPath(role);
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <Card className="p-8">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold text-charcoal">Role Workspace Restricted</h1>
          <p className="mt-2 text-sm text-slate-600">
            You are signed in as <strong>{ROLE_LABELS[role] || role}</strong>. This page belongs
            to a different role workspace.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link to={myDashboard}>
              <Button variant="primary">Go to My Dashboard</Button>
            </Link>
            <Link to="/profile">
              <Button variant="outline">View Profile</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return children;
}
