import React, { Suspense } from "react";
import EditStoreClient from "../EditStoreClient";
import AdminLoader from "../../components/AdminLoader";

export const dynamic = 'force-static';

export default function Page() {
    return (
        <Suspense fallback={<AdminLoader inline />}>
            <EditStoreClient />
        </Suspense>
    );
}
