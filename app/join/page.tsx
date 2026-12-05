import type { Metadata } from "next";
import Link from "next/link";
import NewsletterSignup from "../components/NewsletterSignup";

export const metadata: Metadata = {
    title: "Join Our Mailing List",
    description: "Get occasional updates from Disconnect Madison about local events, major announcements, and volunteer opportunities. Your email is never shared.",
    alternates: { canonical: "/join" },
};

export default function Page() {
    return (
        <div className="flex flex-col lg:flex-row gap-12 w-full max-w-6xl mx-auto font-body">
            <div className="flex-1 max-w-2xl">
                <h1 className="font-display text-5xl lg:text-7xl mb-2">Join Our Mailing List</h1>
                <p className="text-(--muted) mb-10">Stay connected to what&apos;s happening offline in Madison</p>

                <p className="mb-6">
                    We send occasional emails about local events that align with our mission, major announcements, and ways to get involved. No daily digests, no advertising, and no spam.
                </p>

                <NewsletterSignup source="join-page" />

                <p className="text-sm text-(--muted) mt-4">
                    Your email will never be shared or sold, and we won&apos;t contact you for any other reason. Every email has a one-click unsubscribe link.
                </p>
            </div>

            <aside className="lg:w-80 lg:mt-24 space-y-8 text-sm" aria-label="Other ways to get involved">
                <div>
                    <h2 className="font-bold text-lg mb-3 text-(--muted)">Come to an event</h2>
                    <p className="text-(--muted)">Meet people in person who are making similar lifestyle changes or have shared values.</p>
                    <p><Link href="/events">See upcoming events →</Link></p>
                </div>

                <div>
                    <h2 className="font-bold text-lg mb-3 text-(--muted)">Support the project</h2>
                    <p className="text-(--muted)">Disconnect Madison is a volunteer-run 501(c)(3). Donations pay for maintaining the website, events, supplies and merch, and getting the word out.</p>
                    <p><Link href="/donate">Make a donation →</Link></p>
                </div>

                <div>
                    <h2 className="font-bold text-lg mb-3 text-(--muted)">Start on your own</h2>
                    <p className="text-(--muted)">Practical strategies for cutting back and making it stick.</p>
                    <p><Link href="/help-yourself">Read: How to Reduce →</Link></p>
                </div>
            </aside>
        </div>
    );
}
