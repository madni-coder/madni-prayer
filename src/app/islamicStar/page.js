"use client";

import PageHeader from "../../components/PageHeader.client";

export default function IslamicStarPage() {
    const examImages = [
        'e1.jpeg',
        'e2.jpeg',
        'e3.png',
        'e4.jpeg',
        'e5.jpeg',
        'e6.jpeg',
        'e7.jpeg',
    ]

    return (
        <main className="flex min-h-screen flex-col items-start justify-start bg-[#09152a] text-stone-200 p-4 sm:p-6 pb-24 sm:pb-28 light:bg-base-200 light:text-base-content/85" style={{ paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 2rem)" }}>
            <PageHeader title="Islamic Star" className="self-stretch mb-8" />

            <div className="glass-card p-6 max-w-3xl mx-4 rounded-xl rh-card">
                <p className="text-sm text-stone-300 mb-4 light:text-base-content/75">
                    Below is an important announcement and study material for the upcoming exam.
                </p>

                <p className="mb-4 text-lg">
                    <strong className="text-yellow-400 text-xl">Exam on 4 March 2026 at your nearby masjid — pass the exam to win exciting prizes!</strong>
                </p>

                <p className="mb-6 text-sm text-stone-300 light:text-base-content/75">
                    First Exam (PDF):
                    <br />
                    <a
                        href="https://archive.org/details/Misbahi_Library_Book_No__481__/page/n7/mode/2up"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-300 underline"
                    >
                        Anwaar-e-shariat
                    </a>
                    <br />
                    <br />
                    Final Exam (PDF) :
                    <a

                        href="https://archive.org/details/makhzan-e-malumat/page/19/mode/2up"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-emerald-300 underline mt-2 block"
                    >
                        Makhzan-e-Malumat
                    </a>
                </p>

                <p className="text-sm text-stone-300 light:text-base-content/75">
                    The exam's questions will come from this PDF. Come prepared.
                </p>

            </div>

            <div className="w-full p-6 bg-[#243447] border-t border-b border-[#4a4126] mt-6 light:bg-base-100 light:border-secondary/30">
                <header className="text-center mb-4">
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-white light:text-base-content">राहे हिदायत इंडिया</h2>
                    <p className="text-sm text-stone-300 mt-1 light:text-base-content/75">अहम ऐलान — दीन इम्तिहान</p>
                </header>

                <div className="max-w-none">
                    <div className="space-y-4">
                        {examImages.map((img, idx) => (
                            <img
                                key={img}
                                src={`/exam/${img}`}
                                alt={`Exam page ${idx + 1}`}
                                className="w-full h-auto rounded-md shadow-md border-4 border-red-500"
                            />
                        ))}
                    </div>
                </div>
            </div>

        </main>
    );
}
