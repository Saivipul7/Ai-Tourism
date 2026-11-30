import client from "./client";

export async function listDestinations(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== "" && v !== null && v !== undefined)
  );
  const { data } = await client.get("/destinations/", { params: cleanParams });
  return data;
}

export async function getDestination(id) {
  const { data } = await client.get(`/destinations/${id}/`);
  return data;
}
