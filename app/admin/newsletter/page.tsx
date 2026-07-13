import Link from 'next/link';
import { getNewsletterSubscribersAction } from '@/lib/actions';
import LogoutButton from '@/app/components/LogoutButton';
import NewsletterComposer from './NewsletterComposer';

export default async function NewsletterPage() {
    const subscribers = await getNewsletterSubscribersAction();

    return (
        <div className="w-full max-w-5xl mx-auto px-4 sm:px-8 py-10 font-body">
            <div className="flex items-center justify-between mb-8 pb-4 border-b border-(--accent-muted)/20">
                <div className="flex items-center gap-4">
                    <Link
                        href="/events/email"
                        className="text-sm text-(--muted) hover:text-(--foreground) transition-colors"
                    >
                        ← Event emails
                    </Link>
                </div>
                <LogoutButton />
            </div>
            <h1 className="font-display text-4xl lg:text-5xl mb-6">Newsletter</h1>
            <NewsletterComposer initialSubscribers={subscribers} />
        </div>
    );
}
