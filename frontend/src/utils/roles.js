export function getEffectiveRole(user) {
  if (!user) return "guest";
  if (user.is_superuser || user.is_staff || user.role === "admin") return "admin";
  if (user.role === "business_owner") return "business_owner";
  return "tourist";
}

export function getRoleDashboardPath(role) {
  if (role === "admin") return "/admin-dashboard";
  if (role === "business_owner") return "/business";
  if (role === "tourist") return "/trips";
  return "/";
}

export const ROLE_LABELS = {
  tourist: "Tourist",
  business_owner: "Business Owner",
  admin: "Admin",
};
