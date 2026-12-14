import RhLoader from "../../../components/RhLoader.client";

// Branded page/section loader for the admin panel (logo + gold sweep).
// `inline` = compact version for use inside tables/sections.
export default function AdminLoader({ message = "Loading...", inline = false }) {
    return (
        <div className={inline ? "admin-loader admin-loader-inline" : "admin-loader"}>
            <RhLoader overlay={false} message={message} />
        </div>
    );
}
