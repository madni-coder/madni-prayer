import { Suspense } from "react";
import NaatViewClient from "./NaatViewClient";

export const dynamic = "force-static";

export default function Page() {
    return (
        <Suspense fallback={<main className="min-h-screen" />}>
            <NaatViewClient />
        </Suspense>
    );
}
