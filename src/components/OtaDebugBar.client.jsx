"use client";
import { useEffect, useState } from "react";

// DEBUG ONLY — shows OTA download progress on the home page.
// "Remove debug OTA" = delete this file + its 2 lines in src/app/page.js.
export default function OtaDebugBar() {
    const [info, setInfo] = useState(null);

    useEffect(() => {
        if (!window.__TAURI_INTERNALS__) return; // app only

        let alive = true;
        let unlisten;
        let first; // first progress event, the baseline for the speed
        const show = (next) => alive && setInfo(next);

        (async () => {
            try {
                const { invoke } = await import("@tauri-apps/api/core");
                const { listen } = await import("@tauri-apps/api/event");
                unlisten = await listen("hot-update://progress", ({ payload }) => {
                    const now = Date.now();
                    first ??= { at: now, bytes: payload.downloaded };
                    const secs = (now - first.at) / 1000;
                    show({ ...payload, speed: secs > 0 ? (payload.downloaded - first.bytes) / secs : 0 });
                });
                if (!alive) return unlisten();
                // OtaUpdater may already be downloading: the plugin makes this call wait for it
                // and answer "alreadyStaged", while the progress events reach us either way.
                const res = await invoke("plugin:hot-update|download");
                if (res?.status === "staged" || res?.status === "alreadyStaged") show({ ready: res.version });
            } catch (e) {
                show({ error: String(e?.message || e) });
            }
        })();

        return () => {
            alive = false;
            unlisten?.();
        };
    }, []);

    if (!info) return null;

    const mb = (bytes) => (bytes / 1048576).toFixed(1);
    const percent = info.total ? Math.round((info.downloaded / info.total) * 100) : 0;

    return (
        <div className="relative z-15 w-full max-w-md mb-3 px-[18px] text-center text-xs" role="status">
            {info.ready ? (
                <p className="font-bold text-primary">
                    New version {info.ready} download ho gaya. App band karke dobara kholein.
                </p>
            ) : info.error ? (
                <p className="text-error break-words">OTA failed: {info.error}</p>
            ) : (
                <>
                    <p className="mb-1">
                        Downloading update… {percent}% · {mb(info.downloaded)}/{mb(info.total)} MB · {mb(info.speed)} MB/s
                    </p>
                    <progress className="progress progress-primary w-full" value={percent} max="100" />
                </>
            )}
        </div>
    );
}
