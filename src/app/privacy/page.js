'use client'
import PageHeader from "../../components/PageHeader.client";

export default function PrivacyPolicy() {
    const sections = [
        {
            title: "1. Introduction",
            content: "Raah-e-Hidayat respects your privacy. This policy explains what information we collect, how we collect it, how we protect it, and how Apple and Google sign in work on our website raahehidayat.vercel.app."
        },
        {
            title: "2. Sign In with Apple and Google",
            content: "You can create an account and sign in using Sign in with Apple or Sign in with Google. Authentication is handled through Firebase Authentication and the sign-in providers themselves:",
            items: [
                "Google Sign In: You authenticate on Google's own page. We receive only your name, email address, and profile picture, as permitted by you. We never see or store your Google password.",
                "Apple Sign In: You authenticate with Apple. We receive your name and email address if you choose to share them. If you select \"Hide My Email\", we receive only Apple's private relay address. We never see or store your Apple ID password.",
                "We use this information only to create and identify your account, and to show your name in the app and on reward lists.",
                "You can revoke access at any time from your Google Account settings or your Apple ID settings (Sign in with Apple)."
            ]
        },
        {
            title: "3. Information We Collect",
            content: "We collect limited information, directly from you or through your device:",
            items: [
                "Account information: your name, email address, and unique account ID received from Apple or Google sign in.",
                "Registration details: details you voluntarily provide such as name, address, area, and masjid. These are used to identify you and deliver rewards for Durood Sharif / Tasbih counts.",
                "Durood / Tasbih counts: how much Durood Sharif you recite, linked to your account.",
                "Location information: approximate location, only with your permission, for features like Qibla direction, prayer times, and nearby Masjid.",
                "Technical data: basic usage and device information, and cookies, to keep the site working and improve performance."
            ]
        },
        {
            title: "4. How We Use Information",
            content: "We use your information to:",
            items: [
                "Authenticate you and keep your account secure.",
                "Record weekly and monthly Durood Sharif counts and determine reward winners.",
                "Contact you or deliver rewards using the details you provided.",
                "Provide location-based features and improve the website."
            ]
        },
        {
            title: "5. How Your Data Is Kept Safe",
            content: "We take reasonable steps to protect your information:",
            items: [
                "Passwordless sign in: because we use Apple and Google, we never receive or store your passwords.",
                "Encryption: data is transmitted over HTTPS and stored with trusted cloud providers that encrypt data in transit and at rest.",
                "Access control: access to stored data is restricted by security rules and limited to authorised administrators.",
                "Minimal collection: we only ask for what is needed for the features described here.",
                "No system is 100% secure, but we work to prevent unauthorised access, loss, or misuse."
            ]
        },
        {
            title: "6. Sharing of Information",
            content: "We do not sell your information. We share data only with trusted service providers that help us run the service (authentication, hosting, database, and analytics, such as Google/Firebase, Apple, and Vercel), or if required by law."
        },
        {
            title: "7. Cookies",
            content: "We use cookies and similar technologies to keep you signed in and improve site performance. You may disable cookies in your browser, but some features may not work correctly."
        },
        {
            title: "8. Data Retention and Your Rights",
            content: "We keep your account and count information while your account is active, and usage data for a reasonable time to improve the website. You may request access, correction, or deletion of your account and personal data at any time by emailing us at the address below."
        },
        {
            title: "9. Children's Privacy",
            content: "We do not knowingly collect personal data from children. If you believe a child has provided us data, contact us and we will delete it."
        },
        {
            title: "10. External Links",
            content: "Our site may contain links to third-party websites. We are not responsible for their privacy practices. Apple and Google process sign in under their own privacy policies."
        },
        {
            title: "11. Changes to This Policy",
            content: "We may update this policy anytime. Changes will be posted here with a new \"Effective Date\"."
        },
        {
            title: "12. Doing Check in Terms & Conditions",
            content: "By agreeing (check) to the Terms and Conditions, the user accepts all rules and regulations governing the app and its features."
        },
        {
            title: "13. Rewards for Durood Sharif",
            content: "Rewards/Gifts will be given to a user once in a month to who has recited highest number of durood sharif."
        }
    ]

    return (
        <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
            <div className="container mx-auto px-4 py-12 max-w-4xl">
                <PageHeader title="Privacy Policy" className="mb-12" />

                <div className="space-y-6">
                    {sections.map((section, index) => (
                        <div key={index} className="rounded-lg bg-card text-card-foreground shadow-sm hover:shadow-md transition-shadow duration-300">
                            <div className="p-6">
                                <h2 className="text-xl md:text-2xl font-semibold text-primary mb-4">
                                    {section.title}
                                </h2>
                                <div className="space-y-3">
                                    {section.content && (
                                        <p className="text-muted-foreground leading-relaxed">
                                            {section.content}
                                        </p>
                                    )}
                                    {section.items && (
                                        <ul className="space-y-2 ml-4">
                                            {section.items.map((item, itemIndex) => (
                                                <li key={itemIndex} className="text-muted-foreground leading-relaxed flex items-start">
                                                    <span className="text-primary mr-2 mt-1">•</span>
                                                    <span>{item}</span>
                                                </li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                <div className="my-8" />

                <div className="rounded-lg bg-muted/30 text-card-foreground shadow-sm">
                    <div className="p-6">
                        <p className="text-center text-muted-foreground">
                            If you have any questions about this Privacy Policy, please contact us through our email - raahehidayatindia@gmail.com.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    )
}