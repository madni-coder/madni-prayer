"use client";
import React, { useEffect, useRef, useState } from "react";
import { FaAngleLeft } from "react-icons/fa";
import { useRouter } from "next/navigation";

export default function Qibla() {
    const router = useRouter();
    const [deviceHeading, setDeviceHeading] = useState(null);
    const [permissionGranted, setPermissionGranted] = useState(false);
    const [permissionError, setPermissionError] = useState(null);
    const [needsPermission, setNeedsPermission] = useState(false);
    const [qiblaDirection, setQiblaDirection] = useState(270); // Default 270° (West) — approx Qibla for South Asia
    const [isApproximateQibla, setIsApproximateQibla] = useState(true);
    const [location, setLocation] = useState(null);
    const [locationError, setLocationError] = useState(null);

    const [compassAccuracy, setCompassAccuracy] = useState(null);
    const [isIOS, setIsIOS] = useState(false);
    const [isAndroid, setIsAndroid] = useState(false);
    const orientationListenerRef = useRef(null);
    const orientationEventNameRef = useRef(null);
    const normalize = (n) => ((n % 360) + 360) % 360;

    const isIOSDevice = () =>
        /iPad|iPhone|iPod/.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

    const computeQiblaDirectionFromLocation = (latitude, longitude) => {
        const toRad = (deg) => (deg * Math.PI) / 180;
        const toDeg = (rad) => (rad * 180) / Math.PI;

        const kaabaLat = 21.4225;
        const kaabaLng = 39.8262;

        const phi1 = toRad(latitude);
        const phi2 = toRad(kaabaLat);
        const deltaLambda = toRad(kaabaLng - longitude);

        const y = Math.sin(deltaLambda);
        const x = Math.cos(phi1) * Math.tan(phi2) - Math.sin(phi1) * Math.cos(deltaLambda);

        return normalize(toDeg(Math.atan2(y, x)));
    };

    const getHeadingFromEvent = (e, prefersIOSHeading = false) => {
        // iOS Compass Coordinate System:
        // - webkitCompassHeading: 0° = North, 90° = East, 180° = South, 270° = West
        // - This gives us the device's heading relative to True North
        // - The value is already corrected for screen orientation and magnetic declination

        // For iOS devices, prefer webkitCompassHeading as it provides true magnetic heading
        if (prefersIOSHeading && typeof e.webkitCompassHeading === "number") {
            if (typeof e.webkitCompassAccuracy === "number") {
                setCompassAccuracy(e.webkitCompassAccuracy);
            }
            // webkitCompassHeading already gives us 0-360 degrees from true north
            // No need to invert or add screen angle as it's already corrected
            return e.webkitCompassHeading;
        }

        // Fallback check for webkitCompassHeading (shouldn't reach here on iOS)
        if (typeof e.webkitCompassHeading === "number") {
            if (typeof e.webkitCompassAccuracy === "number") {
                setCompassAccuracy(e.webkitCompassAccuracy);
            }
            return e.webkitCompassHeading;
        }

        // Android and other browsers use deviceorientation alpha
        if (typeof e.alpha === "number" && e.alpha !== null) {
            // Get screen orientation angle (for Android)
            const screenAngle =
                (window.screen &&
                    window.screen.orientation &&
                    typeof window.screen.orientation.angle === "number"
                    ? window.screen.orientation.angle
                    : window.orientation) || 0;

            // For Android: compensate for screen rotation
            // The alpha value represents rotation around Z-axis
            return normalize(360 - e.alpha - screenAngle);
        }

        return null;
    };

    const attachOrientationListener = (handler, prefersIOSHeading = false) => {
        // For iOS, always use "deviceorientation" (not "deviceorientationabsolute")
        // because webkitCompassHeading is only available on the standard deviceorientation event
        const eventName = prefersIOSHeading
            ? "deviceorientation"
            : ("ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation");

        window.addEventListener(eventName, handler, true);
        orientationListenerRef.current = handler;
        orientationEventNameRef.current = eventName;
    };

    const detachOrientationListener = () => {
        if (orientationListenerRef.current && orientationEventNameRef.current) {
            window.removeEventListener(orientationEventNameRef.current, orientationListenerRef.current, true);
        }
        window.removeEventListener("deviceorientation", orientationListenerRef.current, true);
        window.removeEventListener("deviceorientationabsolute", orientationListenerRef.current, true);
        orientationListenerRef.current = null;
        orientationEventNameRef.current = null;
    };

    // Detect iOS
    useEffect(() => {
        const checkIOS = () => {
            const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
                (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
            setIsIOS(isIOSDevice);
            setIsAndroid(/Android/.test(navigator.userAgent));
        };
        checkIOS();
    }, []);

    // Get user's location and fetch Qibla direction
    useEffect(() => {
        const getLocationAndQibla = async () => {
            if (!navigator.geolocation) {
                setLocationError("Geolocation is not supported by your browser");
                return;
            }

            const geolocationOptions = {
                enableHighAccuracy: true,
                timeout: 10000, // 10 seconds
                maximumAge: 0
            };

            navigator.geolocation.getCurrentPosition(
                async (position) => {
                    const { latitude, longitude } = position.coords;
                    setLocation({ latitude, longitude });
                    setLocationError(null); // Clear any previous errors

                    try {
                        // Fetch Qibla direction from Aladhan API
                        const response = await fetch(
                            `https://api.aladhan.com/v1/qibla/${latitude}/${longitude}`
                        );
                        const data = await response.json();

                        if (data.code === 200 && data.data && data.data.direction) {
                            setQiblaDirection(data.data.direction);
                            setIsApproximateQibla(false);
                        } else {
                            const computedDirection = computeQiblaDirectionFromLocation(latitude, longitude);
                            setQiblaDirection(computedDirection);
                            setIsApproximateQibla(false);
                        }
                    } catch (error) {
                        console.error("Error fetching Qibla direction:", error);
                        const computedDirection = computeQiblaDirectionFromLocation(latitude, longitude);
                        setQiblaDirection(computedDirection);
                        setIsApproximateQibla(false);
                    }
                },

                geolocationOptions
            );
        };

        getLocationAndQibla();
    }, []);

    useEffect(() => {
        let mounted = true;
        const prefersIOSHeading = isIOSDevice();

        const handleOrientation = (e) => {
            if (!mounted) return;
            const heading = getHeadingFromEvent(e, prefersIOSHeading);

            if (heading != null) {
                setDeviceHeading(heading);
            }
        };

        const initCompass = async () => {
            // Check if permission was previously granted
            const previouslyGranted = localStorage.getItem('qiblaCompassPermission') === 'granted';

            if (typeof DeviceOrientationEvent !== "undefined") {
                if (typeof DeviceOrientationEvent.requestPermission === "function") {
                    // iOS 13+ - check if we already have permission
                    if (previouslyGranted) {
                        try {
                            const permission = await DeviceOrientationEvent.requestPermission();
                            if (permission === "granted") {
                                setPermissionGranted(true);
                                setNeedsPermission(false);
                                detachOrientationListener();
                                attachOrientationListener(handleOrientation, prefersIOSHeading);
                            } else {
                                setNeedsPermission(true);
                            }
                        } catch (error) {
                            // Permission request requires user gesture
                            setNeedsPermission(true);
                        }
                    } else {
                        // First time - needs user gesture
                        setNeedsPermission(true);
                    }
                } else {
                    // Non-iOS or older iOS - no permission needed
                    setPermissionGranted(true);
                    localStorage.setItem('qiblaCompassPermission', 'granted');
                    detachOrientationListener();
                    attachOrientationListener(handleOrientation, prefersIOSHeading);
                }
            }
        };

        initCompass();

        return () => {
            mounted = false;
            detachOrientationListener();
        };
    }, []);

    const requestPermissionAndStartListening = async () => {
        try {
            if (typeof DeviceOrientationEvent !== "undefined" &&
                typeof DeviceOrientationEvent.requestPermission === "function") {
                // iOS 13+ requires user gesture to request permission
                const permission = await DeviceOrientationEvent.requestPermission();
                if (permission === "granted") {
                    setPermissionGranted(true);
                    setNeedsPermission(false);
                    setPermissionError(null);
                    localStorage.setItem('qiblaCompassPermission', 'granted');
                    const prefersIOSHeading = isIOSDevice();

                    // Define the orientation handler for iOS
                    const handleOrientation = (e) => {
                        const heading = getHeadingFromEvent(e, prefersIOSHeading);

                        if (heading != null) {
                            setDeviceHeading(heading);
                        }
                    };

                    detachOrientationListener();
                    attachOrientationListener(handleOrientation, prefersIOSHeading);

                    // Force a check to see if events are firing
                    console.log("iOS compass permission granted, listeners attached");
                } else {
                    setPermissionError("Permission denied. Please enable motion sensors in Settings > Privacy > Motion & Fitness.");
                    localStorage.setItem('qiblaCompassPermission', 'denied');
                }
            }
        } catch (error) {
            console.error("Error requesting device orientation permission:", error);
            setPermissionError("Failed to request permission. Please try again.");
        }
    };

    return (
        <section className="flex flex-col items-center justify-center min-h-[70vh] px-4 animate-fade-in bg-base-100">
            <button
                className="flex items-center gap-1.5 mb-3 mt-2 px-4 py-1.5 rounded-full text-base text-primary font-semibold bg-primary/10 border border-primary/30 shadow-[0_0_14px_rgba(52,211,153,0.25)] active:scale-95 transition-transform"
                onClick={() => router.push("/")}
                aria-label="Back to Home"
                style={{ alignSelf: "flex-start" }}
            >
                <FaAngleLeft /> Back
            </button>
            <h2
                className="text-3xl md:text-4xl font-bold mb-1 bg-gradient-to-b from-[#fbeaa6] via-[#d4af37] to-[#8f6a1c] bg-clip-text text-transparent drop-shadow-[0_2px_6px_rgba(212,175,55,0.35)]"
                style={{ fontFamily: "Georgia, 'Times New Roman', serif" }}
            >
                Qibla Direction
            </h2>
            {/* ornament divider */}
            <svg viewBox="0 0 200 12" className="w-48 h-3 mb-6" aria-hidden="true">
                <line x1="0" y1="6" x2="80" y2="6" stroke="#d4af37" strokeOpacity="0.6" strokeWidth="0.8" />
                <line x1="120" y1="6" x2="200" y2="6" stroke="#d4af37" strokeOpacity="0.6" strokeWidth="0.8" />
                <path d="M100 0 L105 6 L100 12 L95 6 Z" fill="#d4af37" />
                <circle cx="88" cy="6" r="2" fill="none" stroke="#d4af37" strokeWidth="0.8" />
                <circle cx="112" cy="6" r="2" fill="none" stroke="#d4af37" strokeWidth="0.8" />
            </svg>

            {permissionError && (
                <div className="alert alert-warning mb-4 max-w-2xl">
                    <svg xmlns="http://www.w3.org/2000/svg" className="stroke-current shrink-0 h-6 w-6" fill="none" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                    </svg>
                    <span>{permissionError}</span>
                </div>
            )}

            {locationError && !isAndroid && (
                <div className="alert alert-error mb-4 max-w-2xl">
                    <svg xmlns="http://www.w3.org/2000/svg" className="stroke-current shrink-0 h-6 w-6" fill="none" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>{locationError}</span>
                </div>
            )}

            {/* Android GPS error - show inline message only, no button */}
            {isAndroid && locationError && (
                <div className="alert alert-warning mb-4 max-w-2xl">
                    <svg xmlns="http://www.w3.org/2000/svg" className="stroke-current shrink-0 h-6 w-6" fill="none" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    <span>Please enable location services for accurate Qibla direction.</span>
                </div>
            )}

            {/* iOS only: Enable Compass button (requires user gesture for DeviceOrientation permission) */}
            {isIOS && needsPermission && !permissionGranted && (
                <div className="mb-4 text-center">
                    <button
                        onClick={requestPermissionAndStartListening}
                        className="btn btn-primary btn-lg"
                    >
                        🧭 Enable GPS
                    </button>
                    <p className="text-sm mt-2 opacity-70">Tap the button above to activate the Qibla compass</p>
                </div>
            )}

            <div className="glass-card p-6 max-w-2xl mx-8 text-center text-base-content">
                <div className="flex flex-col items-center mb-6">
                    <div
                        className="compass-container mt-[-40px]"
                        style={{
                            position: "relative",
                            width: 400,
                            height: 400,
                            display: "flex",
                            justifyContent: "center",
                            alignItems: "center",
                            overflow: "visible",
                            marginLeft: "40px",
                            marginRight: "40px",
                        }}
                    >
                        {/* Compass outer ring (golden/brass)
                            Rotation Logic:
                            - Compass ring rotates by -deviceHeading degrees
                            - This keeps North (N) pointing upward as device rotates
                            - Example: Device pointing East (90°) → ring rotates -90° → N points left
                            - All elements inside (N, E, S, W markers and compass face) rotate with the ring
                        */}
                        {/* UI only: fixed dark base plate + glow behind the ring (does not rotate) */}
                        <div
                            aria-hidden="true"
                            style={{
                                position: "absolute",
                                left: "50%",
                                top: "50%",
                                width: 372,
                                height: 372,
                                transform: "translate(-50%, -50%)",
                                borderRadius: "50%",
                                background: "radial-gradient(circle at 50% 30%, #1d2b23, #0a110d 70%)",
                                boxShadow:
                                    "0 30px 60px rgba(0,0,0,0.75), 0 0 50px rgba(52,211,153,0.18), inset 0 2px 2px rgba(255,255,255,0.12), inset 0 -6px 14px rgba(0,0,0,0.7)",
                                pointerEvents: "none",
                            }}
                        />
                        <div
                            style={{
                                position: "relative",
                                width: 350,
                                height: 350,
                                borderRadius: "50%",
                                background: "linear-gradient(145deg, #f6e08f 0%, #d4af37 22%, #8f6a1c 50%, #d4af37 75%, #f3d98a 100%)",
                                boxShadow:
                                    "0 12px 24px rgba(0,0,0,0.6), 0 0 40px rgba(212,175,55,0.3), inset 0 3px 4px rgba(255,255,255,0.55), inset 0 -4px 6px rgba(0,0,0,0.45)",
                                display: "flex",
                                justifyContent: "center",
                                alignItems: "center",
                                transform: deviceHeading
                                    ? `rotate(${-deviceHeading}deg)`
                                    : "rotate(0deg)",
                                transition: "transform 180ms ease-out",
                            }}
                        >
                            {/* North - Red - Fixed on golden ring */}
                            <div
                                style={{
                                    position: "absolute",
                                    top: -7,
                                    left: "50%",
                                    transform: "translateX(-50%)",
                                    color: "#3a2a08",
                                    fontWeight: "bold",
                                    fontSize: 22,
                                    fontFamily: "serif",
                                    zIndex: 15,
                                    textShadow: "0 1px 0 rgba(255,240,190,0.7), 0 -1px 1px rgba(0,0,0,0.35)",
                                }}
                            >
                                N
                            </div>

                            {/* East - Blackish Gray - Fixed on golden ring */}
                            <div
                                style={{
                                    position: "absolute",
                                    right: 2,
                                    top: "50%",
                                    transform: "translateY(-50%)",
                                    color: "#3a2a08",
                                    fontWeight: "bold",
                                    fontSize: 26,
                                    fontFamily: "serif",
                                    zIndex: 15,
                                    textShadow: "0 1px 0 rgba(255,240,190,0.7), 0 -1px 1px rgba(0,0,0,0.35)",
                                }}
                            >
                                E
                            </div>

                            {/* South - Blackish Gray - Fixed on golden ring */}
                            <div
                                style={{
                                    position: "absolute",
                                    bottom: -10,
                                    left: "50%",
                                    transform: "translateX(-50%)",
                                    color: "#3a2a08",
                                    fontWeight: "bold",
                                    fontSize: 26,
                                    fontFamily: "serif",
                                    zIndex: 15,
                                    textShadow: "0 1px 0 rgba(255,240,190,0.7), 0 -1px 1px rgba(0,0,0,0.35)",
                                }}
                            >
                                S
                            </div>

                            {/* West - Blackish Gray - Fixed on golden ring */}
                            <div
                                style={{
                                    position: "absolute",
                                    left: -1,
                                    top: "50%",
                                    transform: "translateY(-50%)",
                                    color: "#3a2a08",
                                    fontWeight: "bold",
                                    fontSize: 20,
                                    fontFamily: "serif",
                                    zIndex: 15,
                                    textShadow: "0 1px 0 rgba(255,240,190,0.7), 0 -1px 1px rgba(0,0,0,0.35)",
                                }}
                            >
                                W
                            </div>

                            {/* UI only: engraved ornament band on the ring */}
                            <svg
                                viewBox="0 0 350 350"
                                aria-hidden="true"
                                style={{ position: "absolute", inset: 0, width: 350, height: 350, pointerEvents: "none" }}
                            >
                                <defs>
                                    <linearGradient id="qr-plate" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="0" stopColor="#fff1b8" />
                                        <stop offset="0.5" stopColor="#e2c060" />
                                        <stop offset="1" stopColor="#a67c22" />
                                    </linearGradient>
                                </defs>
                                {/* recessed band so the engraving reads */}
                                <circle cx="175" cy="175" r="166" fill="none" stroke="#6b4a12" strokeOpacity="0.28" strokeWidth="12" />
                                {/* double engraved borders */}
                                {[174, 171.5, 160.5, 158].map((r) => (
                                    <circle key={r} cx="175" cy="175" r={r} fill="none" stroke="#4a3308" strokeOpacity="0.7" strokeWidth="0.8" />
                                ))}
                                {/* lattice: 8-point stars with small lozenges between */}
                                {Array.from({ length: 48 }, (_, i) => i * 7.5)
                                    .filter((a) => { const d = a % 90; return d > 14 && d < 76; })
                                    .map((a) => (
                                        <g key={a} transform={`rotate(${a} 175 175)`} fill="none" stroke="#4a3308" strokeOpacity="0.75" strokeWidth="0.8">
                                            <rect x="171" y="5" width="8" height="8" fill="#f3d98a" fillOpacity="0.35" />
                                            <rect x="171" y="5" width="8" height="8" transform="rotate(45 175 9)" />
                                            <circle cx="175" cy="9" r="1.4" fill="#fff3c4" stroke="none" />
                                            <path d="M175 9 m0 0" />
                                        </g>
                                    ))}
                                {Array.from({ length: 48 }, (_, i) => i * 7.5 + 3.75)
                                    .filter((a) => { const d = a % 90; return d > 14 && d < 76; })
                                    .map((a) => (
                                        <path key={a} d="M175 5.5 L177.5 9 L175 12.5 L172.5 9 Z" fill="#4a3308" fillOpacity="0.55" transform={`rotate(${a} 175 175)`} />
                                    ))}
                                {/* cardinal cartouches: plate behind the letter, chevrons pointing at it */}
                                {[0, 90, 180, 270].map((a) => (
                                    <g key={a} transform={`rotate(${a} 175 175)`} stroke="#4a3308" strokeWidth="0.9">
                                        <path d="M161 1.5 H189 L193 9 L189 16.5 H161 L157 9 Z" fill="url(#qr-plate)" />
                                        <path d="M142 3 L154 9 L142 15 L146 9 Z" fill="url(#qr-plate)" />
                                        <path d="M208 3 L196 9 L208 15 L204 9 Z" fill="url(#qr-plate)" />
                                    </g>
                                ))}
                            </svg>

                            {/* Inner golden ring */}
                            <div
                                style={{
                                    position: "relative",
                                    width: 316,
                                    height: 316,
                                    borderRadius: "50%",
                                    background: "linear-gradient(325deg, #f3d98a, #b8892c 45%, #6e4f12)",
                                    boxShadow: "inset 0 2px 3px rgba(0,0,0,0.5)",
                                    display: "flex",
                                    justifyContent: "center",
                                    alignItems: "center",
                                }}
                            >
                                {/* Compass face */}
                                <div
                                    className="compass-face"
                                    style={{
                                        position: "relative",
                                        width: 310,
                                        height: 310,
                                        borderRadius: "50%",
                                        background: "radial-gradient(circle at 50% 35%, #21402f, #0d1f16 65%, #07120c)",
                                        display: "flex",
                                        justifyContent: "center",
                                        alignItems: "center",
                                        boxShadow: "inset 0 0 30px rgba(0,0,0,0.85), inset 0 0 0 2px rgba(212,175,55,0.25)",
                                    }}
                                >
                                    {/* UI only: mandala, rings and degree numbers */}
                                    <svg
                                        viewBox="0 0 310 310"
                                        aria-hidden="true"
                                        style={{ position: "absolute", inset: 0, width: 310, height: 310, pointerEvents: "none" }}
                                    >
                                        <circle cx="155" cy="155" r="134" fill="none" stroke="#d4af37" strokeOpacity="0.45" strokeWidth="0.8" />
                                        <circle cx="155" cy="155" r="98" fill="none" stroke="#34d399" strokeOpacity="0.55" strokeWidth="1.2" style={{ filter: "drop-shadow(0 0 4px rgba(52,211,153,0.7))" }} />
                                        <circle cx="155" cy="155" r="52" fill="none" stroke="#d4af37" strokeOpacity="0.5" strokeWidth="0.8" />
                                        {Array.from({ length: 12 }, (_, i) => i * 30).map((a) => (
                                            <text
                                                key={a}
                                                x="155"
                                                y="37"
                                                textAnchor="middle"
                                                fontSize="10"
                                                fill="#e9cf7a"
                                                fillOpacity="0.85"
                                                transform={`rotate(${a} 155 155)`}
                                            >
                                                {a}
                                            </text>
                                        ))}
                                    </svg>

                                    {/* Degree tick marks around the edge */}
                                    {[...Array(360)].map((_, i) => {
                                        const angle = i; // Each degree
                                        const isMajor = angle % 30 === 0; // Major marks every 30 degrees
                                        const isMinor = angle % 5 === 0; // Minor marks every 5 degrees

                                        if (!isMinor) return null; // Only show every 5 degrees

                                        return (
                                            <div
                                                key={i}
                                                style={{
                                                    position: "absolute",
                                                    width: isMajor ? 2.5 : 1.5,
                                                    height: isMajor ? 18 : 10,
                                                    background: isMajor ? "#f3d98a" : "rgba(212,175,55,0.55)",
                                                    boxShadow: isMajor ? "0 0 4px rgba(243,217,138,0.6)" : "none",
                                                    transformOrigin: "center",
                                                    transform: `rotate(${angle}deg) translateY(-147px)`,
                                                }}
                                            />
                                        );
                                    })}

                                    {/* Kaaba Icon - positioned at Qibla direction, always upright 
                                        Rotation Compensation Logic:
                                        - qiblaDirection: absolute bearing to Mecca from user's location (e.g., 45° = Northeast)
                                        - deviceHeading: device's current heading (e.g., 90° = pointing East)
                                        - Compass ring rotates by: -deviceHeading
                                        - iOS: To position icon at Qibla, container must rotate by (qiblaDirection + deviceHeading)
                                        - Android: Uses original rotation logic (working perfectly)
                                    */}
                                    {/* Kaaba Icon - always visible, uses fallback 270° (West) until GPS provides exact direction */}
                                    <div
                                        style={{
                                            position: "absolute",
                                            left: "50%",
                                            top: "50%",
                                            width: "40px",
                                            height: "40px",
                                            transformOrigin: "center",
                                            transform: `translate(-50%, -50%) rotate(${qiblaDirection}deg)`,
                                            zIndex: 9,
                                            pointerEvents: "none",
                                            opacity: isApproximateQibla ? 0.75 : 1,
                                        }}
                                    >
                                        {/* UI only: golden halo behind the Kaaba */}
                                        <div
                                            aria-hidden="true"
                                            style={{
                                                position: "absolute",
                                                left: "50%",
                                                top: -95,
                                                width: 44,
                                                height: 44,
                                                transform: "translate(-50%, -50%)",
                                                borderRadius: "50%",
                                                border: "1.5px solid rgba(243,217,138,0.85)",
                                                background: "radial-gradient(circle, rgba(243,217,138,0.35), rgba(243,217,138,0.05) 70%)",
                                                boxShadow: "0 0 14px rgba(243,217,138,0.7)",
                                            }}
                                        />
                                        <img
                                            src="/kaabaIcon.png"
                                            alt="Kaaba"
                                            style={{
                                                position: "absolute",
                                                left: "50%",
                                                top: -95,
                                                width: "30px",
                                                height: "30px",
                                                display: "block",
                                                // Counter-rotate to keep icon upright (same on iOS/Android)
                                                transform: deviceHeading
                                                    ? `translate(-50%, -50%) rotate(${-qiblaDirection + deviceHeading}deg)`
                                                    : `translate(-50%, -50%) rotate(${-qiblaDirection}deg)`,
                                                transition: "transform 180ms ease-out",
                                                filter: "drop-shadow(0 0 6px rgba(243,217,138,0.8)) drop-shadow(0 2px 3px rgba(0,0,0,0.6))",
                                            }}
                                        />
                                    </div>

                                    {/* Compass needle - points to Qibla direction
                                        iOS: The needle rotates by (qiblaDirection + deviceHeading) to compensate
                                        for the compass ring rotation and point to the actual Qibla direction.
                                        Android: Uses original rotation logic (working perfectly)
                                    */}
                                    {(() => {
                                        return (
                                            <div
                                                style={{
                                                    position: "absolute",
                                                    left: "50%",
                                                    top: "50%",
                                                    width: 0,
                                                    height: 0,
                                                    transformOrigin: "center",
                                                    // Use same needle rotation as Android so it points
                                                    // correctly towards Qibla on both platforms.
                                                    transform: `translate(-50%, -50%) rotate(${qiblaDirection}deg)`,
                                                    opacity: isApproximateQibla ? 0.75 : 1,
                                                    zIndex: 10,
                                                }}
                                            >
                                                {/* UI only: ornate needle, same length as before (100px each side of centre) */}
                                                <svg
                                                    viewBox="0 0 40 200"
                                                    aria-hidden="true"
                                                    style={{
                                                        position: "absolute",
                                                        left: -20,
                                                        top: -100,
                                                        width: 40,
                                                        height: 200,
                                                        overflow: "visible",
                                                        filter: "drop-shadow(0 4px 4px rgba(0,0,0,0.55))",
                                                    }}
                                                >
                                                    <defs>
                                                        <linearGradient id="qn-green" x1="0" y1="0" x2="1" y2="0">
                                                            <stop offset="0" stopColor="#065f46" />
                                                            <stop offset="0.5" stopColor="#34d399" />
                                                            <stop offset="1" stopColor="#047857" />
                                                        </linearGradient>
                                                        <linearGradient id="qn-silver" x1="0" y1="0" x2="1" y2="0">
                                                            <stop offset="0" stopColor="#94a3b8" />
                                                            <stop offset="0.5" stopColor="#f8fafc" />
                                                            <stop offset="1" stopColor="#cbd5e1" />
                                                        </linearGradient>
                                                        <linearGradient id="qn-gold" x1="0" y1="0" x2="1" y2="1">
                                                            <stop offset="0" stopColor="#fff3c4" />
                                                            <stop offset="0.5" stopColor="#d4af37" />
                                                            <stop offset="1" stopColor="#7a5a16" />
                                                        </linearGradient>
                                                    </defs>
                                                    {/* Qibla tip (up) */}
                                                    <path d="M20 0 L28 84 L20 100 L12 84 Z" fill="url(#qn-green)" stroke="#d4af37" strokeWidth="1" style={{ filter: "drop-shadow(0 0 6px rgba(52,211,153,0.8))" }} />
                                                    <path d="M20 14 V80" stroke="#f3d98a" strokeOpacity="0.8" strokeWidth="0.8" />
                                                    {[34, 50, 66].map((y) => (
                                                        <path key={y} d={`M20 ${y} q-4 4 0 8 q4 -4 0 -8`} fill="none" stroke="#f3d98a" strokeOpacity="0.8" strokeWidth="0.7" />
                                                    ))}
                                                    {/* tail (down) */}
                                                    <path d="M20 100 L27 116 L20 200 L13 116 Z" fill="url(#qn-silver)" stroke="#d4af37" strokeWidth="1" />
                                                    {/* gold star behind the centre cap */}
                                                    <path d="M20 74 L26 94 L40 100 L26 106 L20 126 L14 106 L0 100 L14 94 Z" fill="url(#qn-gold)" stroke="#7a5a16" strokeWidth="0.6" />
                                                </svg>
                                            </div>
                                        );
                                    })()}

                                    {/* Center golden circle */}
                                    <div
                                        style={{
                                            position: "absolute",
                                            width: 30,
                                            height: 30,
                                            background: "radial-gradient(circle at 35% 30%, #fff4c2, #d4af37 45%, #7a5a16)",
                                            borderRadius: "50%",
                                            boxShadow:
                                                "0 4px 10px rgba(0,0,0,0.7), inset 0 -2px 3px rgba(0,0,0,0.35), 0 0 0 2px rgba(0,0,0,0.25)",
                                            zIndex: 11,
                                            left: "50%",
                                            top: "50%",
                                            transform: "translate(-50%, -50%)",
                                        }}
                                    />
                                </div>
                            </div>
                        </div>
                        {/* UI only: fixed glass-dome sheen over the face (does not rotate, ignores touches) */}
                        <div
                            aria-hidden="true"
                            style={{
                                position: "absolute",
                                left: "50%",
                                top: "50%",
                                width: 310,
                                height: 310,
                                transform: "translate(-50%, -50%)",
                                borderRadius: "50%",
                                background: "linear-gradient(170deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.04) 35%, transparent 55%)",
                                pointerEvents: "none",
                                zIndex: 20,
                            }}
                        />
                    </div>

                    {/* iOS Compass Accuracy Display */}
                    {isIOS && compassAccuracy !== null && (
                        <div className="mt-4 mb-2">
                            <div className="badge badge-lg"
                                style={{
                                    backgroundColor: compassAccuracy < 15 ? '#10b981' :
                                        compassAccuracy < 25 ? '#f59e0b' : '#ef4444',
                                    color: 'white',
                                    fontWeight: 'bold'
                                }}>
                                {compassAccuracy < 15 ? '✓ High' :
                                    compassAccuracy < 25 ? '⚠ Medium' : '⚠ Low'} Accuracy: {compassAccuracy.toFixed(0)}°
                            </div>
                        </div>
                    )}

                    {/* iOS Direction Indicator */}
                    {isIOS && qiblaDirection !== null && deviceHeading !== null && (
                        <div className="mt-2 mb-4">
                            {(() => {
                                const diff = Math.abs(normalize(deviceHeading - qiblaDirection));
                                const isAligned = diff < 15 || diff > 345;
                                return (
                                    <div className={`alert ${isAligned ? 'alert-success' : 'alert-info'} py-2 px-4`}>
                                        <span className="text-sm font-semibold">
                                            {isAligned ? '✓ Pointing at Qibla!' : `Turn ${diff < 180 ? 'right' : 'left'} ${Math.min(diff, 360 - diff).toFixed(0)}°`}
                                        </span>
                                    </div>
                                );
                            })()}
                        </div>
                    )}

                    {/* Calibration guide (UI only: animated SVG instead of the white-background GIF) */}
                    <div className="mt-2 w-full max-w-[260px] flex flex-col items-center rounded-2xl px-4 pt-3 pb-3 bg-gradient-to-b from-[#12261c] to-[#0a130e] border border-primary/25 shadow-[0_12px_24px_rgba(0,0,0,0.55),0_0_18px_rgba(52,211,153,0.12),inset_0_1px_0_rgba(255,255,255,0.08)]">
                        <svg viewBox="0 0 200 110" className="w-full h-auto" aria-hidden="true">
                            <defs>
                                <path id="calib-8" d="M100 55 C125 18 178 18 178 55 C178 92 125 92 100 55 C75 18 22 18 22 55 C22 92 75 92 100 55 Z" />
                            </defs>
                            {/* faint track + flowing glow */}
                            <use href="#calib-8" fill="none" stroke="#34d399" strokeOpacity="0.15" strokeWidth="6" />
                            <use href="#calib-8" fill="none" stroke="#34d399" strokeWidth="1.6" strokeDasharray="6 7" strokeLinecap="round" style={{ filter: "drop-shadow(0 0 3px rgba(52,211,153,0.9))" }}>
                                <animate attributeName="stroke-dashoffset" from="0" to="-26" dur="1s" repeatCount="indefinite" />
                            </use>
                            {/* phone travelling the figure-8 */}
                            <g>
                                <animateMotion dur="3.2s" repeatCount="indefinite" rotate="auto">
                                    <mpath href="#calib-8" />
                                </animateMotion>
                                <g transform="rotate(90)">
                                    <rect x="-9" y="-15" width="18" height="30" rx="4" fill="#0b1510" stroke="#d4af37" strokeWidth="1.6" />
                                    <rect x="-6" y="-11" width="12" height="20" rx="1.5" fill="#34d399" fillOpacity="0.25" />
                                    <path d="M0 -8 L3 -1 L0 -3 L-3 -1 Z" fill="#f3d98a" />
                                    <circle cx="0" cy="12" r="1.2" fill="#d4af37" />
                                </g>
                            </g>
                        </svg>
                        <p className="mt-1 text-sm font-bold text-[#e9cf7a] tracking-wide">Calibrate Compass</p>
                        <p className="mt-0.5 text-xs text-base-content/70 text-center">
                            Move your device in a figure-8 motion to set Direction
                        </p>
                    </div>
                </div>
            </div>
        </section>
    );
}
