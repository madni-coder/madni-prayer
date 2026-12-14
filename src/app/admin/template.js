// Re-mounts on every admin navigation, so each page plays the open animation (admin.css).
export default function AdminTemplate({ children }) {
    return <div className="admin-page-enter">{children}</div>;
}
