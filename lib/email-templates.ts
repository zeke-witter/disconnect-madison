import { marked } from 'marked';

marked.use({ breaks: true, gfm: true });

function escapeHtml(str: string): string {
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

/**
 * marked() produces plain semantic HTML with no styling. Email clients
 * generally ignore <style> blocks and external CSS, so brand styling has to
 * be inlined directly onto each tag.
 */
function styleMarkdownHtml(html: string): string {
    return html
        .replace(/<h1>/g, '<h1 style="font-size:24px;font-weight:bold;color:#386641;margin:0 0 16px 0;line-height:1.3;">')
        .replace(/<h2>/g, '<h2 style="font-size:20px;font-weight:bold;color:#386641;margin:24px 0 12px 0;line-height:1.3;">')
        .replace(/<h3>/g, '<h3 style="font-size:17px;font-weight:bold;color:#386641;margin:20px 0 10px 0;line-height:1.3;">')
        .replace(/<p>/g, '<p style="font-size:15px;color:#386641;line-height:1.65;margin:0 0 20px 0;">')
        .replace(/<ul>/g, '<ul style="margin:0 0 20px 0;padding-left:24px;color:#386641;">')
        .replace(/<ol>/g, '<ol style="margin:0 0 20px 0;padding-left:24px;color:#386641;">')
        .replace(/<li>/g, '<li style="font-size:15px;line-height:1.65;margin:0 0 8px 0;">')
        .replace(/<a href="/g, '<a style="color:#386641;font-weight:600;text-decoration:underline;" href="')
        .replace(/<strong>/g, '<strong style="font-weight:700;">')
        .replace(/<em>/g, '<em style="font-style:italic;">');
}

/**
 * Rough plain-text fallback derived from the rendered markdown HTML (headings
 * and paragraphs become blank-line-separated blocks, list items become "- "
 * lines), rather than re-deriving it from the raw markdown source.
 */
function htmlToPlainText(html: string): string {
    return html
        .replace(/<li[^>]*>/g, '- ')
        .replace(/<\/li>/g, '\n')
        .replace(/<(h1|h2|h3|p)[^>]*>/g, '')
        .replace(/<\/(h1|h2|h3|p)>/g, '\n\n')
        .replace(/<br\s*\/?>/g, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&rsquo;/g, "'")
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

/**
 * Shared 600px card layout for on-brand emails (current BRAND.md tokens,
 * not the pre-brand-overhaul colors baked into the templates below).
 * Web-safe font stack: custom @font-face fonts don't load reliably in email clients.
 * The color-scheme/supported-color-schemes metas stop Gmail's mobile app from
 * auto-darkening the palette and stripping link underlines on its own.
 */
function renderEmailShell(params: { previewText: string; bodyHtml: string; includeUnsubscribe: boolean }): string {
    const footerLines = [
        'Disconnect Madison &mdash; <a href="https://disconnectmadison.org" style="color:#767676;text-decoration:underline;">disconnectmadison.org</a>',
        ...(params.includeUnsubscribe
            ? ['<a href="{{{RESEND_UNSUBSCRIBE_URL}}}" style="color:#767676;text-decoration:underline;">Unsubscribe</a>']
            : []),
    ];

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
</head>
<body style="margin:0;padding:0;background:#FEF8E8;font-family:Arial,Helvetica,sans-serif;">
  <span style="display:none;font-size:1px;color:#FEF8E8;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">${escapeHtml(params.previewText)}</span>
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#FEF8E8;padding:32px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;padding:40px;max-width:600px;">
        <tr><td>
          <table cellpadding="0" cellspacing="0" style="margin:0 0 16px 0;">
            <tr>
              <td style="padding-right:10px;"><img src="https://disconnectmadison.org/brand/elements/leaf_01.png" width="32" height="32" alt="" style="display:block;"></td>
              <td><p style="font-size:22px;font-weight:bold;color:#386641;margin:0;letter-spacing:0.2px;">Disconnect Madison</p></td>
            </tr>
          </table>
          <hr style="border:none;border-top:3px solid #386641;margin:0 0 28px 0;">
          ${params.bodyHtml}
          <hr style="border:none;border-top:1px solid #eee;margin:32px 0 20px 0;">
          <p style="font-size:12px;color:#767676;margin:0;line-height:1.8;text-align:center;">
            ${footerLines.join('<br>')}
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

type NewsletterEmailParams = {
    subject: string;
    previewText: string;
    bodyMarkdown: string;
    ctaText?: string;
    ctaUrl?: string;
    /**
     * Broadcasts get a real, working {{{RESEND_UNSUBSCRIBE_URL}}} link (Resend fills it
     * in). Plain test sends via emails.send never resolve that merge tag, so
     * callers sending a test should pass false rather than ship a dead link.
     * Defaults to true (the real-send case).
     */
    includeUnsubscribe?: boolean;
};

/**
 * Builds a general-purpose newsletter broadcast email (not tied to an event).
 * bodyMarkdown supports headings, bold/italic, links, and lists (same
 * markdown convention as event descriptions, via the `marked` package).
 * Resend's {{{RESEND_UNSUBSCRIBE_URL}}} placeholder is handled by renderEmailShell.
 */
export function buildNewsletterEmail(p: NewsletterEmailParams): { subject: string; html: string; text: string } {
    const includeUnsubscribe = p.includeUnsubscribe ?? true;
    const parsedHtml = marked.parse(p.bodyMarkdown || '') as string;
    const bodyContentHtml = styleMarkdownHtml(parsedHtml);

    const ctaBlock = (p.ctaText && p.ctaUrl)
        ? `<table cellpadding="0" cellspacing="0" style="margin:12px 0 8px 0;">
            <tr><td align="center" bgcolor="#A7C957" style="border-radius:6px;">
              <a href="${p.ctaUrl}" style="display:inline-block;padding:14px 32px;font-size:16px;font-weight:bold;color:#386641;text-decoration:none;border-radius:6px;background:#A7C957;">
                ${escapeHtml(p.ctaText)}
              </a>
            </td></tr>
          </table>`
        : '';

    const bodyHtml = `${bodyContentHtml}
          ${ctaBlock}`;

    const html = renderEmailShell({ previewText: p.previewText, bodyHtml, includeUnsubscribe });

    const text = [
        'Disconnect Madison',
        '',
        htmlToPlainText(parsedHtml),
        '',
        ...(p.ctaText && p.ctaUrl ? [`${p.ctaText}: ${p.ctaUrl}`, ''] : []),
        '---',
        'Disconnect Madison: https://disconnectmadison.org',
        ...(includeUnsubscribe ? ['Unsubscribe: {{{RESEND_UNSUBSCRIBE_URL}}}'] : []),
    ].join('\n');

    return { subject: p.subject, html, text };
}

/**
 * Welcome email sent once, right after someone joins the mailing list through
 * subscribeToNewsletterAction (single opt-in). Sent with resend.emails.send,
 * where Resend's {{{RESEND_UNSUBSCRIBE_URL}}} merge tag never resolves, so it
 * carries no unsubscribe link and instead invites a reply to be removed.
 * Every later broadcast has a real unsubscribe link.
 */
export function buildWelcomeEmail(): { subject: string; html: string; text: string } {
    const site = 'https://disconnectmadison.org';
    return buildNewsletterEmail({
        subject: "You're on the Disconnect Madison mailing list",
        previewText: 'Thanks for joining. Here is what to expect, and a few places to start.',
        bodyMarkdown: [
            '## Thanks for joining',
            "You're on the Disconnect Madison mailing list. We only send email when there's something worth your time: local events, big announcements, and ways to get involved. No daily digests, and we never share your address.",
            'A few places to start in the meantime:',
            `- [How to Reduce](${site}/help-yourself): practical strategies for cutting back`,
            `- [Upcoming events](${site}/events): come meet people in person`,
            `- [Take the quiz](${site}/quiz): ten questions about how social media is affecting you`,
            "If you didn't sign up, or you change your mind, just reply to this email and we'll take you off the list. Every newsletter also has an unsubscribe link at the bottom.",
        ].join('\n\n'),
        includeUnsubscribe: false,
    });
}

type EventRegistrantEmailParams = {
    subject: string;
    bodyMarkdown: string;
    eventTitle: string;
};

/**
 * Builds a one-off message to the registrants of a single event (e.g. a
 * cancellation notice). Sent directly to each registrant's address via
 * resend.emails.send, not through the Resend audience/broadcast system, so
 * there's no unsubscribe link: registrants didn't opt into marketing, they
 * signed up for this specific event.
 */
export function buildEventRegistrantEmail(p: EventRegistrantEmailParams): { subject: string; html: string; text: string } {
    const parsedHtml = marked.parse(p.bodyMarkdown || '') as string;
    const bodyContentHtml = styleMarkdownHtml(parsedHtml);

    const html = renderEmailShell({
        previewText: `${p.eventTitle}: ${p.subject}`,
        bodyHtml: bodyContentHtml,
        includeUnsubscribe: false,
    });

    const text = [
        'Disconnect Madison',
        '',
        htmlToPlainText(parsedHtml),
        '',
        '---',
        'Disconnect Madison: https://disconnectmadison.org',
    ].join('\n');

    return { subject: p.subject, html, text };
}

export function formatEventDateForEmail(dateStr: string): string {
    const [datePart, timePart = ''] = dateStr.split('T');
    const [year, month, day] = datePart.split('-').map(Number);
    const [hour = 0, minute = 0] = timePart.split(':').map(Number);
    const MONTHS = ['January','February','March','April','May','June',
                    'July','August','September','October','November','December'];
    const DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
    const weekday = DAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
    const h = hour % 12 || 12;
    const ampm = hour < 12 ? 'AM' : 'PM';
    const mm = String(minute).padStart(2, '0');
    return `${weekday}, ${MONTHS[month - 1]} ${day}, ${year} at ${h}:${mm} ${ampm} CT`;
}

/**
 * Styles marked() output for buildEventAnnouncementEmail's card, which
 * predates the brand overhaul and uses its own black/teal palette rather
 * than styleMarkdownHtml's forest green.
 */
function styleEventDescriptionHtml(html: string): string {
    return html
        .replace(/<h1>/g, '<h1 style="font-size:20px;font-weight:bold;color:#1A1A1A;margin:0 0 12px 0;line-height:1.3;">')
        .replace(/<h2>/g, '<h2 style="font-size:18px;font-weight:bold;color:#1A1A1A;margin:20px 0 10px 0;line-height:1.3;">')
        .replace(/<h3>/g, '<h3 style="font-size:16px;font-weight:bold;color:#1A1A1A;margin:16px 0 8px 0;line-height:1.3;">')
        .replace(/<p>/g, '<p style="font-size:15px;color:#1A1A1A;line-height:1.65;margin:0 0 16px 0;">')
        .replace(/<ul>/g, '<ul style="margin:0 0 16px 0;padding-left:24px;color:#1A1A1A;">')
        .replace(/<ol>/g, '<ol style="margin:0 0 16px 0;padding-left:24px;color:#1A1A1A;">')
        .replace(/<li>/g, '<li style="font-size:15px;line-height:1.65;margin:0 0 6px 0;">')
        .replace(/<a href="/g, '<a style="color:#8C3A2B;font-weight:600;text-decoration:underline;" href="')
        .replace(/<strong>/g, '<strong style="font-weight:700;">')
        .replace(/<em>/g, '<em style="font-style:italic;">');
}

export function buildEventAnnouncementEmail(event: {
    id: string;
    slug: string;
    title: string;
    date: string;
    location_name: string;
    location_address?: string | null;
    description?: string | null;
}, baseUrl: string): { subject: string; html: string; text: string } {
    const subject = `New event: ${event.title}`;
    const dateStr = formatEventDateForEmail(event.date);
    const locationStr = event.location_address
        ? `${event.location_name}, ${event.location_address}`
        : event.location_name;
    const eventUrl = `${baseUrl}/events/${event.slug}`;

    const descParsedHtml = event.description ? marked.parse(event.description) as string : '';
    const descHtml = descParsedHtml ? styleEventDescriptionHtml(descParsedHtml) : '';
    const descPlainText = descParsedHtml ? htmlToPlainText(descParsedHtml) : '';

    const text = [
        'Disconnect Madison',
        '',
        subject,
        '',
        dateStr,
        locationStr,
        ...(descPlainText ? ['', descPlainText] : []),
        '',
        `View event details: ${eventUrl}`,
        '',
        '---',
        "You're receiving this because you signed up for updates from Disconnect Madison.",
        'Unsubscribe: {{{RESEND_UNSUBSCRIBE_URL}}}',
    ].join('\n');

    const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f0ece3;font-family:Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f0ece3;padding:32px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;padding:40px;max-width:600px;">
        <tr><td>
          <p style="font-size:20px;font-weight:bold;color:#1A7268;margin:0 0 28px 0;">Disconnect Madison</p>
          <p style="font-size:13px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#91b0b6;margin:0 0 8px 0;">Upcoming event</p>
          <h1 style="font-size:28px;color:#1A1A1A;margin:0 0 12px 0;line-height:1.3;">${event.title}</h1>
          <p style="font-size:15px;color:#445D61;margin:0 0 4px 0;">${dateStr}</p>
          <p style="font-size:15px;color:#445D61;margin:0 0 28px 0;">${locationStr}</p>
          ${descHtml}
          <table cellpadding="0" cellspacing="0" style="margin:0 0 36px 0;">
            <tr><td align="center" bgcolor="#8C3A2B" style="border-radius:6px;">
              <a href="${eventUrl}" style="display:inline-block;padding:14px 32px;font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:6px;background:#8C3A2B;">
                View event details
              </a>
            </td></tr>
          </table>
          <hr style="border:none;border-top:1px solid #eee;margin:0 0 20px 0;">
          <p style="font-size:12px;color:#bbb;margin:0;line-height:1.6;">
            You&rsquo;re receiving this because you signed up for updates from Disconnect Madison.
            <br><a href="{{{RESEND_UNSUBSCRIBE_URL}}}" style="color:#bbb;">Unsubscribe</a>
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

    return { subject, html, text };
}

type RegistrationEmailParams = {
    name: string;
    eventTitle: string;
    eventDate: string;
    locationName: string;
    locationAddress: string | null;
    guestCount: number;
    waitlisted: boolean;
    cancelUrl: string;
};

export function buildRegistrationEmail(p: RegistrationEmailParams): { subject: string; html: string; text: string } {
    const dateStr = formatEventDateForEmail(p.eventDate);
    const locationStr = p.locationAddress ? `${p.locationName} — ${p.locationAddress}` : p.locationName;
    const attendeeStr = p.guestCount > 0 ? `you + ${p.guestCount} guest${p.guestCount > 1 ? 's' : ''}` : 'just you';
    const subject = p.waitlisted ? `Waitlist confirmation: ${p.eventTitle}` : `You're registered: ${p.eventTitle}`;

    const statusBlock = p.waitlisted
        ? `<p style="font-size:14px;font-weight:600;color:#8C3A2B;margin:0 0 20px 0;">You're on the waitlist. We'll email you right away if a spot opens up.</p>`
        : `<p style="font-size:14px;font-weight:600;color:#386641;margin:0 0 20px 0;">You're confirmed! See you there.</p>`;

    const text = [
        p.waitlisted ? `Waitlist confirmation: ${p.eventTitle}` : `You're registered: ${p.eventTitle}`,
        '',
        `Hi ${p.name},`,
        '',
        p.waitlisted
            ? `You're on the waitlist for ${p.eventTitle}. We'll email you if a spot opens up.`
            : `You're confirmed for ${p.eventTitle}!`,
        '',
        dateStr,
        locationStr,
        `Attendees: ${attendeeStr}`,
        '',
        `Need to cancel? ${p.cancelUrl}`,
        '',
        '---',
        'Disconnect Madison — disconnectmadison.org',
    ].join('\n');

    const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f0ece3;font-family:Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f0ece3;padding:32px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;padding:40px;max-width:600px;">
        <tr><td>
          <p style="font-size:20px;font-weight:bold;color:#1A7268;margin:0 0 28px 0;">Disconnect Madison</p>
          <p style="font-size:13px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#91b0b6;margin:0 0 8px 0;">${p.waitlisted ? 'Waitlist confirmation' : 'Registration confirmed'}</p>
          <h1 style="font-size:28px;color:#1A1A1A;margin:0 0 12px 0;line-height:1.3;">${p.eventTitle}</h1>
          ${statusBlock}
          <p style="font-size:15px;color:#445D61;margin:0 0 4px 0;">${dateStr}</p>
          <p style="font-size:15px;color:#445D61;margin:0 0 4px 0;">${locationStr}</p>
          <p style="font-size:15px;color:#445D61;margin:0 0 28px 0;">Attendees: ${attendeeStr}</p>
          <table cellpadding="0" cellspacing="0" style="margin:0 0 36px 0;">
            <tr><td align="center" bgcolor="#6A994E" style="border-radius:6px;">
              <a href="${p.cancelUrl}" style="display:inline-block;padding:12px 28px;font-size:14px;color:#ffffff;text-decoration:none;border-radius:6px;background:#6A994E;">
                Cancel my registration
              </a>
            </td></tr>
          </table>
          <hr style="border:none;border-top:1px solid #eee;margin:0 0 20px 0;">
          <p style="font-size:12px;color:#bbb;margin:0;line-height:1.6;">
            Disconnect Madison &mdash; <a href="https://disconnectmadison.org" style="color:#bbb;">disconnectmadison.org</a>
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

    return { subject, html, text };
}

type PromotionEmailParams = Omit<RegistrationEmailParams, 'waitlisted'>;

export function buildWaitlistPromotionEmail(p: PromotionEmailParams): { subject: string; html: string; text: string } {
    const dateStr = formatEventDateForEmail(p.eventDate);
    const locationStr = p.locationAddress ? `${p.locationName} — ${p.locationAddress}` : p.locationName;
    const attendeeStr = p.guestCount > 0 ? `you + ${p.guestCount} guest${p.guestCount > 1 ? 's' : ''}` : 'just you';
    const subject = `Good news! A spot opened up: ${p.eventTitle}`;

    const text = [
        subject,
        '',
        `Hi ${p.name},`,
        '',
        `A spot opened up for ${p.eventTitle} and you've been moved off the waitlist. You're confirmed!`,
        '',
        dateStr,
        locationStr,
        `Attendees: ${attendeeStr}`,
        '',
        `Need to cancel? ${p.cancelUrl}`,
        '',
        '---',
        'Disconnect Madison — disconnectmadison.org',
    ].join('\n');

    const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f0ece3;font-family:Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f0ece3;padding:32px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;padding:40px;max-width:600px;">
        <tr><td>
          <p style="font-size:20px;font-weight:bold;color:#1A7268;margin:0 0 28px 0;">Disconnect Madison</p>
          <p style="font-size:13px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#91b0b6;margin:0 0 8px 0;">You're off the waitlist</p>
          <h1 style="font-size:28px;color:#1A1A1A;margin:0 0 12px 0;line-height:1.3;">${p.eventTitle}</h1>
          <p style="font-size:14px;font-weight:600;color:#386641;margin:0 0 20px 0;">A spot opened up and you're now confirmed!</p>
          <p style="font-size:15px;color:#445D61;margin:0 0 4px 0;">${dateStr}</p>
          <p style="font-size:15px;color:#445D61;margin:0 0 4px 0;">${locationStr}</p>
          <p style="font-size:15px;color:#445D61;margin:0 0 28px 0;">Attendees: ${attendeeStr}</p>
          <table cellpadding="0" cellspacing="0" style="margin:0 0 36px 0;">
            <tr><td align="center" bgcolor="#6A994E" style="border-radius:6px;">
              <a href="${p.cancelUrl}" style="display:inline-block;padding:12px 28px;font-size:14px;color:#ffffff;text-decoration:none;border-radius:6px;background:#6A994E;">
                Cancel my registration
              </a>
            </td></tr>
          </table>
          <hr style="border:none;border-top:1px solid #eee;margin:0 0 20px 0;">
          <p style="font-size:12px;color:#bbb;margin:0;line-height:1.6;">
            Disconnect Madison &mdash; <a href="https://disconnectmadison.org" style="color:#bbb;">disconnectmadison.org</a>
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

    return { subject, html, text };
}
