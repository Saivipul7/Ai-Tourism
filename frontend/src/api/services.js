import client from "./client";

export async function geocodePlace(query) {
  const { data } = await client.get("/services/geocode/", { params: { q: query } });
  return data;
}

export async function reverseGeocode(lat, lon) {
  const { data } = await client.get("/services/reverse-geocode/", { params: { lat, lon } });
  return data;
}

export async function fetchWeather({ lat, lon, destination, startDate, endDate }) {
  const params = {};
  if (lat !== undefined && lat !== null && lon !== undefined && lon !== null) {
    params.lat = lat;
    params.lon = lon;
  }
  if (destination) params.destination = destination;
  if (startDate) params.start_date = startDate;
  if (endDate) params.end_date = endDate;
  const { data } = await client.get("/services/weather/", { params });
  return data;
}

export async function fetchNearbyPlaces({ lat, lon, category = "safety", radius = 3000 }) {
  const { data } = await client.get("/services/nearby/", {
    params: { lat, lon, category, radius },
  });
  return data;
}

export async function fetchExchangeRates() {
  const { data } = await client.get("/services/exchange-rates/");
  return data;
}
