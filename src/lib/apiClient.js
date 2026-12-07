import axios from "axios";
import { toast } from "react-toastify";

// In a Tauri bundle the app is served from a custom scheme (tauri://), so
// hitting /api locally will 404 because Next API routes are not bundled with
// Use the exact base URL defined in the environment variable.
// It is the developer's responsibility to change this during build (e.g. to the vercel URL).
const defaultBase = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
function mapLocalhostForAndroidEmulator(base) {
    if (typeof navigator === "undefined" || !base) return base;
    const ua = navigator.userAgent || "";
    const isAndroid = /Android/i.test(ua);
    if (!isAndroid) return base;
    try {
        const url = new URL(base, window.location?.origin || undefined);
        if (url.hostname === "localhost" || url.hostname === "127.0.0.1") {
            url.hostname = "10.0.2.2"; // Android emulator host alias
            return url.toString();
        }
    } catch (e) {
        // If base isn't a full URL, fallback to simple replace
        if (base.includes("localhost")) return base.replace("localhost", "10.0.2.2");
    }
    return base;
}

const resolvedBase = mapLocalhostForAndroidEmulator(defaultBase);

const finalBaseURL = resolvedBase || (typeof window !== "undefined" ? window.location.origin : "");

const apiClient = axios.create({
    baseURL: finalBaseURL,
    withCredentials: false,
});

// ── Offline support ──────────────────────────────────────────────────────
// Every successful GET is saved to localStorage; when the network is down the
// last saved copy is returned instead (response.fromCache = true), so pages
// keep showing data offline. Only GETs, never writes.
// ponytail: localStorage (~5 MB total), giant responses skipped; move to IndexedDB if that gets tight.
const CACHE_PREFIX = "api_cache:";
const MAX_CACHED_CHARS = 1_000_000;
const OFFLINE_MESSAGE = "No internet connection. Please turn on your internet and try again.";

const isGet = (config) => (config?.method || "get").toLowerCase() === "get";
const cacheKey = (config) => CACHE_PREFIX + apiClient.getUri(config);

apiClient.interceptors.request.use((config) => {
    // A hung request on a weak signal should fall back to cache, not spin forever.
    if (isGet(config) && !config.timeout) config.timeout = 20000;
    return config;
});

apiClient.interceptors.response.use(
    (response) => {
        if (isGet(response.config) && response.status === 200 && typeof localStorage !== "undefined") {
            try {
                const json = JSON.stringify(response.data);
                if (json.length <= MAX_CACHED_CHARS) localStorage.setItem(cacheKey(response.config), json);
            } catch {
                // quota full / not serialisable — caching is best-effort
            }
        }
        return response;
    },
    (error) => {
        const networkFailure = !error?.response && !axios.isCancel(error);
        // Themed app toast (globals.css "Toasts"); toastId dedupes parallel failures.
        // Not on the home page: its calls are background prefetches, the toast belongs to pages that use the data.
        const onHome = typeof location !== "undefined" && /^\/(index\.html)?$/.test(location.pathname);
        if (networkFailure && !onHome) toast.warn("Please turn on your internet", { toastId: "offline", autoClose: 3000 });
        if (networkFailure && isGet(error.config) && typeof localStorage !== "undefined") {
            try {
                const cached = localStorage.getItem(cacheKey(error.config));
                if (cached !== null) {
                    return { data: JSON.parse(cached), status: 200, statusText: "OK (cached)", headers: {}, config: error.config, fromCache: true };
                }
            } catch {
                // corrupt entry — fall through to the error
            }
        }
        if (networkFailure) error.message = OFFLINE_MESSAGE;
        if (error?.response?.data?.error && !error.message) {
            error.message = error.response.data.error;
        }
        return Promise.reject(error);
    }
);

export default apiClient;
