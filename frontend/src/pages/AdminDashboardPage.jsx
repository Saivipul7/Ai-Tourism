import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookmarkCheck,
  Building2,
  CheckCircle2,
  Compass,
  Edit3,
  LayoutDashboard,
  MapPin,
  Plus,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";
import {
  createAdminDestination,
  deleteAdminDestination,
  deleteAdminListing,
  fetchAdminStats,
  listAdminListings,
  listAdminTrips,
  listAdminUsers,
  moderateListing,
  updateAdminDestination,
  updateAdminUser,
} from "../api/admin";
import { listDestinations } from "../api/destinations";
import { getErrorMessage } from "../api/errors";
import DashboardShell from "../components/layout/DashboardShell";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";
import ConfirmationModal from "../components/ui/ConfirmationModal";
import DashboardStatCard from "../components/ui/DashboardStatCard";
import ErrorState from "../components/ui/ErrorState";
import SearchBar from "../components/ui/SearchBar";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatINR } from "../utils/formatters";

const DEST_CATEGORIES = [
  "beach",
  "mountain",
  "nature",
  "history",
  "culture",
  "adventure",
  "religious",
  "food",
  "city",
  "relaxation",
];

const BLANK_DEST = {
  name: "",
  country: "India",
  region: "",
  category: "nature",
  estimated_budget: "3000",
  best_season: "October to March",
  description: "",
  image_url: "",
  latitude: "",
  longitude: "",
};

