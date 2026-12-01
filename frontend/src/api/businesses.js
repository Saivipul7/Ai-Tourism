import client from "./client";

export async function listPublicBusinesses(params = {}) {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== "" && v !== null && v !== undefined)
  );
  const { data } = await client.get("/businesses/public/", { params: clean });
  return data;
}

export async function listMyBusinesses() {
  const { data } = await client.get("/businesses/mine/");
  return data;
}

export async function createBusinessListing(formDataOrPayload) {
  const isFormData = formDataOrPayload instanceof FormData;
  const { data } = await client.post("/businesses/mine/", formDataOrPayload, {
    headers: isFormData ? { "Content-Type": "multipart/form-data" } : undefined,
  });
  return data;
}

export async function updateBusinessListing(id, formDataOrPayload) {
  const isFormData = formDataOrPayload instanceof FormData;
  const { data } = await client.patch(`/businesses/mine/${id}/`, formDataOrPayload, {
    headers: isFormData ? { "Content-Type": "multipart/form-data" } : undefined,
  });
  return data;
}

export async function deleteBusinessListing(id) {
  await client.delete(`/businesses/mine/${id}/`);
}

export async function submitBusinessListing(id) {
  const { data } = await client.post(`/businesses/mine/${id}/submit/`);
  return data;
}
