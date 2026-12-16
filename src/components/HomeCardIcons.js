// Home section-card icons (64×64, drawn in currentColor = the card's --accent).
const svg = (children) => (
    <svg className="hc-icon" viewBox="0 0 64 64" width="64" height="64" overflow="visible" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {children}
    </svg>
);

// 10 beads on a ring, gap at the bottom where the string leaves
const beads = Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i + Math.PI / 10 - Math.PI / 2;
    return <circle key={i} cx={32 + 15 * Math.cos(a)} cy={22 + 15 * Math.sin(a)} r="3.8" />;
});

const ICONS = {
    jamaat: svg(<g fill="currentColor" stroke="none">
        <g opacity=".6">
            <circle cx="15" cy="22" r="5" />
            <path d="M9 45V34a6 6 0 0 1 12 0v11z" />
            <circle cx="49" cy="22" r="5" />
            <path d="M43 45V34a6 6 0 0 1 12 0v11z" />
        </g>
        <circle cx="32" cy="15" r="7" />
        <path d="M23 47V33a9 9 0 0 1 18 0v14z" />
        <rect x="12" y="51" width="40" height="3.5" rx="1.75" />
    </g>),
    clock: svg(<>
        <circle cx="32" cy="32" r="24" />
        <path d="M32 18v14l9 7" />
    </>),
    qibla: svg(<>
        <circle cx="32" cy="32" r="24" />
        <path d="M42.2 21.8 37.1 37.1 21.8 42.2 26.9 26.9Z" fill="currentColor" />
    </>),
    quran: svg(<>
        {/* open Quran on a rehal (X stand), crescent above */}
        <path d="M35 3a6 6 0 1 0 0 10a5 5 0 1 1 0-10Z" fill="currentColor" stroke="none" />
        <path d="M32 22C26 18 16 17 8 19v21c8-2 18-1 24 4Z" fill="currentColor" stroke="none" />
        <path d="M32 22c6-4 16-5 24-3v21c-8-2-18-1-24 4Z" fill="currentColor" stroke="none" />
        <path d="M32 22v22" stroke="#0b0f0d" strokeWidth="1.5" />
        <path d="M13 26c5-1 10-.5 14 1.5M13 31c5-1 10-.5 14 1.5M37 27.5c4-2 9-2.5 14-1.5M37 32.5c4-2 9-2.5 14-1.5" stroke="#0b0f0d" strokeWidth="1.3" opacity=".55" />
        <path d="M16 46 48 61M48 46 16 61" strokeWidth="4" />
    </>),
    games: svg(<>
        {/* game controller with a little crescent-star sparkle */}
        <path d="M20 22h24a12 12 0 0 1 11.6 9l3.2 13a6 6 0 0 1-10 5.8L44 44H20l-4.8 5.8a6 6 0 0 1-10-5.8l3.2-13A12 12 0 0 1 20 22Z" fill="currentColor" stroke="none" />
        <path d="M20 29v9M15.5 33.5h9" stroke="#0b0f0d" strokeWidth="3" strokeLinecap="butt" />
        <circle cx="42" cy="30.5" r="2.6" fill="#0b0f0d" stroke="none" />
        <circle cx="47.5" cy="36" r="2.6" fill="#0b0f0d" stroke="none" />
        <path d="M32 6l1.3 3.7L37 11l-3.7 1.3L32 16l-1.3-3.7L27 11l3.7-1.3Z" fill="#f3d98a" stroke="none" />
    </>),
    tasbih: svg(<>
        <rect x="6" y="5" width="52" height="54" rx="18" />
        <rect x="15" y="13" width="34" height="13" rx="3" />
        <path d="M28 17v5M36 17v5" strokeWidth="2.5" />
        <circle cx="32" cy="42" r="10" fill="currentColor" stroke="none" />
    </>),
    zikr: svg(<g fill="currentColor" stroke="none">
        {beads}
        <circle cx="32" cy="42" r="3.6" />
        <path d="M32 46 38 58H26Z" />
    </g>),
};

export default function HomeCardIcon({ name }) {
    return ICONS[name] || null;
}
