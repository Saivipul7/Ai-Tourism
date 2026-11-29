import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("tripwise-access");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export function getResults(data) {
  return Array.isArray(data) ? data : data?.results || [];
}

export function errorMessage(error) {
  const data = error?.response?.data;
  if (!data) return "Something went wrong. Please try again.";
  if (typeof data.detail === "string") return data.detail;
  return Object.values(data).flat().join(" ");
}

export default api;
