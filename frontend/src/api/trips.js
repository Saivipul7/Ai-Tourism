import client from "./client";

export async function generateTrip(payload) {
  const { data } = await client.post("/trips/generate/", payload);
  return data;
}

export async function saveTrip(payload) {
  const { data } = await client.post("/trips/", payload);
  return data;
}

export async function listTrips(params = {}) {
  const { data } = await client.get("/trips/", { params });
  return data;
}

export async function getTrip(id) {
  const { data } = await client.get(`/trips/${id}/`);
  return data;
}

export async function updateTrip(id, payload) {
  const { data } = await client.patch(`/trips/${id}/`, payload);
  return data;
}

export async function deleteTrip(id) {
  await client.delete(`/trips/${id}/`);
}
