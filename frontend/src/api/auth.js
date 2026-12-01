import client from "./client";

export async function registerUser(payload) {
  const { data } = await client.post("/auth/register/", payload);
  return data;
}

export async function loginUser(payload) {
  const { data } = await client.post("/auth/login/", payload);
  return data;
}

export async function refreshToken(refresh) {
  const { data } = await client.post("/auth/refresh/", { refresh });
  return data;
}

export async function fetchCurrentUser() {
  const { data } = await client.get("/auth/me/");
  return data;
}

export async function updateCurrentUser(payload) {
  const { data } = await client.patch("/auth/me/", payload);
  return data;
}
