'use client';

import { useEffect } from 'react';
import Image from 'next/image';

const GIVE_LIVELY_WIDGET_URL = 'https://secure.givelively.org/widgets/simple_donation/disconnect-society-inc.js?show_suggested_amount_buttons=true&show_in_honor_of=false&address_required=false&has_required_custom_question=false&suggested_donation_amounts[]=10&suggested_donation_amounts[]=25&suggested_donation_amounts[]=50&suggested_donation_amounts[]=100';

const PAYPAL_DONATE_URL = 'https://www.paypal.com/ncp/payment/2M95VS5D6F5WW';

/**
 * The Give Lively widget renders inside an (open) shadow root and sets
 * `font-family: Nunito` from Google Fonts with no fallback. Our CSP doesn't
 * allow fonts.googleapis.com stylesheets (and loading them would hand visitor
 * IPs to Google), so it fell back to Times. Instead, inject one rule into the
 * shadow root that switches it to our body font. Page styles can't reach into
 * a shadow root, but document-level @font-face rules do.
 *
 * Two cascade details make this work:
 * - The font stack is resolved from the page and inlined as a literal, because
 *   Give Lively's CSS defines its own --font-body inside the shadow root.
 * - Their `.tw:font-nunito { font-family: Nunito !important }` sits in
 *   `@layer utilities`, and a layered !important beats an unlayered one. For
 *   !important rules the earliest-declared layer wins, so ours goes in its own
 *   layer, in a <style> placed first in the shadow root.
 */
function widgetFontCss() {
    const stack = getComputedStyle(document.body).getPropertyValue('--font-body').trim();
    return `@layer dm-brand-font { * { font-family: ${stack ? `${stack}, ` : ''}system-ui, sans-serif !important; } }`;
}

function applyBrandFontToWidget(): ShadowRoot | null {
    const root = document.querySelector('#give-lively-widget gl-donation-widget-container')?.shadowRoot ?? null;
    if (root && !root.querySelector('style[data-brand-font]')) {
        const style = document.createElement('style');
        style.dataset.brandFont = '';
        style.textContent = widgetFontCss();
        root.prepend(style);
    }
    return root;
}

export default function DonatePage() {
    useEffect(() => {
        const gl = document.createElement('script');
        gl.src = GIVE_LIVELY_WIDGET_URL;
        document.getElementsByTagName('head')[0].appendChild(gl);

        // The widget script builds its DOM asynchronously (and may re-render),
        // so watch the mount point, and the shadow root once it exists.
        const widget = document.getElementById('give-lively-widget');
        if (!widget) return;
        let watchedRoot: ShadowRoot | null = null;
        const observer = new MutationObserver(() => {
            const root = applyBrandFontToWidget();
            if (root && root !== watchedRoot) {
                watchedRoot = root;
                observer.observe(root, { childList: true, subtree: true });
            }
        });
        observer.observe(widget, { childList: true, subtree: true });
        return () => observer.disconnect();
    }, []);

    return (
        <div className="flex flex-col items-center w-full max-w-3xl mx-auto font-body">

            <section aria-labelledby="donate-heading" className="w-full mb-10">
                <h1 id="donate-heading" className="font-display text-5xl lg:text-7xl mb-4">
                    Support the mission
                </h1>
                <p className="text-lg text-(--muted) mb-3">
                    Disconnect Madison is a 501(c)(3) nonprofit run by one person with no staff and no paid advertising. Your donation helps keep the site running, fund printed materials, and reach more people across Madison and beyond.
                </p>
                <p className="text-(--muted)">
                    All donations are tax-deductible to the extent permitted by law. EIN: 41-4974551. Every dollar goes directly toward the work.
                </p>
            </section>

            <section aria-labelledby="give-lively-heading" className="w-full mb-12">
                <h2 id="give-lively-heading" className="sr-only">Donation form</h2>
                <div id="give-lively-widget" className="gl-simple-donation-widget" />
            </section>

            <section aria-labelledby="paypal-heading" className="w-full border-t border-(--accent-muted) pt-8 mb-10">
                <h2 id="paypal-heading" className="font-display text-3xl mb-3">Donate via PayPal</h2>
                <p className="text-(--muted) mb-5">
                    You can also give through PayPal. All PayPal donations go to the same place and are equally tax-deductible.
                </p>
                <div className="flex flex-col sm:flex-row items-start gap-6">
                    <a
                        id="paypal-donate-button"
                        href={PAYPAL_DONATE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block border border-(--accent)/70 text-(--accent) font-medium px-6 py-3 rounded-sm hover:border-(--accent) hover:bg-(--accent)/10 transition-colors no-underline"
                    >
                        Donate with PayPal
                    </a>
                    <div className="flex flex-col items-center gap-2">
                        <Image
                            src="/paypal-qr.png"
                            alt="PayPal QR code for donating to Disconnect Madison"
                            width={120}
                            height={120}
                            className="rounded-sm"
                        />
                        <p className="text-xs text-(--muted)">Scan to donate</p>
                    </div>
                </div>
            </section>

        </div>
    );
}
