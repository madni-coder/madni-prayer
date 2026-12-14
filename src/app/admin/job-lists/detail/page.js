import { Suspense } from 'react';
import JobDetailClient from './JobDetailClient';
import AdminLoader from "../../components/AdminLoader";

// Static export compatible - uses query params instead of dynamic routing
export default function JobAdminDetailPage() {
    return (
        <Suspense fallback={<AdminLoader inline />}>
            <JobDetailClient />
        </Suspense>
    );
}
