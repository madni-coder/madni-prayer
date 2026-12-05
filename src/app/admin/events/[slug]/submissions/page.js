import SubmissionsClient from "./SubmissionsClient";

export const dynamicParams = true;
// Admin is web-only; real ids render on demand (dynamicParams). Prebuilding every DB row made Vercel builds crawl.
export async function generateStaticParams() {
    return [{ slug: "__placeholder" }];
}

export default async function Page({ params }) {
    const p = await params;
    return <SubmissionsClient slug={p?.slug} />;
}
