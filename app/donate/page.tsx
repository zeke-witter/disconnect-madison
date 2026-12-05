'use client';

import { useEffect } from 'react';
import Image from 'next/image';
import { watchGiveLivelyWidget } from './giveLivelyTheme';

const GIVE_LIVELY_WIDGET_URL = 'https://secure.givelively.org/widgets/simple_donation/disconnect-society-inc.js?show_suggested_amount_buttons=true&show_in_honor_of=false&address_required=false&has_required_custom_question=false&suggested_donation_amounts[]=10&suggested_donation_amounts[]=25&suggested_donation_amounts[]=50&suggested_donation_amounts[]=100';

const PAYPAL_DONATE_URL = 'https://www.paypal.com/ncp/payment/2M95VS5D6F5WW';

export default function DonatePage() {
    useEffect(() => {
        const gl = document.createElement('script');
        gl.src = GIVE_LIVELY_WIDGET_URL;
        document.getElementsByTagName('head')[0].appendChild(gl);

        // Restyle the widget with brand fonts and colors (see giveLivelyTheme.ts)
        const mount = document.getElementById('give-lively-widget');
        return mount ? watchGiveLivelyWidget(mount) : undefined;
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
                    <a
                        id="paypal-donate-button"
                        href={PAYPAL_DONATE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block border border-(--accent)/70 text-(--accent) font-medium px-6 py-3 rounded-sm hover:border-(--accent) hover:bg-(--accent)/10 transition-colors no-underline"
                    >
                        Donate with PayPal
                    </a>
                </div>
            </section>

        </div>
    );
}
