import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Clock,
  Edit3,
  FileEdit,
  LayoutDashboard,
  Plus,
  Save,
  Send,
  Trash2,
  Upload,
  User,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import {
  createBusinessListing,
  deleteBusinessListing,
  listMyBusinesses,
  submitBusinessListing,
  updateBusinessListing,
} from "../api/businesses";
import { listDestinations } from "../api/destinations";
import { getErrorMessage, getFieldErrors } from "../api/errors";
import DashboardShell from "../components/layout/DashboardShell";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import ConfirmationModal from "../components/ui/ConfirmationModal";
import DashboardStatCard from "../components/ui/DashboardStatCard";
import EmptyState from "../components/ui/EmptyState";
import ErrorState from "../components/ui/ErrorState";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";

const BUSINESS_CATEGORIES = [
  { value: "hotel", label: "Hotel & Stay" },
  { value: "restaurant", label: "Restaurant & Cafe" },
  { value: "travel_agency", label: "Travel Agency" },
  { value: "tour_operator", label: "Local Tour Operator" },
  { value: "adventure_provider", label: "Adventure Activity Provider" },
];

const STATUS_BADGE = {
  draft: "neutral",
  pending: "warning",
  approved: "brand",
  rejected: "danger",
};

const EMPTY_FORM = {
  name: "",
  category: "hotel",
  destination: "",
  city: "",
  state: "",
  address: "",
  phone: "",
  email: "",
  website: "",
  price_range: "",
  image_url: "",
  description: "",
  status: "draft",
};

