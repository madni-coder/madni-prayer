import AdminLoader from "./components/AdminLoader";

// Shown while an admin route (e.g. the server-rendered dashboard) is loading.
export default function AdminLoading() {
    return <AdminLoader message="Loading..." />;
}
