'use client';

import { useMemo, useState } from 'react';
import { updateEmailDraftAction, sendEventDraftTestAction, sendEmailDraftAction } from '@/lib/actions';
import { buildNewsletterEmail } from '@/lib/email-templates';
import type { EmailDraft } from '@/lib/types';

const inputClass = 'w-full rounded-md border border-(--accent-muted) px-3 py-2 text-sm text-(--foreground) bg-transparent placeholder:text-(--muted) focus:outline-none focus:border-(--foreground) transition-colors disabled:opacity-60';
const buttonClass = 'rounded-md border border-(--accent-muted) px-4 py-2 text-sm text-(--muted) hover:border-(--foreground) hover:text-(--foreground) transition-colors disabled:opacity-50 whitespace-nowrap';

export default function DraftEditor({ draft, onBack, onSaved, onSent }: {
    draft: EmailDraft;
    onBack: () => void;
    onSaved: () => void | Promise<void>;
    onSent: () => void | Promise<void>;
}) {
    const readOnly = draft.status === 'sent';

    const [subject, setSubject] = useState(draft.subject);
    const [previewText, setPreviewText] = useState(draft.preview_text);
    const [body, setBody] = useState(draft.body_markdown);
    const [ctaText, setCtaText] = useState(draft.cta_text ?? '');
    const [ctaUrl, setCtaUrl] = useState(draft.cta_url ?? '');
    const [testEmail, setTestEmail] = useState('');

    const [saving, setSaving] = useState(false);
    const [sendingTest, setSendingTest] = useState(false);
    const [sending, setSending] = useState(false);
    const [message, setMessage] = useState('');
    const [isError, setIsError] = useState(false);

    const preview = useMemo(() => {
        if (readOnly) return { html: draft.body_html };
        return buildNewsletterEmail({
            subject: subject || '(no subject)',
            previewText,
            bodyMarkdown: body.trim() ? body : '_Start typing the email body below to see it here._',
            ctaText: ctaText || undefined,
            ctaUrl: ctaUrl || undefined,
        });
    }, [readOnly, draft.body_html, subject, previewText, body, ctaText, ctaUrl]);

    function buildFormData() {
        const fd = new FormData();
        fd.set('id', draft.id);
        fd.set('subject', subject);
        fd.set('previewText', previewText);
        fd.set('body', body);
        if (ctaText) fd.set('ctaText', ctaText);
        if (ctaUrl) fd.set('ctaUrl', ctaUrl);
        return fd;
    }

    async function handleSave() {
        setSaving(true);
        setMessage('');
        const res = await updateEmailDraftAction(buildFormData());
        setSaving(false);
        setIsError(!res?.success);
        setMessage(res?.message ?? 'Something went wrong.');
        if (res?.success) await onSaved();
    }

    async function handleSendTest() {
        setSendingTest(true);
        setMessage('');
        const fd = buildFormData();
        if (testEmail.trim()) fd.set('testEmail', testEmail.trim());
        const res = await sendEventDraftTestAction(fd);
        setSendingTest(false);
        setIsError(!res?.success);
        setMessage(res?.message ?? 'Something went wrong.');
    }

    async function handleSend() {
        if (!confirm(`Send "${subject}" to the entire newsletter list? This cannot be undone.`)) return;

        setSaving(true);
        const saveRes = await updateEmailDraftAction(buildFormData());
        setSaving(false);
        if (!saveRes?.success) {
            setIsError(true);
            setMessage(saveRes?.message ?? 'Failed to save the draft before sending.');
            return;
        }

        setSending(true);
        const fd = new FormData();
        fd.set('id', draft.id);
        const res = await sendEmailDraftAction(fd);
        setSending(false);
        setIsError(!res?.success);
        setMessage(res?.message ?? 'Something went wrong.');
        if (res?.success) await onSent();
    }

    return (
        <div>
            <div className="flex items-center justify-between mb-6">
                <h1 className="font-display text-4xl lg:text-5xl">{readOnly ? 'Sent email' : 'Edit draft'}</h1>
                <button onClick={onBack} className="text-sm text-(--muted) hover:text-(--foreground) transition-colors">
                    ← Back
                </button>
            </div>

            {draft.event_title && (
                <p className="text-sm text-(--muted) mb-4">Event: {draft.event_title}</p>
            )}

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

            <div className="grid lg:grid-cols-2 gap-8">
                <div className="space-y-4">
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wide text-(--muted) mb-1">Subject</label>
                        <input className={inputClass} value={subject} onChange={e => setSubject(e.target.value)} disabled={readOnly} />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wide text-(--muted) mb-1">Preview text</label>
                        <input className={inputClass} value={previewText} onChange={e => setPreviewText(e.target.value)} disabled={readOnly} />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wide text-(--muted) mb-1">
                            Body <span className="normal-case font-normal text-(--muted)">(Markdown supported: **bold**, _italic_, ## Heading, - list, [link](url))</span>
                        </label>
                        <textarea className={`${inputClass} min-h-[260px] font-mono`} value={body} onChange={e => setBody(e.target.value)} disabled={readOnly} placeholder="Separate paragraphs with a blank line." />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wide text-(--muted) mb-1">CTA text (optional)</label>
                            <input className={inputClass} value={ctaText} onChange={e => setCtaText(e.target.value)} disabled={readOnly} placeholder="View event details" />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wide text-(--muted) mb-1">CTA URL (optional)</label>
                            <input className={inputClass} value={ctaUrl} onChange={e => setCtaUrl(e.target.value)} disabled={readOnly} placeholder="https://disconnectmadison.org/..." />
                        </div>
                        <p className="col-span-2 text-xs text-(--muted) -mt-1">
                            Both fields are required to show a button. It renders as a lime button at the very end of the email, below the body text (scroll the preview down to see it).
                        </p>
                    </div>

                    {!readOnly && (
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
                                <button onClick={handleSave} disabled={saving} className={buttonClass}>
                                    {saving ? 'Saving...' : 'Save draft'}
                                </button>
                                <button
                                    onClick={handleSend}
                                    disabled={sending || saving}
                                    className="rounded-md border border-(--accent) px-4 py-2 text-sm font-medium text-(--accent) hover:bg-(--accent) hover:text-(--on-accent) transition-colors disabled:opacity-50 whitespace-nowrap"
                                >
                                    {sending ? 'Sending...' : 'Send to list'}
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-(--muted) mb-1">Preview</p>
                    <div className="rounded-lg border border-(--accent-muted)/30 overflow-hidden">
                        <iframe
                            srcDoc={preview.html}
                            title="Email preview"
                            className="w-full bg-white"
                            style={{ height: '600px' }}
                            sandbox="allow-same-origin"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}
