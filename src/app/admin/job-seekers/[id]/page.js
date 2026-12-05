import JobSeekerDetailClient from "./JobSeekerDetailClient";


export const dynamicParams = true;
// Admin is web-only; real ids render on demand (dynamicParams). Prebuilding every DB row made Vercel builds crawl.
export async function generateStaticParams() {
    return [{ id: "__placeholder" }];
}

export default async function Page({ params }) {
    const { id } = await params;
    return <JobSeekerDetailClient id={id} />;
}

