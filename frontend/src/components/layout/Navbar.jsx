import { useEffect, useRef, useState } from "react";
import {
  BookmarkCheck,
  Building2,
  ChevronDown,
  Compass,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Plus,
  ShieldCheck,
  Sparkles,
  User,
  Users,
  X,
} from "lucide-react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { getRoleDashboardPath, ROLE_LABELS } from "../../utils/roles";
import Badge from "../ui/Badge";
import Button from "../ui/Button";

function navLinkClass({ isActive }) {
  return `rounded-xl px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
    isActive
      ? "bg-brand-50 text-brand-700 font-semibold"
      : "text-slate-600 hover:bg-brand-50/50 hover:text-charcoal"
  }`;
}

function tabNavClass(isCurrent) {
  return `rounded-xl px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
    isCurrent
      ? "bg-brand-50 text-brand-700 font-semibold"
      : "text-slate-600 hover:bg-brand-50/50 hover:text-charcoal"
  }`;
}

export default function Navbar() {
  const { user, role, isAuthenticated, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const currentTab = new URLSearchParams(location.search).get("tab") || "overview";

  useEffect(() => {
    const handleOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    setMobileOpen(false);
    showToast("You have been signed out.", "info");
    navigate("/");
  };

  const brandTarget =
    role === "admin" || role === "business_owner" ? getRoleDashboardPath(role) : "/";

  return (
    <header
      className={`app-header sticky top-0 z-40 border-b backdrop-blur-md ${
        role === "admin"
          ? "border-amber-200/80 bg-white/95"
          : role === "business_owner"
          ? "border-teal-200/80 bg-white/95"
          : "border-slate-200/80 bg-white/95"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          to={brandTarget}
          className="flex shrink-0 items-center gap-2.5 text-lg font-extrabold tracking-tight text-charcoal"
        >
          <span
            className={`flex h-9 w-9 items-center justify-center rounded-xl text-white shadow-sm ${
              role === "admin"
                ? "bg-charcoal"
                : role === "business_owner"
                ? "bg-teal-600"
                : "bg-brand-600"
            }`}
          >
            {role === "admin" ? (
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            ) : role === "business_owner" ? (
              <Building2 className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Compass className="h-5 w-5" aria-hidden="true" />
            )}
          </span>
          <span className="flex items-center gap-2">
            <span>
              TripWise <span className="text-teal-600">AI</span>
            </span>
            {role === "admin" && (
              <Badge variant="accent" className="hidden sm:inline-flex">
                Admin Console
              </Badge>
            )}
            {role === "business_owner" && (
              <Badge variant="teal" className="hidden sm:inline-flex">
                Business Portal
              </Badge>
            )}
          </span>
        </Link>

        {/* Desktop navigation — adapted per role */}
        {role === "admin" ? (
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Admin navigation">
            <Link
              to="/admin-dashboard?tab=overview"
              className={tabNavClass(
                location.pathname === "/admin-dashboard" && currentTab === "overview"
              )}
            >
              <span className="inline-flex items-center gap-1.5">
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                Overview
              </span>
            </Link>
            <Link
              to="/admin-dashboard?tab=listings"
              className={tabNavClass(
                location.pathname === "/admin-dashboard" && currentTab === "listings"
              )}
            >
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-4 w-4" aria-hidden="true" />
                Business Approvals
              </span>
            </Link>
            <Link
              to="/admin-dashboard?tab=destinations"
              className={tabNavClass(
                location.pathname === "/admin-dashboard" && currentTab === "destinations"
              )}
            >
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4" aria-hidden="true" />
                Destinations
              </span>
            </Link>
            <Link
              to="/admin-dashboard?tab=users"
              className={tabNavClass(
                location.pathname === "/admin-dashboard" && currentTab === "users"
              )}
            >
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4" aria-hidden="true" />
                Users &amp; Roles
              </span>
            </Link>
          </nav>
        ) : role === "business_owner" ? (
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Business owner navigation">
            <Link
              to="/business?tab=overview"
              className={tabNavClass(
                location.pathname === "/business" && currentTab === "overview"
              )}
            >
              <span className="inline-flex items-center gap-1.5">
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                Dashboard
              </span>
            </Link>
            <Link
              to="/business?tab=listings"
              className={tabNavClass(
                location.pathname === "/business" && currentTab === "listings"
              )}
            >
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-4 w-4" aria-hidden="true" />
                My Listings
              </span>
            </Link>
            <Link
              to="/business?tab=profile"
              className={tabNavClass(
                location.pathname === "/business" && currentTab === "profile"
              )}
            >
              Business Profile
            </Link>
            <NavLink to="/explore" className={navLinkClass}>
              Explore Destinations
            </NavLink>
          </nav>
        ) : (
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/explore" className={navLinkClass}>
              Explore Destinations
            </NavLink>
            <NavLink to="/planner" className={navLinkClass}>
              Plan a Trip
            </NavLink>
            <NavLink to="/assistant" className={navLinkClass}>
              <span className="inline-flex items-center gap-1.5">
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                AI Assistant
              </span>
            </NavLink>
            {isAuthenticated && (
              <NavLink to="/trips" className={navLinkClass}>
                <span className="inline-flex items-center gap-1.5">
                  <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
                  My Trips
                </span>
              </NavLink>
            )}
          </nav>
        )}

        {/* Desktop actions */}
        <div className="hidden items-center gap-2.5 lg:flex">
          {role === "business_owner" ? (
            <Link to="/business?tab=create">
              <Button variant="teal" size="sm">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add Listing
              </Button>
            </Link>
          ) : role === "admin" ? (
            <Link to="/explore">
              <Button variant="outline" size="sm">
                Public Site
              </Button>
            </Link>
          ) : (
            <Link to="/planner">
              <Button variant="accent" size="sm">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Plan Your Trip
              </Button>
            </Link>
          )}

          {isAuthenticated ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-canvas px-3 py-1.5 text-sm font-medium text-charcoal hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="User profile menu"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
                  {user?.username?.slice(0, 1).toUpperCase() || "U"}
                </span>
                <span className="max-w-[110px] truncate">{user?.username}</span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-soft"
                >
                  <div className="border-b border-slate-100 px-3 py-2.5">
                    <p className="text-xs font-medium text-slate-400">Signed in as</p>
                    <p className="truncate text-sm font-bold text-charcoal">{user?.username}</p>
                    <Badge
                      variant={
                        role === "admin" ? "accent" : role === "business_owner" ? "teal" : "brand"
                      }
                      className="mt-1.5"
                    >
                      {ROLE_LABELS[role] || "Tourist"}
                    </Badge>
                  </div>

                  <Link
                    to={getRoleDashboardPath(role)}
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-charcoal hover:bg-slate-100"
                  >
                    <LayoutDashboard className="h-4 w-4 text-brand-600" />
                    {role === "admin"
                      ? "Admin Console"
                      : role === "business_owner"
                      ? "Business Dashboard"
                      : "My Trips Dashboard"}
                  </Link>

                  <Link
                    to="/profile"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
                  >
                    <User className="h-4 w-4 text-teal-600" />
                    Profile &amp; Settings
                  </Link>

                  <div className="my-1 border-t border-slate-100" />
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/login">
                <Button variant="ghost" size="sm">
                  Log in
                </Button>
              </Link>
              <Link to="/register">
                <Button variant="outline" size="sm">
                  Register
                </Button>
              </Link>
            </div>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500 lg:hidden"
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 lg:hidden">
          {role === "admin" ? (
            <nav className="flex flex-col gap-1" aria-label="Mobile admin navigation">
              <Link
                to="/admin-dashboard?tab=overview"
                className={tabNavClass(currentTab === "overview")}
                onClick={() => setMobileOpen(false)}
              >
                Admin Overview
              </Link>
              <Link
                to="/admin-dashboard?tab=listings"
                className={tabNavClass(currentTab === "listings")}
                onClick={() => setMobileOpen(false)}
              >
                Business Approvals
              </Link>
              <Link
                to="/admin-dashboard?tab=destinations"
                className={tabNavClass(currentTab === "destinations")}
                onClick={() => setMobileOpen(false)}
              >
                Destinations
              </Link>
              <Link
                to="/admin-dashboard?tab=users"
                className={tabNavClass(currentTab === "users")}
                onClick={() => setMobileOpen(false)}
              >
                Users &amp; Roles
              </Link>
              <Link
                to="/admin-dashboard?tab=trips"
                className={tabNavClass(currentTab === "trips")}
                onClick={() => setMobileOpen(false)}
              >
                Trips Monitor
              </Link>
              <NavLink to="/profile" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                Profile
              </NavLink>
            </nav>
          ) : role === "business_owner" ? (
            <nav className="flex flex-col gap-1" aria-label="Mobile business navigation">
              <Link
                to="/business?tab=overview"
                className={tabNavClass(currentTab === "overview")}
                onClick={() => setMobileOpen(false)}
              >
                Business Dashboard
              </Link>
              <Link
                to="/business?tab=listings"
                className={tabNavClass(currentTab === "listings")}
                onClick={() => setMobileOpen(false)}
              >
                My Listings
              </Link>
              <Link
                to="/business?tab=create"
                className={tabNavClass(currentTab === "create")}
                onClick={() => setMobileOpen(false)}
              >
                Add Listing
              </Link>
              <NavLink to="/explore" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                Explore Destinations
              </NavLink>
              <NavLink to="/profile" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                Profile
              </NavLink>
            </nav>
          ) : (
            <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
              <NavLink to="/" end className={navLinkClass} onClick={() => setMobileOpen(false)}>
                Home
              </NavLink>
              <NavLink to="/explore" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                Explore Destinations
              </NavLink>
              <NavLink to="/planner" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                Plan a Trip
              </NavLink>
              <NavLink to="/assistant" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                AI Travel Assistant
              </NavLink>
              {isAuthenticated && (
                <>
                  <NavLink to="/trips" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                    My Trips
                  </NavLink>
                  <NavLink to="/profile" className={navLinkClass} onClick={() => setMobileOpen(false)}>
                    Profile
                  </NavLink>
                </>
              )}
            </nav>
          )}

          <div className="mt-4 flex flex-col gap-2 border-t border-slate-100 pt-4">
            {role === "tourist" || role === "guest" ? (
              <Link to="/planner" onClick={() => setMobileOpen(false)}>
                <Button variant="accent" className="w-full">
                  <Sparkles className="h-4 w-4" />
                  Plan Your Trip
                </Button>
              </Link>
            ) : null}
            {isAuthenticated ? (
              <Button variant="outline" className="w-full" onClick={handleLogout}>
                <LogOut className="h-4 w-4" />
                Sign out ({user?.username})
              </Button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link to="/login" onClick={() => setMobileOpen(false)}>
                  <Button variant="outline" className="w-full">
                    Log in
                  </Button>
                </Link>
                <Link to="/register" onClick={() => setMobileOpen(false)}>
                  <Button variant="primary" className="w-full">
                    Register
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
