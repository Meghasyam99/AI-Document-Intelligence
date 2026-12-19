export const extractError = (err: any, fallback = "Request failed") => {
  if (err?.code === "ECONNABORTED" || String(err?.message || "").toLowerCase().includes("timeout")) {
    return "Request timed out — the backend server may still be waking up. Please try again in a few seconds.";
  }
  const data = err?.response?.data;
  if (!data) return err?.message || fallback;
  if (typeof data === "string") {
    const trimmed = data.trim().toLowerCase();
    if (trimmed.startsWith("<!doctype") || trimmed.startsWith("<html")) {
      return "API returned HTML instead of JSON. Check that VITE_API_BASE_URL points to your Django backend.";
    }
    return data;
  }
  if (data.detail) return data.detail;
  const firstKey = Object.keys(data)[0];
  const value = Array.isArray(data[firstKey]) ? data[firstKey][0] : data[firstKey];
  return typeof value === "string" ? value : fallback;
};
