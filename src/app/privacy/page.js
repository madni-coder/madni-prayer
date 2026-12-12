'use client'
import PageHeader from "../../components/PageHeader.client";

const EMAIL = "raahehidayatindia@gmail.com";

const sections = [
    {
        title: "1. Who we are",
        content: [
            "Raahe Hidayat (\"we\", \"us\") is a free Islamic community app for Bilaspur, Chhattisgarh, India. It is available on the web at raahehidayat.vercel.app and as an app on Android and iOS. It shows masjid jama'at times, prayer times, Qibla direction, the Quran Sharif, tasbih, zikr and durood counters with weekly rewards, community notices, events, a local store directory and a job portal.",
            `This policy explains what personal data we collect, why, who we share it with, how long we keep it and how you can delete it. Questions: ${EMAIL}.`,
        ],
    },
    {
        title: "2. Using Raahe Hidayat without an account",
        content: [
            "Most of Raahe Hidayat works without signing in: jama'at times, prayer times, Qibla, Quran, notices, events, local stores and job listings. An account is only needed to save your tasbih, durood and zikr counts, take part in weekly rewards, and keep a profile.",
        ],
    },
    {
        title: "3. Information we collect",
        items: [
            "Account details: your name, and the email address and/or mobile number you sign in with. If you set a password it is stored only as a one-way hash, never in plain text.",
            "Google Sign-In: with your permission Google shares your name, email address and profile picture, and a unique Google account ID. We do not receive your Google password and we do not request access to your Gmail, contacts, Drive or any other Google data.",
            "Sign in with Apple: your name and email address if you choose to share them (or Apple's private relay address if you use \"Hide My Email\"), and a unique Apple account ID. We do not receive your Apple ID password.",
            "Phone or email OTP: your mobile number or email address, used to send you a one-time login code.",
            "Profile details you enter: such as your area, address and masjid, used to identify you for weekly rewards.",
            "Counts: your tasbih, durood and zikr counts and weekly history, linked to your account.",
            "Forms you submit: event registrations, job seeker profiles, job posts and store listings contain only what you type into them.",
            "Location: only if you allow it, to calculate prayer times and the Qibla direction. This is calculated on your device; we do not store your location. If you search for a city, the search text may be sent to OpenStreetMap (Nominatim).",
            "Notifications: if you allow notifications, your device is subscribed to notice, event, reward and masjid topics through Firebase Cloud Messaging. We do not keep a list of device tokens.",
            "On your device: your selected masjid, theme and recently loaded content are stored on your device (local storage) so the app works offline. They are not sent to us.",
        ],
    },
    {
        title: "4. How we use your information",
        items: [
            "To create your account, sign you in and keep it secure (including limiting repeated wrong OTP or password attempts).",
            "To save your counts, show reward lists and contact winners to deliver rewards.",
            "To show prayer times and Qibla for your location.",
            "To send notifications you subscribed to (new notices, events, rewards, jama'at time changes).",
            "To process event registrations, job portal entries and store listings you submit.",
            "We do not use your data for advertising, we do not sell it, and we do not use it to train AI models.",
        ],
    },
    {
        title: "5. Google user data",
        content: [
            "Raahe Hidayat's use and transfer of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements. We only use the basic profile information (name, email address, profile picture) to create and identify your account. It is not shared with anyone except the service providers listed below that run the app, and it is never used for advertising.",
        ],
    },
    {
        title: "6. Who we share data with",
        content: ["We do not sell or rent your personal data. We share it only with service providers that run Raahe Hidayat for us, or when required by law:"],
        items: [
            "Supabase: database, sign-in and file storage.",
            "Vercel: website and API hosting.",
            "Google Firebase: push notifications. Google and Apple: sign-in.",
            "apitxt: sends SMS login codes. Resend: sends email login codes.",
            "Cloudflare: delivers app updates (no personal data).",
            "Names of weekly reward winners may be shown inside the app.",
        ],
    },
    {
        title: "7. Security",
        content: [
            "All data is sent over HTTPS and stored with providers that encrypt it at rest. Passwords are stored only as hashes, login codes expire after 5 minutes, and access to stored data is limited to authorised administrators. No system is 100% secure, but we work to prevent unauthorised access, loss or misuse.",
        ],
    },
    {
        title: "8. Keeping and deleting your data",
        content: [
            "We keep your account data while your account exists. You can delete your account at any time from My Profile → \"Delete my account\" in the app or on the website; this deletes your account and profile. You can also email us to request a copy, correction or deletion of your data, and we will respond within 30 days.",
            "You can remove Raahe Hidayat's access from your Google Account (Security → Third-party apps & services) or your Apple ID (Sign in with Apple) at any time.",
        ],
    },
    {
        title: "9. Children",
        content: [
            "Raahe Hidayat is meant for a general audience and is not directed at children under 13. We do not knowingly collect personal data from children under 13; if you believe a child has given us data, contact us and we will delete it.",
        ],
    },
    {
        title: "10. Rewards",
        content: [
            "Weekly or monthly rewards are given to the users with the highest durood sharif counts, as announced in the app. By taking part you agree to your name being shown on the reward list.",
        ],
    },
    {
        title: "11. Changes to this policy",
        content: ["If we change this policy we will post the new version on this page with a new effective date."],
    },
];

export default function PrivacyPolicy() {
    return (
        <div className="min-h-screen">
            <div className="container mx-auto px-4 py-12 max-w-3xl">
                <PageHeader title="Privacy Policy" className="mb-4" />
                <p className="text-sm opacity-70 mb-10">Effective date: 10 December 2026</p>

                <div className="space-y-8">
                    {sections.map((section) => (
                        <section key={section.title} className="space-y-3">
                            <h2 className="text-xl font-semibold text-primary">{section.title}</h2>
                            {section.content?.map((p, i) => (
                                <p key={i} className="leading-relaxed opacity-90">{p}</p>
                            ))}
                            {section.items && (
                                <ul className="list-disc ml-5 space-y-2 leading-relaxed opacity-90">
                                    {section.items.map((item, i) => <li key={i}>{item}</li>)}
                                </ul>
                            )}
                        </section>
                    ))}
                </div>

                <p className="mt-12 text-center opacity-80">
                    Contact: <a href={`mailto:${EMAIL}`} className="link">{EMAIL}</a>
                </p>
            </div>
        </div>
    );
}
