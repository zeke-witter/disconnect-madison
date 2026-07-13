import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { marked } from 'marked';
import { getPublishedEventAction, getEventRegistrationSummaryAction } from '@/lib/actions';
import RegisterForm from './RegisterForm';

marked.use({ breaks: true, gfm: true });

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { id } = await params;
    const event = await getPublishedEventAction(id);
    if (!event) return { title: 'Event Not Found' };
    return {
        title: event.title,
        description: event.description.replace(/[#*_`[\]]/g, '').substring(0, 160),
        alternates: { canonical: `/events/${id}` },
        openGraph: event.cover_image_url ? { images: [{ url: event.cover_image_url }] } : undefined,
    };
}

const MONTHS = ['January','February','March','April','May','June',
                'July','August','September','October','November','December'];
const DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

function parseEventDate(dateStr: string) {
    const [datePart, timePart = ''] = dateStr.split('T');
    const [year, month, day] = datePart.split('-').map(Number);
    const [hour = 0, minute = 0] = timePart.split(':').map(Number);
    return { year, month, day, hour, minute };
}

function formatDatePart({ year, month, day }: { year: number; month: number; day: number }): string {
    const weekday = DAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
    return `${weekday}, ${MONTHS[month - 1]} ${day}, ${year}`;
}

function formatTimePart({ hour, minute }: { hour: number; minute: number }): string {
    const h = hour % 12 || 12;
    const ampm = hour < 12 ? 'am' : 'pm';
    return minute === 0 ? `${h}${ampm}` : `${h}:${String(minute).padStart(2, '0')}${ampm}`;
}

function formatEventDateRange(start: string, end?: string | null): string {
    const s = parseEventDate(start);
    if (!end) return `${formatDatePart(s)} at ${formatTimePart(s)} CT`;
    const e = parseEventDate(end);
    const sameDay = s.year === e.year && s.month === e.month && s.day === e.day;
    return sameDay
        ? `${formatDatePart(s)} at ${formatTimePart(s)} - ${formatTimePart(e)} CT`
        : `${formatDatePart(s)} at ${formatTimePart(s)} - ${formatDatePart(e)} at ${formatTimePart(e)} CT`;
}

export default async function EventDetailPage({ params }: Props) {
    const { id } = await params;
    const event = await getPublishedEventAction(id);
    if (!event) notFound();

    const regSummary = event.registration_required
        ? await getEventRegistrationSummaryAction(event.id)
        : null;

    const descriptionHtml = await marked.parse(event.description || '');

    const mapsUrl = event.location_address
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(event.location_address)}`
        : null;

    return (
        <div className="flex flex-col w-full max-w-3xl mx-auto font-body">

            {event.cover_image_url && (
                <div className="w-full aspect-video rounded-lg overflow-hidden mb-8">
                    <Image
                        src={event.cover_image_url}
                        alt={event.title}
                        width={768}
                        height={432}
                        className="w-full h-full object-cover"
                        priority
                    />
                </div>
            )}

            <div className="mb-2">
                <Link href="/events" className="text-sm text-(--muted) hover:text-(--muted) no-underline">
                    &larr; All events
                </Link>
            </div>

            <h1 className="font-display text-5xl lg:text-7xl mb-4">{event.title}</h1>

            <div className="flex flex-col gap-2 mb-8 text-(--muted)">
                <div className="flex items-start gap-2">
                    <span aria-hidden="true">📅</span>
                    <span>{formatEventDateRange(event.date, event.end_date)}</span>
                </div>
                <div className="flex items-start gap-2">
                    <span aria-hidden="true">📍</span>
                    <span>
                        {event.location_name}
                        {event.location_address && (
                            <>, {mapsUrl
                                ? <a href={mapsUrl} target="_blank" rel="noopener noreferrer">{event.location_address}</a>
                                : event.location_address
                            }</>
                        )}
                    </span>
                </div>
                {event.registration_required && regSummary && event.capacity != null && (
                    <div className="flex items-start gap-2">
                        <span aria-hidden="true">🎟️</span>
                        <span>
                            {regSummary.confirmedAttendees >= event.capacity
                                ? <>Full &mdash; <a href="#register" className="font-semibold">join the waitlist</a></>
                                : <>{event.capacity - regSummary.confirmedAttendees} of {event.capacity} spots remaining</>
                            }
                        </span>
                    </div>
                )}
                {event.registration_required && !event.capacity && (
                    <div className="flex items-start gap-2">
                        <span aria-hidden="true">✏️</span>
                        <span className="font-semibold">Registration required</span>
                    </div>
                )}
            </div>

            {event.description && (
                <div
                    className="max-w-none text-base leading-relaxed [&_p]:mb-4 [&_p:last-child]:mb-0 [&_h1]:font-display [&_h1]:text-3xl [&_h1]:mb-4 [&_h2]:font-display [&_h2]:text-2xl [&_h2]:mb-3 [&_h3]:font-display [&_h3]:text-xl [&_h3]:mb-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:mb-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:mb-4 [&_li]:mb-1 [&_strong]:font-bold [&_em]:italic [&_a]:text-(--accent) [&_a:hover]:text-(--accent-hover)"
                    dangerouslySetInnerHTML={{ __html: descriptionHtml }}
                />
            )}

            {event.registration_required && <RegisterForm eventId={event.id} />}

            <div className="mt-12 pt-8 border-t border-(--accent-muted)/20">
                <Link href="/events" className="text-sm text-(--muted) hover:text-(--foreground) transition-colors">
                    &larr; Back to all events
                </Link>
            </div>

        </div>
    );
}
