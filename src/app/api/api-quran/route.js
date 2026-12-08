import { NextResponse } from "next/server";
import prisma from "../../../../lib/prisma";
import surahs from "../../quran/surahs.json";

export const runtime = "nodejs";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    throw new Error("Missing Supabase environment variables");
}

// Para/Surah PDFs live on R2 (Supabase egress quota exceeded). Falls back to Supabase if unknown.
const R2 = process.env.R2_MEDIA_PUBLIC_URL || "https://pub-3940331e1dd54735b93d1b27c34afd3b.r2.dev";
// Para N = HD scan Quran/ChapterNN.pdf (old compressed quran-pdfs/para-N.pdf kept on R2, unused).
const paraUrl = (id) => `${R2}/Quran/Chapter${String(id).padStart(2, "0")}.pdf`;

export async function GET(request) {
    try {
        const { searchParams } = new URL(request.url);
        const surahName = searchParams.get("surah");

        // If surah parameter is provided, handle surah PDF request
        if (surahName) {
            // Use hardcoded Supabase storage URL
            const num = surahs.find((x) => x.name === surahName)?.number;
            const fileUrl = num
                ? `${R2}/quran-pdfs/surah-${num}.pdf`
                : `${supabaseUrl}/storage/v1/object/public/Quran/${surahName}.pdf`;

            return NextResponse.json({
                success: true,
                fileUrl: fileUrl,
                fileName: `${surahName}.pdf`,
                test: true
            });
        }

        // Default behavior: return para files from database
        const data = await prisma.fileTable.findMany();
        console.log('[api-quran] Found para files from database:', data.length);
        
        if (data.length > 0) {
            console.log('[api-quran] Sample fileUrl from DB:', data[0]?.fileUrl);
        }
        
        const files = data.map((file) => {
            let fullUrl = file.fileUrl;
            
            // If fileUrl doesn't start with http, construct full URL
            if (!fullUrl.startsWith('http')) {
                // Remove leading slash if present
                const cleanPath = fullUrl.startsWith('/') ? fullUrl.slice(1) : fullUrl;
                // Check if it already contains storage/v1/object/public
                if (cleanPath.includes('storage/v1/object/public')) {
                    fullUrl = `${supabaseUrl}/${cleanPath}`;
                } else {
                    // Assume it's just the bucket path
                    fullUrl = `${supabaseUrl}/storage/v1/object/public/${cleanPath}`;
                }
            }
            
            return {
                ...file,
                fileUrl: file.id >= 1 && file.id <= 30 ? paraUrl(file.id) : fullUrl,
            };
        });
        
        // Paras 1–30 always live on R2, so don't depend on FileTable rows existing.
        for (let id = 1; id <= 30; id++) {
            if (!files.some((f) => f.id === id)) files.push({ id, fileUrl: paraUrl(id) });
        }
        files.sort((a, b) => a.id - b.id);

        console.log('[api-quran] Returning para files:', files.length);
        if (files.length > 0) {
            console.log('[api-quran] Sample constructed URL:', files[0]?.fileUrl);
        }
        
        return NextResponse.json({ files }, { status: 200 });
    } catch (err) {
        return NextResponse.json({ error: err.message }, {
            status: 500,
        });
    }
}
