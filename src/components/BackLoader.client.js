"use client";

import RhLoader from "./RhLoader.client";

export default function BackLoader({ message = "Loading..." }) {
    return <RhLoader message={message} />;
}
