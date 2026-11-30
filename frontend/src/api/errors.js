export function getErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  if (!error) return fallback;
  if (!error.response) {
    return "Network error. Please check your connection and make sure the server is running.";
  }

  const data = error.response.data;
  if (!data) return fallback;
  if (typeof data.message === "string" && data.message.trim()) {
    return data.message;
  }
  if (typeof data.detail === "string" && data.detail.trim()) {
    return data.detail;
  }
  if (typeof data === "string") return data;

  return fallback;
}

export function getFieldErrors(error) {
  const details = error?.response?.data?.details;
  if (!details || typeof details !== "object" || Array.isArray(details)) {
    return {};
  }

  const mapped = {};
  for (const [key, value] of Object.entries(details)) {
    if (Array.isArray(value) && value.length > 0) {
      mapped[key] = String(value[0]);
    } else if (typeof value === "string") {
      mapped[key] = value;
    }
  }
  return mapped;
}
