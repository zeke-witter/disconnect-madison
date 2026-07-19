'use client'

import { useState, useActionState } from 'react';
import Link from 'next/link';
import { submitPledgeAction, resendVerificationAction } from '@/lib/actions';
import { Field, Input, Label, Radio, RadioGroup, Button, Checkbox } from '@headlessui/react'

const initialState = {
    message: '',
    success: false
};
const pledgeActions = [
    { label: 'Reduce screen time', subtitle: 'Set limits on daily social media use', id: 'reduce_screen_time' },
    { label: 'Step away', subtitle: 'Deactivate one or more accounts', id: 'take_a_break' },
    { label: 'Quit for good', subtitle: 'Permanently delete one or more accounts', id: 'quit_for_good' },
];

export default function Page() {
    const [state, formAction, isPending] = useActionState(submitPledgeAction, initialState);
    const [resendState, resendAction, isResendPending] = useActionState(resendVerificationAction, { message: '', success: false });
    const [selectedPledgeAction, setSelectedPledgeAction] = useState(pledgeActions[0]);
    const [newsletterOptIn, setNewsletterOptIn] = useState(false);
    const [email, setEmail] = useState('');

    if (state.success) {
        return (
            <div className="flex flex-col items-center justify-center min-h-[50vh] max-w-lg mx-auto text-center font-body">
                <h1 className="font-display text-5xl lg:text-7xl mb-4">Check your inbox</h1>
                <p className="text-lg text-(--muted) mb-2">
                    We sent a confirmation link to:
                </p>
                <p className="font-bold text-lg mb-8">{email}</p>

                <div className="w-full rounded-lg border-2 border-(--accent) bg-(--accent)/10 p-5 mb-8 text-left">
                    <p className="font-bold mb-1">Your pledge won&apos;t count until you click the link.</p>
                    <p className="text-sm text-(--muted) mt-1">
                        Can&apos;t find it? Check your <strong>spam or junk folder</strong> before requesting a new one.
                    </p>
                </div>

                <form action={resendAction} className="w-full mb-3">
                    <input type="hidden" name="email" value={email} />
                    <button
                        type="submit"
                        disabled={isResendPending || resendState.success}
                        className="w-full rounded-md border border-(--accent-muted) px-6 py-3 text-sm font-semibold text-(--muted) transition-colors hover:border-(--accent) hover:text-(--accent) disabled:opacity-50"
                    >
                        {isResendPending ? 'Sending...' : 'Resend confirmation email'}
                    </button>
                </form>

                {resendState.message && (
                    <p className={`text-sm mb-4 ${resendState.success ? 'text-(--muted)' : 'text-(--accent)'}`}>
                        {resendState.message}
                    </p>
                )}

                <Link
                    id="button-back-home"
                    href="/"
                    className="mt-6 inline-block rounded-md bg-cta px-6 py-3 font-display text-2xl font-bold text-on-cta transition-colors hover:bg-cta-hover"
                >
                    Back to home
                </Link>
            </div>
        );
    }

    return (
        <div className="flex flex-col lg:flex-row gap-12 w-full max-w-6xl mx-auto font-body">
            <div className="flex-1 max-w-2xl">
                <h1 className="font-display text-5xl lg:text-7xl mb-2 w-full">Take the 10-Day Pledge</h1>
                <p className="text-(--muted) mb-10 w-full">One step toward something better</p>

                <form action={formAction} className="w-full">
                    <fieldset className="space-y-8 border-0 p-0 m-0">
                        <legend className="sr-only">Pledge to free yourself from social media</legend>

                        {/* Honeypot field — hidden from real users, filled by bots */}
                        <div className="absolute opacity-0 top-0 left-0 h-0 w-0 -z-10" aria-hidden="true">
                            <label htmlFor="website">Website</label>
                            <input type="text" id="website" name="website" tabIndex={-1} autoComplete="off" />
                        </div>

                        <div>
                            <h2 id="pledge-action-label" className="font-bold text-lg mb-4">What do you pledge to do for the next 10 days?</h2>
                            <RadioGroup
                                name="pledgeAction"
                                value={selectedPledgeAction}
                                onChange={setSelectedPledgeAction}
                                aria-labelledby="pledge-action-label"
                                className="space-y-3"
                            >
                                {pledgeActions.map((action) => (
                                    <Radio
                                        key={action.id}
                                        value={action}
                                        className="group flex items-center gap-3 cursor-pointer rounded-md border border-(--accent-muted) p-4 transition-colors data-checked:border-(--accent) data-checked:bg-(--accent)/10"
                                    >
                                        <span className="flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-(--accent-muted) group-data-checked:border-(--accent)">
                                            <span className="invisible size-2.5 rounded-full bg-(--accent) group-data-checked:visible" />
                                        </span>
                                        <span className="cursor-pointer">
                                            <span className="font-bold block">{action.label}</span>
                                            <span className="block text-sm text-(--muted)">{action.subtitle}</span>
                                        </span>
                                    </Radio>
                                ))}
                            </RadioGroup>
                        </div>

                        <Field>
                            <Label className="block font-bold text-lg mb-2">Email address</Label>
                            <Input
                                name="email"
                                type="email"
                                required
                                placeholder="you@example.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                className="block w-full rounded-md border border-(--accent-muted) bg-transparent px-4 py-3 focus:outline-none focus:border-(--accent) focus:ring-1 focus:ring-(--accent)"
                            />
                            <p className="text-sm text-(--muted) mt-2">
                                We&apos;ll send you a confirmation link. Your pledge won&apos;t count until you click it. Your email will never be shared.
                            </p>
                        </Field>

                        <Field className="flex items-start gap-3">
                            <Checkbox
                                name="newsletter_opt_in"
                                value="true"
                                checked={newsletterOptIn}
                                onChange={setNewsletterOptIn}
                                aria-labelledby="newsletter-label"
                                className="group mt-0.5 flex size-5 shrink-0 cursor-pointer items-center justify-center rounded border border-(--accent-muted) transition-colors data-checked:border-(--accent) data-checked:bg-(--accent)"
                            >
                                <span className="invisible size-2.5 rounded-sm bg-(--on-accent) group-data-checked:visible" />
                            </Checkbox>
                            <div>
                                <Label id="newsletter-label" className="font-bold cursor-pointer">Keep me in the loop</Label>
                                <p className="text-sm text-(--muted) mt-1">
                                    We&apos;ll occasionally send updates about local events, major announcements, and volunteer opportunities. Your information will never be shared and we won&apos;t contact you for any other reason.
                                </p>
                                <p className="text-sm text-(--muted) mt-1">
                                    Note: our emails may be filtered to your spam folder while email clients are still learning to trust us.
                                </p>
                            </div>
                        </Field>
                    </fieldset>

                    <Button
                        type="submit"
                        disabled={isPending}
                        className="mt-8 w-full rounded-md bg-cta px-6 py-3 text-xl text-on-cta transition-colors hover:bg-cta-hover disabled:opacity-50 font-display text-2xl"
                    >
                        {isPending ? 'Submitting...' : 'Submit my pledge'}
                    </Button>

                    {state?.message && !state.success && (
                        <div className="mt-4 text-center">
                            <p className="font-medium text-(--accent)">{state.message}</p>
                            <a
                                href={`/contact?subject=${encodeURIComponent('Bug report: pledge form')}&message=${encodeURIComponent(`I ran into an error on the pledge page.\n\nPledge type selected: ${selectedPledgeAction.label}\nEmail entered: ${email}\nError message: ${state.message}\n\nDevice: (e.g. iPhone 15, Windows laptop)\nBrowser: (e.g. Safari, Chrome, Firefox)\nAnything else:`)}`}
                                className="mt-2 inline-block text-sm text-(--muted) hover:text-(--accent) hover:underline"
                            >
                                Report this issue &rarr;
                            </a>
                        </div>
                    )}
                </form>
            </div>

            <aside className="lg:w-80 lg:mt-24 space-y-8 text-sm" aria-label="Guides for taking action">
                <div>
                    <h2 className="font-bold text-lg mb-3 text-(--muted)">Preparing to step away?</h2>
                    <p className="text-(--muted)">Before you deactivate or delete, read our guide on saving your data, reaching out to contacts, and leaving at your own pace.</p>
                    <p><a href="/before-you-go" target="_blank" rel="noopener noreferrer">Read: How to Quit →</a></p>
                </div>

                <div>
                    <h2 className="font-bold text-lg mb-3 text-(--muted)">Not sure what to do next?</h2>
                    <p className="text-(--muted)">Check out our practical strategies for getting through the first two weeks, changing your environment, and staying off for good.</p>
                    <p><a href="/help-yourself" target="_blank" rel="noopener noreferrer">Read: How to Reduce →</a></p>
                </div>

                <div>
                    <h2 className="font-bold text-lg mb-3 text-(--muted)">Reduce screen time</h2>
                    <ul className="space-y-2">
                        <li><a href="https://support.apple.com/guide/iphone/set-up-screen-time-iphbfa595995/ios" target="_blank" rel="noopener noreferrer">iPhone Screen Time settings</a></li>
                        <li><a href="https://support.google.com/android/answer/9346420" target="_blank" rel="noopener noreferrer">Android Digital Wellbeing</a></li>
                    </ul>
                </div>

                <div>
                    <h2 className="font-bold text-lg mb-3 text-(--muted)">Deactivate accounts</h2>
                    <ul className="space-y-2">
                        <li><a href="https://www.facebook.com/help/214376678584711" target="_blank" rel="noopener noreferrer">Deactivate Facebook</a></li>
                        <li><a href="https://help.instagram.com/370452623149242" target="_blank" rel="noopener noreferrer">Deactivate Instagram</a></li>
                        <li><a href="https://help.x.com/en/managing-your-account/how-to-deactivate-x-account" target="_blank" rel="noopener noreferrer">Deactivate X (Twitter)</a></li>
                        <li><a href="https://support.snapchat.com/en-US/a/delete-my-account1" target="_blank" rel="noopener noreferrer">Deactivate Snapchat</a></li>
                        <li><a href="https://www.tiktok.com/community-guidelines/en/accounts-features" target="_blank" rel="noopener noreferrer">Deactivate TikTok</a></li>
                    </ul>
                </div>

                <div>
                    <h2 className="font-bold text-lg mb-3 text-(--muted)">Delete accounts</h2>
                    <ul className="space-y-2">
                        <li><a href="https://www.facebook.com/help/224562897555674" target="_blank" rel="noopener noreferrer">Delete Facebook</a></li>
                        <li><a href="https://help.instagram.com/370452623149242" target="_blank" rel="noopener noreferrer">Delete Instagram</a></li>
                        <li><a href="https://help.x.com/en/managing-your-account/how-to-deactivate-x-account" target="_blank" rel="noopener noreferrer">Delete X (Twitter)</a></li>
                        <li><a href="https://support.snapchat.com/en-US/a/delete-my-account1" target="_blank" rel="noopener noreferrer">Delete Snapchat</a></li>
                        <li><a href="https://support.tiktok.com/en/account-and-privacy/deleting-an-account" target="_blank" rel="noopener noreferrer">Delete TikTok</a></li>
                        <li><a href="https://www.reddit.com/settings" target="_blank" rel="noopener noreferrer">Delete Reddit</a></li>
                    </ul>
                </div>

                <p className="text-xs text-(--muted) mb-2">All links open in a new tab.</p>
                <p className="text-xs text-(--muted)">
                    The icon <span id="external-icon"></span> indicates links to official platform documentation. Verify steps on each platform, as processes may change.
                </p>
            </aside>
        </div>
    )
}
