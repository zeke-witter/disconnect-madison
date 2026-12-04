'use client';

import { useEffect, useMemo, useState } from 'react';
import {
    addNewsletterSubscriberAction,
    getNewsletterSubscribersAction,
    reconcileNewsletterAudienceAction,
    sendNewsletterBroadcastAction,
    sendNewsletterTestAction,
} from '@/lib/actions';
import { buildNewsletterEmail } from '@/lib/email-templates';
import type { NewsletterSubscriber } from '@/lib/types';

function formatDate(dateStr: string) {
    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

const DRAFT_KEY = 'disconnect-madison-newsletter-draft';

type Draft = { subject: string; previewText: string; body: string; ctaText: string; ctaUrl: string };

export default function NewsletterComposer({ initialSubscribers }: { initialSubscribers: NewsletterSubscriber[] }) {
    const [subject, setSubject] = useState('');
    const [previewText, setPreviewText] = useState('');
    const [body, setBody] = useState('');
    const [ctaText, setCtaText] = useState('');
    const [ctaUrl, setCtaUrl] = useState('');
    const [testEmail, setTestEmail] = useState('');
    const [draftHydrated, setDraftHydrated] = useState(false);

    const [sendingTest, setSendingTest] = useState(false);
    const [syncing, setSyncing] = useState(false);
    const [broadcasting, setBroadcasting] = useState(false);
    const [message, setMessage] = useState('');
    const [isError, setIsError] = useState(false);

    const [subscribers, setSubscribers] = useState(initialSubscribers);
    const [subEmail, setSubEmail] = useState('');
    const [subSource, setSubSource] = useState('');
    const [addingSub, setAddingSub] = useState(false);

    // Restore a saved draft once on mount, before autosave starts writing.
    useEffect(() => {
        try {
            const saved = localStorage.getItem(DRAFT_KEY);
            if (saved) {
                const draft = JSON.parse(saved) as Partial<Draft>;
                if (draft.subject) setSubject(draft.subject);
                if (draft.previewText) setPreviewText(draft.previewText);
                if (draft.body) setBody(draft.body);
                if (draft.ctaText) setCtaText(draft.ctaText);
                if (draft.ctaUrl) setCtaUrl(draft.ctaUrl);
            }
        } catch {
            // Corrupt or inaccessible localStorage — just start blank.
        } finally {
            setDraftHydrated(true);
        }
    }, []);

    // Autosave after hydration so this never overwrites a saved draft with the initial blank state.
    useEffect(() => {
        if (!draftHydrated) return;
        const draft: Draft = { subject, previewText, body, ctaText, ctaUrl };
        localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    }, [draftHydrated, subject, previewText, body, ctaText, ctaUrl]);

    const preview = useMemo(() => {
        return buildNewsletterEmail({
            subject: subject || '(no subject)',
            previewText,
            bodyMarkdown: body.trim() ? body : '_Start typing the email body below to see it here._',
            ctaText: ctaText || undefined,
            ctaUrl: ctaUrl || undefined,
        });
    }, [subject, previewText, body, ctaText, ctaUrl]);

    function buildFormData() {
        const fd = new FormData();
        fd.set('subject', subject);
        fd.set('previewText', previewText);
        fd.set('body', body);
        if (ctaText) fd.set('ctaText', ctaText);
        if (ctaUrl) fd.set('ctaUrl', ctaUrl);
        return fd;
    }

    async function handleSendTest() {
        setSendingTest(true);
        setMessage('');
        try {
            const fd = buildFormData();
            if (testEmail.trim()) fd.set('testEmail', testEmail.trim());
            const res = await sendNewsletterTestAction(fd);
            setIsError(!res?.success);
            setMessage(res?.message ?? 'Something went wrong.');
        } catch (err) {
            setIsError(true);
            setMessage(err instanceof Error ? err.message : 'Unexpected error sending the test email.');
        } finally {
            setSendingTest(false);
        }
    }

    async function handleSync() {
        setSyncing(true);
        setMessage('');
        try {
            const res = await reconcileNewsletterAudienceAction();
            setIsError(!res?.success);
            setMessage(res?.message ?? 'Something went wrong.');
        } catch (err) {
            setIsError(true);
            setMessage(err instanceof Error ? err.message : 'Unexpected error syncing the audience.');
        } finally {
            setSyncing(false);
        }
    }

    async function handleBroadcast() {
        if (!confirm('Send this email to the entire newsletter list? This cannot be undone.')) return;
        setBroadcasting(true);
        setMessage('');
        try {
            const res = await sendNewsletterBroadcastAction(buildFormData());
            setIsError(!res?.success);
            setMessage(res?.message ?? 'Something went wrong.');
            if (res?.success) localStorage.removeItem(DRAFT_KEY);
        } catch (err) {
            setIsError(true);
            setMessage(err instanceof Error ? err.message : 'Unexpected error sending the broadcast.');
        } finally {
            setBroadcasting(false);
        }
    }

    async function handleAddSubscriber() {
        if (!subEmail.trim() || !subSource.trim()) return;
        setAddingSub(true);
        const fd = new FormData();
        fd.set('email', subEmail.trim());
        fd.set('source', subSource.trim());
        const res = await addNewsletterSubscriberAction(fd);
        setAddingSub(false);
        setIsError(!res?.success);
        setMessage(res?.message ?? 'Something went wrong.');
        if (res?.success) {
            setSubEmail('');
            setSubSource('');
            setSubscribers(await getNewsletterSubscribersAction());
        }
    }

    const inputClass = 'w-full rounded-md border border-(--accent-muted) px-3 py-2 text-sm text-(--foreground) bg-transparent placeholder:text-(--muted) focus:outline-none focus:border-(--foreground) transition-colors';
    const buttonClass = 'rounded-md border border-(--accent-muted) px-4 py-2 text-sm text-(--muted) hover:border-(--foreground) hover:text-(--foreground) transition-colors disabled:opacity-50 whitespace-nowrap';

    return (
        <div>
            {message && (
                <div
                    role="status"
                    className={`mb-4 rounded-md border px-4 py-3 text-sm ${
                        isError
                            ? 'border-(--accent)/40 bg-(--accent)/10 text-(--accent)'
                            : 'border-(--accent-muted)/40 bg-(--accent-muted)/10 text-(--foreground)'
                    }`}
                >
                    {message}
                </div>
            )}

            <p className="text-xs text-(--muted) mb-4">
                Draft auto-saves to this browser as you type, and clears once you send to the list.
            </p>

            <div className="grid lg:grid-cols-2 gap-8">
                <div className="space-y-4">
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wide text-(--muted) mb-1">Subject</label>
                        <input className={inputClass} value={subject} onChange={e => setSubject(e.target.value)} placeholder="What's on your mind" />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wide text-(--muted) mb-1">Preview text</label>
                        <input className={inputClass} value={previewText} onChange={e => setPreviewText(e.target.value)} placeholder="Shows next to the subject line in the inbox" />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wide text-(--muted) mb-1">
                            Body <span className="normal-case font-normal text-(--muted)">(Markdown supported: **bold**, _italic_, ## Heading, - list, [link](url))</span>
                        </label>
                        <textarea className={`${inputClass} min-h-[260px] font-mono`} value={body} onChange={e => setBody(e.target.value)} placeholder="Separate paragraphs with a blank line." />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wide text-(--muted) mb-1">CTA text (optional)</label>
                            <input className={inputClass} value={ctaText} onChange={e => setCtaText(e.target.value)} placeholder="Read more" />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wide text-(--muted) mb-1">CTA URL (optional)</label>
                            <input className={inputClass} value={ctaUrl} onChange={e => setCtaUrl(e.target.value)} placeholder="https://disconnectmadison.org/..." />
                        </div>
                        <p className="col-span-2 text-xs text-(--muted) -mt-1">
                            Both fields are required to show a button. It renders as a lime button at the very end of the email, below the body text (scroll the preview down to see it).
                        </p>
                    </div>

                    <div className="pt-4 border-t border-(--accent-muted)/20 space-y-3">
                        <div className="flex items-center gap-2">
                            <input
                                type="email"
                                className={inputClass}
                                value={testEmail}
                                onChange={e => setTestEmail(e.target.value)}
                                placeholder="test@example.com"
                            />
                            <button onClick={handleSendTest} disabled={sendingTest} className={buttonClass}>
                                {sendingTest ? 'Sending...' : 'Send test'}
                            </button>
                        </div>
                        <p className="text-xs text-(--muted)">
                            Test emails omit the unsubscribe link (Resend only fills that in on a real broadcast), so they&apos;ll look slightly different from the preview and the real send.
                        </p>
                        <div className="flex items-center gap-3">
                            <button onClick={handleSync} disabled={syncing} className={buttonClass}>
                                {syncing ? 'Syncing...' : 'Sync audience'}
                            </button>
                            <button
                                onClick={handleBroadcast}
                                disabled={broadcasting}
                                className="rounded-md border border-(--accent) px-4 py-2 text-sm font-medium text-(--accent) hover:bg-(--accent) hover:text-(--on-accent) transition-colors disabled:opacity-50 whitespace-nowrap"
                            >
                                {broadcasting ? 'Sending...' : 'Send to list'}
                            </button>
                        </div>
                    </div>
                </div>

                <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-(--muted) mb-1">Preview</p>
                    <div className="rounded-lg border border-(--accent-muted)/30 overflow-hidden">
                        <iframe
                            srcDoc={preview.html}
                            title="Newsletter preview"
                            className="w-full bg-white"
                            style={{ height: '600px' }}
                            sandbox="allow-same-origin"
                        />
                    </div>
                </div>
            </div>

            <div className="mt-12 pt-8 border-t border-(--accent-muted)/20">
                <h2 className="font-display text-2xl mb-4">Manual subscribers</h2>
                <p className="text-sm text-(--muted) mb-4">
                    Add addresses collected offline (e.g. a paper sign-up sheet at an event). Everyone in this list, including sign-ups from the website, is what &ldquo;Sync audience&rdquo; matches the Resend audience to.
                </p>
                <div className="flex flex-wrap items-center gap-2 mb-6">
                    <input
                        type="email"
                        className={`${inputClass} max-w-xs`}
                        value={subEmail}
                        onChange={e => setSubEmail(e.target.value)}
                        placeholder="email@example.com"
                    />
                    <input
                        className={`${inputClass} max-w-xs`}
                        value={subSource}
                        onChange={e => setSubSource(e.target.value)}
                        placeholder="Source, e.g. Farmers Market sign-up 2026-06"
                    />
                    <button onClick={handleAddSubscriber} disabled={addingSub} className={buttonClass}>
                        {addingSub ? 'Adding...' : 'Add'}
                    </button>
                </div>

                {subscribers.length === 0 ? (
                    <p className="text-(--muted) text-sm">No manual subscribers yet.</p>
                ) : (
                    <div className="divide-y divide-(--accent-muted)/20">
                        {subscribers.map(s => (
                            <div key={s.id} className="py-3 flex items-center justify-between gap-4">
                                <div>
                                    <p className="text-sm">{s.email}</p>
                                    <p className="text-xs text-(--muted)">{s.source}</p>
                                </div>
                                <p className="text-xs text-(--muted) shrink-0">{formatDate(s.created_at)}</p>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
