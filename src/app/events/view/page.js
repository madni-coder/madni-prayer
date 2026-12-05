import React, { Suspense } from "react";
import EventPageClient from "./EventPageClient";

export const dynamic = 'force-static';

export default function Page() {
    return (
        <Suspense fallback={<div className="min-h-screen bg-base-100" />}>
            <EventPageClient />
        </Suspense>
    );
}