export default function BusinessDashboardPage() {
  const { user, updateProfile } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const tabParam = searchParams.get("tab") || "overview";
  const activeTab = ["overview", "listings", "create", "profile"].includes(tabParam)
    ? tabParam
    : "overview";

  const [listings, setListings] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});

  const [bizProfile, setBizProfile] = useState({
    business_name: user?.business_name || "",
    email: user?.email || "",
    phone: user?.phone || "",
    city: user?.city || "",
    bio: user?.bio || "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const dirtyProfileFieldsRef = useRef(new Set());

  useEffect(() => {
    if (!user) return;
    setBizProfile((prev) => ({
      business_name: dirtyProfileFieldsRef.current.has("business_name")
        ? prev.business_name
        : user.business_name || "",
      email: dirtyProfileFieldsRef.current.has("email") ? prev.email : user.email || "",
      phone: dirtyProfileFieldsRef.current.has("phone") ? prev.phone : user.phone || "",
      city: dirtyProfileFieldsRef.current.has("city") ? prev.city : user.city || "",
      bio: dirtyProfileFieldsRef.current.has("bio") ? prev.bio : user.bio || "",
    }));
  }, [user]);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const setTab = (nextTab) => {
    setSearchParams({ tab: nextTab }, { replace: true });
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [bizRes, destRes] = await Promise.all([
        listMyBusinesses(),
        listDestinations({ page: 1 }),
      ]);
      setListings(bizRes.results || (Array.isArray(bizRes) ? bizRes : []));
      setDestinations(destRes.results || []);
    } catch (err) {
      setError(getErrorMessage(err, "Could not load your business listings."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const stats = useMemo(
    () => ({
      total: listings.length,
      approved: listings.filter((l) => l.status === "approved").length,
      pending: listings.filter((l) => l.status === "pending").length,
      draftOrRejected: listings.filter((l) => l.status === "draft" || l.status === "rejected").length,
    }),
    [listings]
  );

  const visibleListings = useMemo(() => {
    if (statusFilter === "all") return listings;
    return listings.filter((l) => l.status === statusFilter);
  }, [listings, statusFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setImageFile(null);
    setFieldErrors({});
    setTab("create");
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setForm({
      name: item.name || "",
      category: item.category || "hotel",
      destination: item.destination ? String(item.destination) : "",
      city: item.city || "",
      state: item.state || "",
      address: item.address || "",
      phone: item.phone || "",
      email: item.email || "",
      website: item.website || "",
      price_range: item.price_range || "",
      image_url: item.image_url || "",
      description: item.description || "",
      status: item.status === "pending" ? "pending" : "draft",
    });
    setImageFile(null);
    setFieldErrors({});
    setTab("create");
  };

  const handleSave = async (e, submitForApproval = false) => {
    e?.preventDefault();
    setFieldErrors({});
    if (!form.name.trim() || !form.city.trim() || !form.description.trim()) {
      setFieldErrors({
        name: !form.name.trim() ? "Business name is required." : undefined,
        city: !form.city.trim() ? "City is required." : undefined,
        description: !form.description.trim() ? "Description is required." : undefined,
      });
      return;
    }

    const fd = new FormData();
    fd.append("name", form.name.trim());
    fd.append("category", form.category);
    if (form.destination) fd.append("destination", form.destination);
    fd.append("city", form.city.trim());
    fd.append("state", form.state.trim());
    fd.append("address", form.address.trim());
    fd.append("phone", form.phone.trim());
    fd.append("email", form.email.trim());
    fd.append("website", form.website.trim());
    fd.append("price_range", form.price_range.trim());
    fd.append("image_url", form.image_url.trim());
    fd.append("description", form.description.trim());
    fd.append("status", submitForApproval ? "pending" : "draft");
    if (imageFile) {
      fd.append("image_file", imageFile);
    }

    setSubmitting(true);
    try {
      if (editingId) {
        await updateBusinessListing(editingId, fd);
        showToast(
          submitForApproval
            ? "Listing updated and submitted for admin approval."
            : "Listing updated.",
          "success"
        );
      } else {
        await createBusinessListing(fd);
        showToast(
          submitForApproval
            ? "Listing created and submitted for approval."
            : "Draft listing created.",
          "success"
        );
      }
      setEditingId(null);
      setForm(EMPTY_FORM);
      setImageFile(null);
      await loadData();
      setTab("listings");
    } catch (err) {
      setFieldErrors(getFieldErrors(err));
      showToast(getErrorMessage(err, "Could not save business listing."), "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitForApproval = async (id) => {
    try {
      await submitBusinessListing(id);
      showToast("Submitted for admin approval.", "success");
      await loadData();
    } catch (err) {
      showToast(getErrorMessage(err, "Could not submit listing."), "error");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteBusinessListing(deleteTarget.id);
      setListings((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      showToast("Listing deleted.", "success");
      setDeleteTarget(null);
    } catch (err) {
      showToast(getErrorMessage(err, "Could not delete listing."), "error");
    } finally {
      setDeleting(false);
    }
  };

  const updateBizProfileField = (field, value) => {
    dirtyProfileFieldsRef.current.add(field);
    setBizProfile((prev) => ({ ...prev, [field]: value }));
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateProfile(bizProfile);
      dirtyProfileFieldsRef.current.clear();
      showToast("Business profile updated.", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not update business profile."), "error");
    } finally {
      setSavingProfile(false);
    }
  };

  const navItems = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "listings", label: "My Listings", icon: Building2, badge: stats.total },
    { id: "create", label: editingId ? "Edit Listing" : "Add Listing", icon: Plus },
    { id: "profile", label: "Business Profile", icon: User },
  ];

  return (
    <DashboardShell
      portalLabel="Business Owner Portal"
      portalBadgeVariant="teal"
      title={user?.business_name || "Business Workspace"}
      subtitle={`Signed in as ${user?.username}. Manage your tourism listings and moderation status.`}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={(next) => {
        if (next === "create" && activeTab !== "create") {
          setEditingId(null);
          setForm(EMPTY_FORM);
        }
        setTab(next);
      }}
      headerAction={
        <>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              {navItems.find((n) => n.id === activeTab)?.label}
            </p>
            <p className="text-sm text-slate-600">
              Only approved listings are publicly visible on destination pages.
            </p>
          </div>
          {activeTab !== "create" && (
            <Button variant="teal" size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              New Listing
            </Button>
          )}
        </>
      }
    >
      {error && <ErrorState message={error} onRetry={loadData} />}

      {!error && activeTab === "overview" && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <DashboardStatCard
              label="Total Listings"
              value={loading ? "—" : stats.total}
              icon={Building2}
              tone="brand"
            />
            <DashboardStatCard
              label="Approved & Live"
              value={loading ? "—" : stats.approved}
              icon={CheckCircle2}
              tone="teal"
            />
            <DashboardStatCard
              label="Pending Review"
              value={loading ? "—" : stats.pending}
              icon={Clock}
              tone="accent"
            />
            <DashboardStatCard
              label="Draft / Rejected"
              value={loading ? "—" : stats.draftOrRejected}
              icon={FileEdit}
              tone="neutral"
            />
          </div>

          <Card className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-charcoal">Recent Listings Activity</h2>
                <p className="text-xs text-slate-500">
                  Track admin review notes and publish drafts when ready.
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setTab("listings")}>
                View All Listings
              </Button>
            </div>

            {loading ? (
              <div className="mt-4 h-28 animate-pulse rounded-xl bg-slate-100" />
            ) : listings.length === 0 ? (
              <div className="mt-6">
                <EmptyState
                  icon={Building2}
                  title="No listings created yet"
                  description="Add your hotel, restaurant, tour agency, or adventure service and submit it for verification."
                  action={
                    <Button variant="teal" onClick={openCreate}>
                      Create First Listing
                    </Button>
                  }
                />
              </div>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {listings.slice(0, 5).map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <p className="font-bold text-charcoal">{item.name}</p>
                      <p className="text-xs text-slate-500">
                        {item.category.replace("_", " ")} · {item.city}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={STATUS_BADGE[item.status] || "neutral"}>{item.status}</Badge>
                      <Button variant="outline" size="sm" onClick={() => openEdit(item)}>
                        Edit
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}

      {!error && activeTab === "listings" && (
        <div className="space-y-4">
          <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex flex-wrap gap-2">
              {["all", "approved", "pending", "draft", "rejected"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold capitalize transition ${
                    statusFilter === st
                      ? "border-teal-600 bg-teal-600 text-white"
                      : "border-slate-200 bg-canvas text-slate-600 hover:border-teal-300"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <span className="text-xs text-slate-500">
              Showing {visibleListings.length} of {listings.length}
            </span>
          </Card>

          {loading ? (
            <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />
          ) : visibleListings.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No listings in this view"
              description="Create a new tourism listing or switch status filters."
              action={
                <Button variant="teal" onClick={openCreate}>
                  Add Listing
                </Button>
              }
            />
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {visibleListings.map((item) => (
                <Card key={item.id} className="flex h-full flex-col overflow-hidden">
                  {item.display_image_url && (
                    <div className="aspect-[16/9] w-full overflow-hidden bg-slate-100">
                      <img
                        src={item.display_image_url}
                        alt={item.name}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    </div>
                  )}
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-lg font-bold text-charcoal">{item.name}</h2>
                        <p className="text-xs text-slate-500">
                          {item.category.replace("_", " ")} · {item.city}
                          {item.state ? `, ${item.state}` : ""}
                        </p>
                      </div>
                      <Badge variant={STATUS_BADGE[item.status] || "neutral"}>{item.status}</Badge>
                    </div>

                    <p className="mt-3 line-clamp-3 flex-1 text-sm text-slate-600">
                      {item.description}
                    </p>

                    {item.admin_notes && (
                      <p className="mt-3 rounded-xl bg-amber-50 p-2.5 text-xs text-amber-900">
                        <strong>Admin note:</strong> {item.admin_notes}
                      </p>
                    )}

                    <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                      <Button variant="outline" size="sm" onClick={() => openEdit(item)}>
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                      {(item.status === "draft" || item.status === "rejected") && (
                        <Button
                          variant="teal"
                          size="sm"
                          onClick={() => handleSubmitForApproval(item.id)}
                        >
                          <Send className="h-3.5 w-3.5" aria-hidden="true" />
                          Submit for Approval
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setDeleteTarget(item)}
                        aria-label={`Delete ${item.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {!error && activeTab === "create" && (
        <Card className="p-6">
          <div className="mb-5 flex items-center justify-between border-b border-slate-100 pb-4">
            <h2 className="text-lg font-bold text-charcoal">
              {editingId ? "Edit Business Listing" : "Create New Business Listing"}
            </h2>
            <Button variant="ghost" size="sm" onClick={() => setTab("listings")}>
              Back to Listings
            </Button>
          </div>

          <form onSubmit={(e) => handleSave(e, false)} className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="biz-name" className="mb-1 block text-xs font-semibold text-slate-700">
                Business Name *
              </label>
              <input
                id="biz-name"
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Himalayan Cedar Homestay"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none"
              />
              {fieldErrors.name && <p className="mt-1 text-xs text-rose-600">{fieldErrors.name}</p>}
            </div>

            <div>
              <label htmlFor="biz-category" className="mb-1 block text-xs font-semibold text-slate-700">
                Category *
              </label>
              <select
                id="biz-category"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none"
              >
                {BUSINESS_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="biz-dest" className="mb-1 block text-xs font-semibold text-slate-700">
                Linked Destination <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <select
                id="biz-dest"
                value={form.destination}
                onChange={(e) => setForm({ ...form, destination: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none"
              >
                <option value="">None / General region</option>
                {destinations.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}, {d.region}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="biz-city" className="mb-1 block text-xs font-semibold text-slate-700">
                City *
              </label>
              <input
                id="biz-city"
                type="text"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="e.g. Manali"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none"
              />
              {fieldErrors.city && <p className="mt-1 text-xs text-rose-600">{fieldErrors.city}</p>}
            </div>

            <div>
              <label htmlFor="biz-state" className="mb-1 block text-xs font-semibold text-slate-700">
                State / Region
              </label>
              <input
                id="biz-state"
                type="text"
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                placeholder="e.g. Himachal Pradesh"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="biz-price" className="mb-1 block text-xs font-semibold text-slate-700">
                Price Range (approx.)
              </label>
              <input
                id="biz-price"
                type="text"
                value={form.price_range}
                onChange={(e) => setForm({ ...form, price_range: e.target.value })}
                placeholder="e.g. ₹1,800 - ₹3,200 / night"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="biz-phone" className="mb-1 block text-xs font-semibold text-slate-700">
                Contact Phone
              </label>
              <input
                id="biz-phone"
                type="text"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91-..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="biz-email" className="mb-1 block text-xs font-semibold text-slate-700">
                Contact Email
              </label>
              <input
                id="biz-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="bookings@business.local"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="biz-website" className="mb-1 block text-xs font-semibold text-slate-700">
                Website URL
              </label>
              <input
                id="biz-website"
                type="url"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                placeholder="https://..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="biz-address" className="mb-1 block text-xs font-semibold text-slate-700">
                Street Address
              </label>
              <input
                id="biz-address"
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Full address"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="biz-image-url" className="mb-1 block text-xs font-semibold text-slate-700">
                Image URL <span className="font-normal text-slate-400">(or upload file)</span>
              </label>
              <input
                id="biz-image-url"
                type="url"
                value={form.image_url}
                onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                placeholder="https://images.unsplash.com/..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="biz-image-file" className="mb-1 block text-xs font-semibold text-slate-700">
                Upload Image (.jpg, .png, .webp, max 5MB)
              </label>
              <label
                htmlFor="biz-image-file"
                className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 bg-canvas px-3.5 py-2.5 text-xs font-medium text-slate-600 hover:border-brand-400"
              >
                <Upload className="h-4 w-4 text-teal-600" aria-hidden="true" />
                <span className="truncate">{imageFile ? imageFile.name : "Choose image file"}</span>
                <input
                  id="biz-image-file"
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp"
                  onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                  className="sr-only"
                />
              </label>
              {fieldErrors.image_file && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.image_file}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="biz-desc" className="mb-1 block text-xs font-semibold text-slate-700">
                Description *
              </label>
              <textarea
                id="biz-desc"
                rows={4}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe services, amenities, or tour specialties..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none"
              />
              {fieldErrors.description && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.description}</p>
              )}
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4 sm:col-span-2">
              <Button type="submit" variant="outline" loading={submitting}>
                Save as Draft
              </Button>
              <Button
                type="button"
                variant="teal"
                loading={submitting}
                onClick={(e) => handleSave(e, true)}
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                Save &amp; Submit for Approval
              </Button>
            </div>
          </form>
        </Card>
      )}

      {!error && activeTab === "profile" && (
        <Card className="p-6">
          <h2 className="mb-4 text-lg font-bold text-charcoal">Business Profile Details</h2>
          <form onSubmit={handleSaveProfile} className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="bp-name" className="mb-1 block text-xs font-semibold text-slate-700">
                Organization / Business Name
              </label>
              <input
                id="bp-name"
                type="text"
                value={bizProfile.business_name}
                onChange={(e) => updateBizProfileField("business_name", e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="bp-email" className="mb-1 block text-xs font-semibold text-slate-700">
                Account Email
              </label>
              <input
                id="bp-email"
                type="email"
                value={bizProfile.email}
                onChange={(e) => updateBizProfileField("email", e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="bp-phone" className="mb-1 block text-xs font-semibold text-slate-700">
                Business Phone
              </label>
              <input
                id="bp-phone"
                type="text"
                value={bizProfile.phone}
                onChange={(e) => updateBizProfileField("phone", e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="bp-city" className="mb-1 block text-xs font-semibold text-slate-700">
                Operating City
              </label>
              <input
                id="bp-city"
                type="text"
                value={bizProfile.city}
                onChange={(e) => updateBizProfileField("city", e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="bp-bio" className="mb-1 block text-xs font-semibold text-slate-700">
                Business Overview
              </label>
              <textarea
                id="bp-bio"
                rows={3}
                value={bizProfile.bio}
                onChange={(e) => updateBizProfileField("bio", e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div className="flex justify-end sm:col-span-2">
              <Button type="submit" variant="primary" loading={savingProfile}>
                <Save className="h-4 w-4" aria-hidden="true" />
                Save Business Profile
              </Button>
            </div>
          </form>
        </Card>
      )}

      <ConfirmationModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete business listing?"
        confirmLabel="Delete listing"
        loading={deleting}
      >
        {deleteTarget && (
          <p>
            Are you sure you want to permanently remove <strong>{deleteTarget.name}</strong>?
          </p>
        )}
      </ConfirmationModal>
    </DashboardShell>
  );
}
