'use client'

import { useActionState, useId } from 'react';
import { Field, Input, Label, Button } from '@headlessui/react';
import { subscribeToNewsletterAction } from '@/lib/actions';

const initialState = { success: false, message: '' };

/**
 * Single opt-in mailing list form. Drop it anywhere; `source` is a short slug
 * (lowercase letters, numbers, hyphens) recorded with each sign-up so we can
 * tell which placements work, e.g. "join-page" or "footer".
 */
export default function NewsletterSignup({ source = 'website', buttonLabel = 'Sign me up' }: { source?: string; buttonLabel?: string }) {
    const [state, formAction, isPending] = useActionState(subscribeToNewsletterAction, initialState);
    const honeypotId = useId();

    if (state.success) {
        return (
            <div role="status" className="rounded-lg border-2 border-(--accent) bg-(--accent)/10 p-5">
                <p className="font-bold text-lg mb-1">{state.message}</p>
                <p className="text-sm text-(--muted)">
                    Thanks for joining. Our emails may land in spam or promotions at first, so it helps to add hello@disconnectmadison.org to your contacts.
                </p>
            </div>
        );
    }

    return (
        <form action={formAction} className="w-full">
            <input type="hidden" name="source" value={source} />

            {/* Honeypot field: hidden from real users, filled by bots */}
            <div className="absolute opacity-0 top-0 left-0 h-0 w-0 -z-10" aria-hidden="true">
                <label htmlFor={honeypotId}>Website</label>
                <input type="text" id={honeypotId} name="website" tabIndex={-1} autoComplete="off" />
            </div>

            <Field>
                <Label className="block font-bold text-lg mb-2">Email address</Label>
                <div className="flex flex-col sm:flex-row gap-3">
                    <Input
                        name="email"
                        type="email"
                        required
                        autoComplete="email"
                        placeholder="you@example.com"
                        className="block w-full rounded-md border border-(--accent-muted) bg-transparent px-4 py-3 focus:outline-none focus:border-(--accent) focus:ring-1 focus:ring-(--accent)"
                    />
                    <Button
                        type="submit"
                        disabled={isPending}
                        className="shrink-0 cursor-pointer rounded-md bg-cta px-6 py-3 font-display text-2xl text-on-cta transition-colors hover:bg-cta-hover disabled:opacity-50"
                    >
                        {isPending ? 'Signing up...' : buttonLabel}
                    </Button>
                </div>
            </Field>

            {state.message && !state.success && (
                <p role="alert" className="mt-3 font-medium text-(--accent)">{state.message}</p>
            )}
        </form>
    );
}
