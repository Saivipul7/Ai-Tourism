import { useEffect, useRef, useState } from "react";
import { Building2, CheckCircle2, Save, User } from "lucide-react";
import { Link } from "react-router-dom";
import { getErrorMessage, getFieldErrors } from "../api/errors";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const ROLE_LABELS = {
  tourist: "Tourist",
  business_owner: "Business Owner",
  admin: "Admin",
};

export default function ProfilePage() {
  const { user, role, updateProfile } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState(user?.email || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [city, setCity] = useState(user?.city || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [businessName, setBusinessName] = useState(user?.business_name || "");
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const dirtyFieldsRef = useRef(new Set());

  useEffect(() => {
    if (!user) return;
    if (!dirtyFieldsRef.current.has("email")) setEmail(user.email || "");
    if (!dirtyFieldsRef.current.has("phone")) setPhone(user.phone || "");
    if (!dirtyFieldsRef.current.has("city")) setCity(user.city || "");
    if (!dirtyFieldsRef.current.has("bio")) setBio(user.bio || "");
    if (!dirtyFieldsRef.current.has("businessName")) setBusinessName(user.business_name || "");
  }, [user]);

  const handleSave = async (e) => {
    e.preventDefault();
    setFieldErrors({});
    setSaving(true);
    try {
      await updateProfile({
        email: email.trim(),
        phone: phone.trim(),
        city: city.trim(),
        bio: bio.trim(),
        business_name: businessName.trim(),
      });
      dirtyFieldsRef.current.clear();
      showToast("Profile updated successfully.", "success");
    } catch (err) {
      setFieldErrors(getFieldErrors(err));
      showToast(getErrorMessage(err, "Could not update profile."), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleApplyBusinessOwner = async () => {
    setSaving(true);
    try {
      await updateProfile({
        role: "business_owner",
        business_name: businessName.trim() || `${user?.username}'s Travel Business`,
      });
      showToast("Your account now has Business Owner access!", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not switch account role."), "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">Account</p>
          <h1 className="mt-1 text-3xl font-extrabold text-charcoal">Profile &amp; Preferences</h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage your contact information and role access on Dora — The Explorer.
          </p>
        </div>
        <Badge variant={role === "admin" ? "accent" : role === "business_owner" ? "teal" : "brand"}>
          {ROLE_LABELS[role] || "Tourist"}
        </Badge>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Username
                </label>
                <input
                  type="text"
                  value={user?.username || ""}
                  disabled
                  className="w-full rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2.5 text-sm text-slate-500"
                />
              </div>

              <div>
                <label htmlFor="profile-email" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Email address
                </label>
                <input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    dirtyFieldsRef.current.add("email");
                    setEmail(e.target.value);
                  }}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
                {fieldErrors.email && (
                  <p className="mt-1 text-xs text-rose-600">{fieldErrors.email}</p>
                )}
              </div>

              <div>
                <label htmlFor="profile-phone" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Phone <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="profile-phone"
                  type="text"
                  value={phone}
                  onChange={(e) => {
                    dirtyFieldsRef.current.add("phone");
                    setPhone(e.target.value);
                  }}
                  placeholder="+91-..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>

              <div>
                <label htmlFor="profile-city" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Home city <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="profile-city"
                  type="text"
                  value={city}
                  onChange={(e) => {
                    dirtyFieldsRef.current.add("city");
                    setCity(e.target.value);
                  }}
                  placeholder="e.g. Pune, Bengaluru"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
            </div>

            {(role === "business_owner" || role === "admin") && (
              <div>
                <label htmlFor="profile-biz" className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Business Name
                </label>
                <input
                  id="profile-biz"
                  type="text"
                  value={businessName}
                  onChange={(e) => {
                    dirtyFieldsRef.current.add("businessName");
                    setBusinessName(e.target.value);
                  }}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
            )}

            <div>
              <label htmlFor="profile-bio" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Bio / Travel Notes <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <textarea
                id="profile-bio"
                rows={3}
                value={bio}
                onChange={(e) => {
                  dirtyFieldsRef.current.add("bio");
                  setBio(e.target.value);
                }}
                placeholder="Share your travel interests or business overview..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" variant="primary" loading={saving}>
                <Save className="h-4 w-4" aria-hidden="true" />
                Save Changes
              </Button>
            </div>
          </form>
        </Card>

        <div className="space-y-4">
          <Card className="p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                <User className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-bold text-charcoal">{user?.username}</p>
                <p className="text-xs text-slate-500">{user?.email}</p>
              </div>
            </div>
          </Card>

          {role === "tourist" && (
            <Card className="border-teal-200 bg-teal-50/40 p-6">
              <Building2 className="h-6 w-6 text-teal-700" aria-hidden="true" />
              <h2 className="mt-3 text-base font-bold text-charcoal">
                Partner as a Business Owner
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                Own a hotel, restaurant, travel agency, or tour service? Enable Business Owner
                access to submit verified listings for admin approval.
              </p>
              <Button
                variant="teal"
                size="sm"
                className="mt-4 w-full"
                loading={saving}
                onClick={handleApplyBusinessOwner}
              >
                Enable Business Account
              </Button>
            </Card>
          )}

          {(role === "business_owner" || role === "admin") && (
            <Card className="p-6">
              <div className="flex items-center gap-2 text-sm font-bold text-brand-700">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Business Hub Enabled
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Manage your listings and track admin review status.
              </p>
              <Link to="/business">
                <Button variant="outline" size="sm" className="mt-4 w-full">
                  Open Business Dashboard
                </Button>
              </Link>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