export default function AdminDashboardPage() {
  const { user: currentUser } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const tabParam = searchParams.get("tab") || "overview";
  const activeTab = ["overview", "listings", "destinations", "users", "trips"].includes(tabParam)
    ? tabParam
    : "overview";

  const [stats, setStats] = useState(null);
  const [listings, setListings] = useState([]);
  const [listingStatus, setListingStatus] = useState("all");
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("all");
  const [destinations, setDestinations] = useState([]);
  const [trips, setTrips] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notesByListing, setNotesByListing] = useState({});

  const [showDestForm, setShowDestForm] = useState(false);
  const [editingDestId, setEditingDestId] = useState(null);
  const [destForm, setDestForm] = useState(BLANK_DEST);
  const [savingDest, setSavingDest] = useState(false);
  const [destToDelete, setDestToDelete] = useState(null);
  const [listingToDelete, setListingToDelete] = useState(null);

  const setTab = (nextTab) => {
    setSearchParams({ tab: nextTab }, { replace: true });
  };

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [statsRes, listingsRes, usersRes, destsRes, tripsRes] = await Promise.all([
        fetchAdminStats(),
        listAdminListings({ status: listingStatus }),
        listAdminUsers(),
        listDestinations({ page: 1 }),
        listAdminTrips(),
      ]);
      setStats(statsRes);
      setListings(listingsRes.results || (Array.isArray(listingsRes) ? listingsRes : []));
      setUsers(usersRes.results || (Array.isArray(usersRes) ? usersRes : []));
      setDestinations(destsRes.results || []);
      setTrips(tripsRes.results || (Array.isArray(tripsRes) ? tripsRes : []));
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load admin console data."));
    } finally {
      setLoading(false);
    }
  }, [listingStatus]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      const matchesSearch =
        !q ||
        u.username.toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q);
      const matchesRole = userRoleFilter === "all" || u.role === userRoleFilter;
      return matchesSearch && matchesRole;
    });
  }, [users, userSearch, userRoleFilter]);

  const pendingListings = useMemo(
    () => listings.filter((l) => l.status === "pending"),
    [listings]
  );

  const handleModerate = async (listingId, action) => {
    try {
      await moderateListing(listingId, {
        action,
        admin_notes: notesByListing[listingId] || "",
      });
      showToast(`Listing ${action === "approve" ? "approved" : "rejected"}.`, "success");
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err, "Could not update listing status."), "error");
    }
  };

  const handleDeleteListing = async () => {
    if (!listingToDelete) return;
    try {
      await deleteAdminListing(listingToDelete.id);
      showToast("Business listing removed.", "success");
      setListingToDelete(null);
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err, "Could not delete listing."), "error");
    }
  };

  const handleUserRoleChange = async (userId, nextRole) => {
    try {
      await updateAdminUser(userId, { role: nextRole });
      showToast("User role updated.", "success");
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err, "Could not update user role."), "error");
    }
  };

  const handleUserToggleActive = async (target) => {
    try {
      await updateAdminUser(target.id, { is_active: !target.is_active });
      showToast(`User ${target.is_active ? "deactivated" : "activated"}.`, "success");
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err, "Could not update user status."), "error");
    }
  };

  const openEditDestination = (dest) => {
    setEditingDestId(dest.id);
    setDestForm({
      name: dest.name || "",
      country: dest.country || "India",
      region: dest.region || "",
      category: dest.category || "nature",
      estimated_budget: String(dest.estimated_budget || "3000"),
      best_season: dest.best_season || "",
      description: dest.description || "",
      image_url: dest.image_url || "",
      latitude: dest.latitude ?? "",
      longitude: dest.longitude ?? "",
    });
    setShowDestForm(true);
  };

  const handleSaveDestination = async (e) => {
    e.preventDefault();
    if (!destForm.name.trim() || !destForm.region.trim() || !destForm.description.trim()) {
      showToast("Name, region, and description are required.", "error");
      return;
    }
    setSavingDest(true);
    try {
      const payload = {
        name: destForm.name.trim(),
        country: destForm.country.trim() || "India",
        region: destForm.region.trim(),
        category: destForm.category,
        estimated_budget: Number(destForm.estimated_budget) || 3000,
        best_season: destForm.best_season.trim() || "October to March",
        description: destForm.description.trim(),
        image_url: destForm.image_url.trim(),
        is_demo_data: false,
      };
      if (destForm.latitude !== "" && destForm.longitude !== "") {
        payload.latitude = Number(destForm.latitude);
        payload.longitude = Number(destForm.longitude);
      }
      if (editingDestId) {
        await updateAdminDestination(editingDestId, payload);
        showToast("Destination updated.", "success");
      } else {
        await createAdminDestination(payload);
        showToast("Destination added.", "success");
      }
      setDestForm(BLANK_DEST);
      setEditingDestId(null);
      setShowDestForm(false);
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err, "Could not save destination."), "error");
    } finally {
      setSavingDest(false);
    }
  };

  const handleDeleteDestination = async () => {
    if (!destToDelete) return;
    try {
      await deleteAdminDestination(destToDelete.id);
      showToast("Destination removed.", "success");
      setDestToDelete(null);
      await loadAll();
    } catch (err) {
      showToast(getErrorMessage(err, "Could not delete destination."), "error");
    }
  };

  const navItems = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    {
      id: "listings",
      label: "Business Approvals",
      icon: Building2,
      badge: stats?.listings_pending || null,
    },
    {
      id: "destinations",
      label: "Destinations",
      icon: MapPin,
      badge: stats?.destinations_total || null,
    },
    { id: "users", label: "Users & Roles", icon: Users, badge: stats?.users_total || null },
    { id: "trips", label: "Trips Monitor", icon: BookmarkCheck, badge: stats?.trips_total || null },
  ];

  return (
    <DashboardShell
      portalLabel="Platform Admin"
      portalBadgeVariant="accent"
      title="Admin Console"
      subtitle={`Signed in as ${currentUser?.username}. Moderate businesses, manage destinations, and oversee users.`}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setTab}
      headerAction={
        <>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-accent-600">
              {navItems.find((n) => n.id === activeTab)?.label}
            </p>
            <p className="text-sm text-slate-600">
              All statistics and tables reflect live SQLite records.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={loadAll} loading={loading}>
            Refresh Data
          </Button>
        </>
      }
    >
      {error && <ErrorState message={error} onRetry={loadAll} />}

      {!error && loading && <div className="h-48 animate-pulse rounded-2xl bg-slate-200" />}

      {!error && !loading && activeTab === "overview" && stats && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <DashboardStatCard
              label="Total Users"
              value={stats.users_total}
              hint={`${stats.tourists_count} tourists · ${stats.business_owners_count} owners · ${stats.admins_count} admins`}
              icon={Users}
              tone="brand"
            />
            <DashboardStatCard
              label="Destinations"
              value={stats.destinations_total}
              hint="Active catalog entries"
              icon={MapPin}
              tone="teal"
            />
            <DashboardStatCard
              label="Saved Trips"
              value={stats.trips_total}
              hint="User-saved itineraries"
              icon={Compass}
              tone="neutral"
            />
            <DashboardStatCard
              label="Pending Approvals"
              value={stats.listings_pending}
              hint={`${stats.listings_approved} approved · ${stats.listings_rejected} rejected`}
              icon={Building2}
              tone="accent"
            />
          </div>

          <Card className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-charcoal">
                  Pending Business Moderation Queue
                </h2>
                <p className="text-xs text-slate-500">
                  Review newly submitted listings before they appear on destination pages.
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setTab("listings")}>
                Open Full Moderation Queue
              </Button>
            </div>

            {pendingListings.length === 0 ? (
              <p className="mt-4 rounded-xl bg-canvas p-4 text-sm text-slate-600">
                No listings currently waiting for approval.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {pendingListings.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4"
                  >
                    <div>
                      <p className="font-bold text-charcoal">{item.name}</p>
                      <p className="text-xs text-slate-500">
                        {item.category.replace("_", " ")} · {item.city} · Owner:{" "}
                        {item.owner_username}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleModerate(item.id, "approve")}
                      >
                        Approve
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => handleModerate(item.id, "reject")}
                      >
                        Reject
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {!error && !loading && activeTab === "listings" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-charcoal">Business Listings Moderation</h2>
            <select
              aria-label="Filter listings by status"
              value={listingStatus}
              onChange={(e) => setListingStatus(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-charcoal"
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending approval</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="draft">Draft</option>
            </select>
          </div>

          {listings.length === 0 ? (
            <Card className="p-8 text-center text-sm text-slate-600">
              No business listings match this status filter.
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {listings.map((item) => (
                <Card key={item.id} className="overflow-hidden">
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
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-bold text-charcoal">{item.name}</h3>
                        <p className="text-xs text-slate-500">
                          {item.category.replace("_", " ")} · {item.city}
                          {item.state ? `, ${item.state}` : ""} · Owner:{" "}
                          <strong>{item.owner_username}</strong>
                        </p>
                      </div>
                      <Badge
                        variant={
                          item.status === "approved"
                            ? "brand"
                            : item.status === "pending"
                            ? "warning"
                            : item.status === "rejected"
                            ? "danger"
                            : "neutral"
                        }
                      >
                        {item.status}
                      </Badge>
                    </div>

                    <p className="mt-3 text-sm text-slate-600">{item.description}</p>
                    {(item.phone || item.email || item.price_range) && (
                      <p className="mt-2 text-xs text-slate-500">
                        {[item.price_range, item.phone, item.email].filter(Boolean).join(" · ")}
                      </p>
                    )}

                    <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                      <input
                        type="text"
                        value={notesByListing[item.id] ?? item.admin_notes ?? ""}
                        onChange={(e) =>
                          setNotesByListing((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        placeholder="Optional moderation note for business owner..."
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-brand-600 focus:outline-none"
                      />
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleModerate(item.id, "approve")}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Approve
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => handleModerate(item.id, "reject")}
                        >
                          <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          Reject
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setListingToDelete(item)}
                          aria-label={`Delete listing ${item.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {!error && !loading && activeTab === "destinations" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-charcoal">
              Destinations Catalog ({destinations.length})
            </h2>
            <Button
              variant="accent"
              size="sm"
              onClick={() => {
                setEditingDestId(null);
                setDestForm(BLANK_DEST);
                setShowDestForm((s) => !s);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {showDestForm ? "Close Form" : "Add Destination"}
            </Button>
          </div>

          {showDestForm && (
            <Card className="p-6">
              <h3 className="mb-4 text-base font-bold text-charcoal">
                {editingDestId ? "Edit Destination" : "Add New Destination"}
              </h3>
              <form onSubmit={handleSaveDestination} className="grid gap-4 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="Destination name *"
                  value={destForm.name}
                  onChange={(e) => setDestForm({ ...destForm, name: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
                <input
                  type="text"
                  placeholder="State / Region *"
                  value={destForm.region}
                  onChange={(e) => setDestForm({ ...destForm, region: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
                <input
                  type="text"
                  placeholder="Country"
                  value={destForm.country}
                  onChange={(e) => setDestForm({ ...destForm, country: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
                <select
                  value={destForm.category}
                  onChange={(e) => setDestForm({ ...destForm, category: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                >
                  {DEST_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  placeholder="Daily budget (INR)"
                  value={destForm.estimated_budget}
                  onChange={(e) => setDestForm({ ...destForm, estimated_budget: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
                <input
                  type="text"
                  placeholder="Best season"
                  value={destForm.best_season}
                  onChange={(e) => setDestForm({ ...destForm, best_season: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
                <input
                  type="text"
                  placeholder="Latitude (optional)"
                  value={destForm.latitude}
                  onChange={(e) => setDestForm({ ...destForm, latitude: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
                <input
                  type="text"
                  placeholder="Longitude (optional)"
                  value={destForm.longitude}
                  onChange={(e) => setDestForm({ ...destForm, longitude: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
                <input
                  type="url"
                  placeholder="Image URL (optional)"
                  value={destForm.image_url}
                  onChange={(e) => setDestForm({ ...destForm, image_url: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm sm:col-span-2"
                />
                <textarea
                  rows={2}
                  placeholder="Description *"
                  value={destForm.description}
                  onChange={(e) => setDestForm({ ...destForm, description: e.target.value })}
                  className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm sm:col-span-2"
                />
                <div className="flex justify-end gap-2 sm:col-span-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setShowDestForm(false);
                      setEditingDestId(null);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="primary" loading={savingDest}>
                    {editingDestId ? "Update Destination" : "Save Destination"}
                  </Button>
                </div>
              </form>
            </Card>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {destinations.map((dest) => (
              <Card key={dest.id} className="flex items-start justify-between gap-3 p-4">
                <div>
                  <h3 className="font-bold text-charcoal">{dest.name}</h3>
                  <p className="text-xs text-slate-500">
                    {dest.region}, {dest.country}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-brand-700">
                    {formatINR(dest.estimated_budget)} / day · {dest.category}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openEditDestination(dest)}
                    aria-label={`Edit ${dest.name}`}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setDestToDelete(dest)}
                    aria-label={`Delete ${dest.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {!error && !loading && activeTab === "users" && (
        <div className="space-y-4">
          <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <SearchBar
              id="admin-user-search"
              value={userSearch}
              onChange={setUserSearch}
              placeholder="Search by username or email..."
              className="flex-1"
            />
            <select
              aria-label="Filter users by role"
              value={userRoleFilter}
              onChange={(e) => setUserRoleFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
            >
              <option value="all">All roles</option>
              <option value="tourist">Tourist</option>
              <option value="business_owner">Business Owner</option>
              <option value="admin">Admin</option>
            </select>
          </Card>

          <Card className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-canvas text-left text-xs font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-semibold text-charcoal">{u.username}</td>
                    <td className="px-4 py-3 text-slate-600">{u.email}</td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Role for ${u.username}`}
                        value={u.role}
                        disabled={u.id === currentUser?.id}
                        onChange={(e) => handleUserRoleChange(u.id, e.target.value)}
                        className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium"
                      >
                        <option value="tourist">Tourist</option>
                        <option value="business_owner">Business Owner</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={u.is_active ? "brand" : "danger"}>
                        {u.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={u.id === currentUser?.id}
                        onClick={() => handleUserToggleActive(u)}
                      >
                        {u.is_active ? "Deactivate" : "Activate"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {!error && !loading && activeTab === "trips" && (
        <Card className="overflow-x-auto">
          <div className="border-b border-slate-100 px-5 py-4">
            <h2 className="text-lg font-bold text-charcoal">
              Saved Platform Trips ({trips.length})
            </h2>
            <p className="text-xs text-slate-500">
              Read-only overview of saved user itineraries stored in SQLite.
            </p>
          </div>
          {trips.length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No saved trips recorded yet.</p>
          ) : (
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-canvas text-left text-xs font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Destination</th>
                  <th className="px-4 py-3">Duration</th>
                  <th className="px-4 py-3">Budget / Est.</th>
                  <th className="px-4 py-3">Engine</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {trips.map((t) => (
                  <tr key={t.id}>
                    <td className="px-4 py-3 font-semibold text-charcoal">{t.owner_username}</td>
                    <td className="px-4 py-3 text-slate-700">{t.destination_name}</td>
                    <td className="px-4 py-3 text-slate-600">{t.duration} days</td>
                    <td className="px-4 py-3 text-slate-700">
                      {formatINR(t.budget)} / {formatINR(t.estimated_cost)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={t.generated_by === "ai" ? "accent" : "neutral"}>
                        {t.generated_by}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      )}

      <ConfirmationModal
        isOpen={Boolean(destToDelete)}
        onClose={() => setDestToDelete(null)}
        onConfirm={handleDeleteDestination}
        title="Delete destination?"
        confirmLabel="Delete destination"
      >
        {destToDelete && (
          <p>
            Remove <strong>{destToDelete.name}</strong> from curated destinations?
          </p>
        )}
      </ConfirmationModal>

      <ConfirmationModal
        isOpen={Boolean(listingToDelete)}
        onClose={() => setListingToDelete(null)}
        onConfirm={handleDeleteListing}
        title="Delete business listing?"
        confirmLabel="Delete listing"
      >
        {listingToDelete && (
          <p>
            Permanently remove <strong>{listingToDelete.name}</strong> from the platform?
          </p>
        )}
      </ConfirmationModal>
    </DashboardShell>
  );
}
