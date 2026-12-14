import React, { Suspense } from "react";
import ViewMasjidClient from "./ViewMasjidClient";
import AdminLoader from "../../components/AdminLoader";

export default function ViewMasjidPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen flex items-center justify-center">
                <AdminLoader inline message="Loading..." />
            </div>
        }>
            <ViewMasjidClient />
        </Suspense>
    );
}
