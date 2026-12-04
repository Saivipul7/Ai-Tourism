import { useState } from "react";
import { Lock, Mail, User } from "lucide-react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { getErrorMessage, getFieldErrors } from "../api/errors";
import BrandLogo from "../components/ui/BrandLogo";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getEffectiveRole, getRoleDashboardPath } from "../utils/roles";

export default function RegisterPage() {
  const { register, isAuthenticated, role: currentRole } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("tourist");
  const [businessName, setBusinessName] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const from = location.state?.from;

  if (isAuthenticated) {
    return <Navigate to={getRoleDashboardPath(currentRole)} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setFieldErrors({});

    const localErrors = {};
    if (!username.trim()) localErrors.username = "Username is required.";
    if (!email.trim()) localErrors.email = "Email is required.";
    if (password.length < 8) localErrors.password = "Password must be at least 8 characters.";
    if (password !== password2) localErrors.password2 = "Passwords do not match.";

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      setFormError("Please fix the highlighted fields.");
      return;
    }

    setSubmitting(true);
    try {
      const user = await register({
        username: username.trim(),
        email: email.trim(),
        password,
        password2,
        role,
        business_name: role === "business_owner" ? businessName.trim() : "",
      });
      showToast(`Account created! Welcome, ${user.username}.`, "success");
      const effectiveRole = getEffectiveRole(user);
      const roleHome = getRoleDashboardPath(effectiveRole);
      const requestedFrom = from?.pathname ? `${from.pathname}${from.search || ""}` : "";
      navigate(
        requestedFrom && requestedFrom !== "/" ? requestedFrom : roleHome,
        { replace: true, state: from?.state }
      );
    } catch (err) {
      setFieldErrors(getFieldErrors(err));
      setFormError(getErrorMessage(err, "Unable to create your account."));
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
          <h1 className="text-2xl font-extrabold text-slate-900">Join Dora</h1>
          <p className="mt-0.5 text-xs font-semibold uppercase tracking-wider text-teal-600">
            The Explorer
          </p>
          <p className="mt-1.5 text-sm text-slate-500">
            Save personalized itineraries and manage your upcoming trips.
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
          <fieldset>
            <legend className="mb-1.5 block text-xs font-semibold text-slate-700">
              Account type
            </legend>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRole("tourist")}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  role === "tourist"
                    ? "border-brand-600 bg-brand-50 text-brand-800"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                Tourist / Traveller
              </button>
              <button
                type="button"
                onClick={() => setRole("business_owner")}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  role === "business_owner"
                    ? "border-teal-600 bg-teal-50 text-teal-800"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                Business Owner
              </button>
            </div>
          </fieldset>

          {role === "business_owner" && (
            <div>
              <label htmlFor="reg-biz" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Business / Organization Name <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                id="reg-biz"
                type="text"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. Himalayan Heritage Stays"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
          )}

          <div>
            <label htmlFor="reg-username" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Username
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="reg-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Choose a username"
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
            {fieldErrors.username && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.username}</p>
            )}
          </div>

          <div>
            <label htmlFor="reg-email" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Email
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="reg-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
            {fieldErrors.email && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.email}</p>
            )}
          </div>

          <div>
            <label htmlFor="reg-password" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="reg-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
            {fieldErrors.password && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.password}</p>
            )}
          </div>

          <div>
            <label htmlFor="reg-password2" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Confirm Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="reg-password2"
                type="password"
                autoComplete="new-password"
                value={password2}
                onChange={(e) => setPassword2(e.target.value)}
                placeholder="Re-enter your password"
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>
            {fieldErrors.password2 && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.password2}</p>
            )}
          </div>

          <Button type="submit" variant="primary" size="lg" loading={submitting} className="w-full">
            Create account
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{" "}
          <Link
            to="/login"
            state={{ from }}
            className="font-semibold text-brand-600 hover:text-brand-700"
          >
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
