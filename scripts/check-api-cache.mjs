// Self-check for the offline cache in src/lib/apiClient.js:
//   node scripts/check-api-cache.mjs
import assert from "node:assert";
import { AxiosError } from "axios";

const store = new Map();
globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
};
process.env.NEXT_PUBLIC_API_BASE_URL = "https://example.test";
const { default: apiClient } = await import("../src/lib/apiClient.js");

const online = async (config) => ({ data: { masjids: [1, 2] }, status: 200, statusText: "OK", headers: {}, config });
const offline = async (config) => { throw new AxiosError("Network Error", "ERR_NETWORK", config); };

// 1. Online GET is returned and cached.
const fresh = await apiClient.get("/api/all-masjids", { adapter: online });
assert.deepEqual(fresh.data, { masjids: [1, 2] });
assert.equal(fresh.fromCache, undefined);

// 2. Offline GET falls back to the cached copy.
const cached = await apiClient.get("/api/all-masjids", { adapter: offline });
assert.deepEqual(cached.data, { masjids: [1, 2] });
assert.equal(cached.fromCache, true);

// 3. Offline GET with nothing cached → readable message.
await assert.rejects(apiClient.get("/api/notice", { adapter: offline }), /No internet connection/);

// 4. Writes are never served from cache.
await assert.rejects(apiClient.post("/api/all-masjids", {}, { adapter: offline }), /No internet connection/);

// 5. Server errors (with a response) are not masked by the cache.
const serverError = async (config) => {
    throw new AxiosError("Request failed", "ERR_BAD_RESPONSE", config, null, { status: 500, data: { error: "boom" }, headers: {}, config });
};
await assert.rejects(apiClient.get("/api/all-masjids", { adapter: serverError }), (e) => e.response?.status === 500);

console.log("apiClient offline cache: all checks passed");
