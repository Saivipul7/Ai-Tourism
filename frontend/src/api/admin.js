import client from "./client";

export async function fetchAdminStats() {
  const { data } = await client.get("/admin-panel/stats/");
  return data;
}

export async function listAdminUsers(params = {}) {
  const { data } = await client.get("/admin-panel/users/", { params });
  return data;
}

export async function updateAdminUser(id, payload) {
  const { data } = await client.patch(`/admin-panel/users/${id}/`, payload);
  return data;
}

export async function listAdminListings(params = {}) {
  const { data } = await client.get("/admin-panel/listings/", { params });
  return data;
}

export async function moderateListing(id, payload) {
  const { data } = await client.post(`/admin-panel/listings/${id}/moderate/`, payload);
  return data;
}

export async function deleteAdminListing(id) {
  await client.delete(`/admin-panel/listings/${id}/`);
}

export async function listAdminTrips(params = {}) {
  const { data } = await client.get("/admin-panel/trips/", { params });
  return data;
}

export async function createAdminDestination(payload) {
  const { data } = await client.post("/admin-panel/destinations/", payload);
  return data;
}

export async function updateAdminDestination(id, payload) {
  const { data } = await client.patch(`/admin-panel/destinations/${id}/`, payload);
  return data;
}

export async function deleteAdminDestination(id) {
  await client.delete(`/admin-panel/destinations/${id}/`);
}
