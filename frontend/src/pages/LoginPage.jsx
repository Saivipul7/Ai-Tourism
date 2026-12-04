import { useState } from "react";
import { Lock, User } from "lucide-react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { getErrorMessage, getFieldErrors } from "../api/errors";
import BrandLogo from "../components/ui/BrandLogo";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getEffectiveRole, getRoleDashboardPath } from "../utils/roles";

export default function LoginPage() {
  const { login, isAuthenticated, role } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const from = location.state?.from;

  if (isAuthenticated) {
    return <Navigate to={getRoleDashboardPath(role)} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setFieldErrors({});

    if (!username.trim() || !password) {
      setFormError("Please enter both your username/email and password.");
      return;
    }

    setSubmitting(true);
    try {
      const loggedInUser = await login({ username: username.trim(), password });
      const userRole = getEffectiveRole(loggedInUser);
      const roleHome = getRoleDashboardPath(userRole);
      const requestedFrom = from?.pathname ? `${from.pathname}${from.search || ""}` : "";
      const target =
        requestedFrom && requestedFrom !== "/" && requestedFrom !== "/login"
          ? requestedFrom
          : roleHome;

      showToast(`Welcome back, ${loggedInUser.username}!`, "success");
      navigate(target, { replace: true, state: from?.state });
    } catch (err) {
      setFieldErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err, "Invalid login credentials."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md items-center px-4 py-12">
      <Card className="w-full p-6 sm:p-8">
        <div className="mb-6 text-center">
          <div className="mb-3 flex justify-center">
            <BrandLogo size="lg" showText={false} />
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">Sign in to Dora</h1>
          <p className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-teal-600">
            The Explorer
          </p>
          <p className="mt-1.5 text-sm text-slate-500">
            Access your saved itineraries and personalized travel plans.
          </p>
        </div>

        {formError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
          >
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="login-username" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Username or Email
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="login-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="demo or demo@tripwise.local"
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
            {fieldErrors.username && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.username}</p>
            )}
          </div>

          <div>
            <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
            {fieldErrors.password && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.password}</p>
            )}
          </div>

          <Button type="submit" variant="primary" size="lg" loading={submitting} className="w-full">
            Sign in
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Don&apos;t have an account?{" "}
          <Link
            to="/register"
            state={{ from }}
            className="font-semibold text-brand-600 hover:text-brand-700"
          >
            Create one
          </Link>
        </p>
      </Card>
    </div>
  );
}
