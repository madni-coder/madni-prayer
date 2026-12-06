import { FaUsers, FaBullseye, FaHeart } from "react-icons/fa";
import PageHeader from "../../components/PageHeader.client";

export default function AboutUs() {
    return (
        <main className="flex flex-col items-center justify-center min-h-screen bg-base-100 p-6">
            <PageHeader title="About Us" className="max-w-2xl w-full mb-6" />
            <div className="max-w-2xl w-full rh-card p-6">
                <div className="flex items-center mb-4">
                    <FaUsers className="text-3xl text-emerald-500 mr-3" />
                    <span className="text-lg font-semibold">Our Team</span>
                </div>
                <p className="mb-6 text-stone-700 dark:text-stone-300 light:text-base-content/75">
                    We are a passionate group dedicated to making daily Islamic
                    practices accessible and meaningful for everyone.
                </p>
                <div className="flex items-center mb-4">
                    <FaBullseye className="text-3xl text-emerald-500 mr-3" />
                    <span className="text-lg font-semibold">Our Mission</span>
                </div>
                <p className="mb-6 text-stone-700 dark:text-stone-300 light:text-base-content/75">
                    Our mission is to provide easy-to-use tools and resources to
                    help you stay connected with your faith.
                </p>
                <div className="flex items-center mb-4">
                    <FaHeart className="text-3xl text-yellow-500 mr-3" />
                    <span className="text-lg font-semibold">Our Values</span>
                </div>
                <p className="text-stone-700 dark:text-stone-300 light:text-base-content/75">
                    We value community, accessibility, and spiritual growth.
                </p>
            </div>
        </main>
    );
}
