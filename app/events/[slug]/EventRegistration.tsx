'use client';

import { useState } from 'react';
import { Dialog, DialogPanel } from '@headlessui/react';
import RegisterForm from './RegisterForm';

type Props = {
    eventId: string;
    dateRangeText: string;
    locationName: string;
    locationAddress: string | null;
    mapsUrl: string | null;
    registrationRequired: boolean;
    allowGuests: boolean;
    capacity: number | null;
    confirmedAttendees: number;
    children: React.ReactNode;
};

function RegisterButton({ onClick }: { onClick: () => void }) {
    return (
        <button
            type="button"
            onClick={onClick}
            className="rounded-md bg-cta px-6 py-2.5 font-display text-xl font-bold text-on-cta hover:bg-cta-hover transition-colors"
        >
            Register
        </button>
    );
}

export default function EventRegistration({
    eventId,
    dateRangeText,
    locationName,
    locationAddress,
    mapsUrl,
    registrationRequired,
    allowGuests,
    capacity,
    confirmedAttendees,
    children,
}: Props) {
    const [open, setOpen] = useState(false);

    return (
        <>
            <div className="flex flex-col gap-2 mb-2 text-(--muted)">
                <div className="flex items-start gap-2">
                    <span aria-hidden="true">📅</span>
                    <span>{dateRangeText}</span>
                </div>
                <div className="flex items-start gap-2">
                    <span aria-hidden="true">📍</span>
                    <span>
                        {locationName}
                        {locationAddress && (
                            <>, {mapsUrl
                                ? <a href={mapsUrl} target="_blank" rel="noopener noreferrer">{locationAddress}</a>
                                : locationAddress
                            }</>
                        )}
                    </span>
                </div>
                {registrationRequired && capacity != null && (
                    <div className="flex items-start gap-2">
                        <span aria-hidden="true">🎟️</span>
                        <span>
                            {confirmedAttendees >= capacity
                                ? <>Full &mdash; <button type="button" onClick={() => setOpen(true)} className="font-semibold text-(--accent) underline hover:text-(--accent-hover) cursor-pointer">join the waitlist</button></>
                                : <>{capacity - confirmedAttendees} of {capacity} spots remaining</>
                            }
                        </span>
                    </div>
                )}
                {registrationRequired && !capacity && (
                    <div className="flex items-start gap-2">
                        <span aria-hidden="true">✏️</span>
                        <span className="font-semibold">Registration required</span>
                    </div>
                )}
            </div>

            {registrationRequired && (
                <div className="mb-8">
                    <RegisterButton onClick={() => setOpen(true)} />
                </div>
            )}

            {children}

            {registrationRequired && (
                <div className="mt-8">
                    <RegisterButton onClick={() => setOpen(true)} />
                </div>
            )}

            {registrationRequired && (
                <Dialog open={open} onClose={() => setOpen(false)} className="relative z-50">
                    <div className="fixed inset-0 bg-forest/50 backdrop-blur-sm" aria-hidden="true" />
                    <div className="fixed inset-0 flex items-center justify-center p-4">
                        <DialogPanel className="w-full max-w-md rounded-lg bg-(--background) p-6 sm:p-8 shadow-2xl max-h-[90vh] overflow-y-auto border border-(--accent-muted)/30">
                            <RegisterForm eventId={eventId} allowGuests={allowGuests} onClose={() => setOpen(false)} />
                        </DialogPanel>
                    </div>
                </Dialog>
            )}
        </>
    );
}
