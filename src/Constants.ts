import { normaliseApiUrl } from "./lib/apiUrl";

/**
 * Base URL of the API. Set VITE_BACKEND_URL per environment; the localhost
 * default is only meaningful for a developer running the API alongside Vite.
 * A value without https:// is repaired rather than treated as a path.
 */
export const API_URL = normaliseApiUrl(import.meta.env.VITE_BACKEND_URL);

export const RZPY_KEYID = import.meta.env.VITE_RZPY_KEYID ?? "";
export const INVALID_SESSION_MSG = "Invalid session, please login again";
