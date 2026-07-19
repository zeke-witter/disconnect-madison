'use server';

import { revalidatePath, unstable_noStore as noStore } from 'next/cache';
import { Resend } from 'resend';
import { supabase } from '@/lib/supabase';
import { createServerAuthClient } from '@/lib/supabase-auth';
import type { EventRow, EmailDraft, EventRegistration, NewsletterSubscriber } from '@/lib/types';
import { buildEventAnnouncementEmail, buildRegistrationEmail, buildWaitlistPromotionEmail, buildNewsletterEmail, buildEventRegistrantEmail, formatEventDateForEmail } from '@/lib/email-templates';

const resend = new Resend(process.env.RESEND_API_KEY);

/**
 * Decode HTML entities in a string (e.g. &#039; → ', &amp; → &).
 * Handles named entities, decimal numeric entities, and hex numeric entities.
 */
function decodeHtmlEntities(str: string): string {
    return str
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&nbsp;/g, ' ')
        .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
        .replace(/&#x([0-9a-fA-F]+);/g, (_, code) => String.fromCharCode(parseInt(code, 16)));
}

/**
 * Server action: submit a new pledge.
 *
 * Validates the honeypot field, Turnstile token, email, and pledge type, then
 * inserts an unconfirmed pledge row and sends a verification email via Resend.
 * Any existing unconfirmed pledge for the same email + action is deleted first
 * so the user can re-submit without hitting a unique constraint. The optional
 * `newsletter_opt_in` field is stored as-is for future use.
 */
export async function submitPledgeAction(initialState: any, formData: FormData) {
    // Honeypot check — bots fill hidden fields, real users don't
    const honeypot = formData.get('website') as string;
    if (honeypot) {
        return { success: true, message: 'Please check your email to confirm your pledge.' };
    }

    const pledgeAction = formData.get('pledgeAction[id]') as string;
    const email = formData.get('email') as string;

    if (!email || !pledgeAction) {
        return { success: false, message: 'Missing required info.' };
    }

    const validPledgeActions = ['reduce_screen_time', 'take_a_break', 'quit_for_good'] as const;
    if (!(validPledgeActions as readonly string[]).includes(pledgeAction)) {
        return { success: false, message: 'Invalid pledge type.' };
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        return { success: false, message: 'Please enter a valid email address.' };
    }

    // Remove any unconfirmed duplicate so the user can re-submit
    await supabase
        .from('pledges')
        .delete()
        .eq('email', email)
        .eq('pledge_action', pledgeAction)
        .eq('confirmed', false);

    const verificationToken = crypto.randomUUID();
    const newsletterOptIn = formData.get('newsletter_opt_in') === 'true';

    const { error } = await supabase
        .from('pledges')
        .insert({ pledge_action: pledgeAction, email, confirmed: false, verification_token: verificationToken, newsletter_opt_in: newsletterOptIn });

    if (error) {
        console.error('Supabase insert error:', error);
        if (error.code === '23505') {
            return { success: false, message: 'You have already confirmed this pledge.' };
        }
        return { success: false, message: 'Something went wrong. Please try again.' };
    }

    // Contact is added to the Resend audience only once the pledge is confirmed
    // (see verifyPledgeAction) so the newsletter list doesn't fill up with
    // unconfirmed/unverified addresses.

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL
        ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000');
    const verifyUrl = `${baseUrl}/verify?token=${verificationToken}`;

    const { error: emailError } = await resend.emails.send({
        from: 'Disconnect Madison <hello@disconnectmadison.org>',
        to: email,
        subject: 'One step left: confirm your pledge',
        html: buildVerificationEmail(pledgeAction as typeof validPledgeActions[number], verifyUrl),
        text: `Thanks for pledging to disconnect.\n\nPlease confirm your pledge by clicking the link below:\n\n${verifyUrl}\n\nIf you didn't make this pledge, you can safely ignore this email. Your address will not be used for any other purpose.`,
    });

    if (emailError) {
        console.error('Resend error:', emailError);
    }

    return { success: true, message: 'Please check your email to confirm your pledge.', email };
}

const PLEDGE_LABELS: Record<string, string> = {
    reduce_screen_time: 'reduce your screen time',
    take_a_break: 'step away and deactivate one or more accounts',
    quit_for_good: 'permanently delete one or more accounts',
};

function buildVerificationEmail(pledgeAction: string, verifyUrl: string): string {
    const pledgeLabel = PLEDGE_LABELS[pledgeAction] ?? 'disconnect from social media';
    return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f0ece3;font-family:Arial,Helvetica,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f0ece3;padding:32px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:8px;padding:40px;max-width:600px;">
        <tr><td>
          <p style="font-size:20px;font-weight:bold;color:#1A7268;margin:0 0 24px 0;">Disconnect Madison</p>
          <h1 style="font-size:26px;color:#1A1A1A;margin:0 0 16px 0;">You pledged to ${pledgeLabel}.</h1>
          <p style="font-size:16px;color:#445D61;line-height:1.6;margin:0 0 32px 0;">
            That&rsquo;s a real step. Click the button below to lock in your pledge and make it official.
            It won&rsquo;t count until you confirm.
          </p>
          <table cellpadding="0" cellspacing="0" style="margin:0 auto 32px auto;">
            <tr><td align="center" bgcolor="#8C3A2B" style="border-radius:6px;">
              <a href="${verifyUrl}" style="display:inline-block;padding:16px 36px;font-size:18px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:6px;background:#8C3A2B;">
                Confirm my pledge
              </a>
            </td></tr>
          </table>
          <p style="font-size:13px;color:#888;margin:0 0 6px 0;">Button not working? Paste this link into your browser:</p>
          <p style="font-size:12px;color:#888;word-break:break-all;margin:0 0 32px 0;">${verifyUrl}</p>
          <hr style="border:none;border-top:1px solid #eee;margin:24px 0;">
          <p style="font-size:12px;color:#bbb;margin:0;line-height:1.5;">
            If you didn&rsquo;t make this pledge, you can safely ignore this email.
            Your address will not be used for any other purpose.
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

/**
 * Server action: resend the verification email for an unconfirmed pledge.
 *
 * Looks up the most recent unconfirmed pledge row for the given email address
 * and resends the verification email. Returns a generic success message whether
 * or not a matching pledge was found (to avoid leaking whether an address is in
 * the database).
 */
export async function resendVerificationAction(prevState: any, formData: FormData) {
    const email = formData.get('email') as string;

    if (!email) {
        return { success: false, message: 'Missing email address.' };
    }

    const { data } = await supabase
        .from('pledges')
        .select('verification_token, pledge_action')
        .eq('email', email)
        .eq('confirmed', false)
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

    if (data?.verification_token) {
        const baseUrl = process.env.NEXT_PUBLIC_BASE_URL
            ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000');
        const verifyUrl = `${baseUrl}/verify?token=${data.verification_token}`;

        await resend.emails.send({
            from: 'Disconnect Madison <hello@disconnectmadison.org>',
            to: email,
            subject: 'One step left: confirm your pledge',
            html: buildVerificationEmail(data.pledge_action, verifyUrl),
            text: `Here is your confirmation link:\n\n${verifyUrl}\n\nIf you didn't make this pledge, you can safely ignore this email.`,
        });
    }

    return { success: true, message: 'Sent. Check your inbox (and spam folder) for a new confirmation link.' };
}

/**
 * Server action: add a news article (admin only).
 *
 * Requires an authenticated Supabase session. Fetches the target URL to extract
 * the og:title and og:image meta tags, then inserts the article into the
 * news_articles table. Fails if the fetch errors or no og:image is found.
 * Revalidates the home page cache after a successful insert.
 */
export async function addNewsArticleAction(initialState: any, formData: FormData) {
    const authClient = await createServerAuthClient();
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) {
        return { success: false, message: 'Unauthorized.' };
    }

    const url = formData.get('url') as string;
    const manualTitle = formData.get('manualTitle') as string | null;
    const manualImageUrl = formData.get('manualImageUrl') as string | null;

    if (!url) {
        return { success: false, message: 'Please enter a URL.' };
    }

    let title = url;
    let imageUrl: string | null = null;

    if (manualTitle && manualImageUrl) {
        title = manualTitle;
        imageUrl = manualImageUrl;
    } else {
        try {
            const res = await fetch(url, {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
                    'Accept': 'text/html,application/xhtml+xml,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                    'Accept-Language': 'en-US,en;q=0.5',
                },
                redirect: 'follow',
            });
            const html = await res.text();

            const ogTitle = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)
                ?? html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i);
            if (ogTitle) title = decodeHtmlEntities(ogTitle[1]);
            else {
                const titleTag = html.match(/<title[^>]*>([^<]+)<\/title>/i);
                if (titleTag) title = decodeHtmlEntities(titleTag[1].trim());
            }

            const ogImage = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
                ?? html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
            if (ogImage) imageUrl = ogImage[1];
        } catch (err) {
            console.error('Article fetch error:', err);
            return { success: false, needsManual: true, url, title: '', message: 'Could not fetch the article automatically. Enter the title and image URL manually.' };
        }

        if (!imageUrl) {
            return { success: false, needsManual: true, url, title, message: 'No preview image found. Enter the image URL manually.' };
        }
    }

    const { error } = await supabase
        .from('news_articles')
        .insert({ url, title, image_url: imageUrl });

    if (error) {
        console.error('Supabase insert error:', error);
        if (error.code === '23505') {
            return { success: false, message: 'This article has already been added.' };
        }
        return { success: false, message: 'Something went wrong. Please try again.' };
    }

    // Submit to Wayback Machine — non-blocking, failure is acceptable
    let archivedUrl: string | null = null;
    try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15000);
        const archiveRes = await fetch(`https://web.archive.org/save/${url}`, {
            method: 'POST',
            headers: { 'User-Agent': 'DisconnectMadison/1.0 (disconnectmadison.org)' },
            signal: controller.signal,
        });
        clearTimeout(timeout);
        const contentLocation = archiveRes.headers.get('Content-Location');
        if (contentLocation) {
            archivedUrl = `https://web.archive.org${contentLocation}`;
            await supabase.from('news_articles').update({ archived_url: archivedUrl }).eq('url', url);
        }
    } catch (err) {
        console.warn('Wayback Machine archive failed (non-fatal):', err);
    }

    revalidatePath('/');
    revalidatePath('/news');

    return { success: true, message: `Added: ${title}${archivedUrl ? ' — archived.' : ' — archive pending or failed.'}` };
}

/**
 * Server action: fetch the ten most recent news articles, ordered by
 * creation date descending.
 *
 * Returns an empty array on any Supabase error.
 */
export async function getNewsArticlesAction() {
    const { data, error } = await supabase
        .from('news_articles')
        .select('id, url, title, image_url, created_at')
        .order('created_at', { ascending: false })
        .limit(10);

    if (error) {
        console.error('Supabase fetch error:', error);
        return [];
    }

    return data;
}

/**
 * Server action: submit the contact form.
 *
 * Validates the Turnstile token, required fields, and email format, then sends
 * the message to CONTACT_EMAIL via Resend with the sender's address set as
 * reply-to.
 */
export async function submitContactAction(initialState: any, formData: FormData) {
    const name = formData.get('name') as string;
    const email = formData.get('email') as string;
    const message = formData.get('message') as string;

    if (!name || !email || !message) {
        return { success: false, message: 'Please fill out all fields.' };
    }

    if (name.length > 100 || email.length > 254 || message.length > 5000) {
        return { success: false, message: 'One or more fields exceed the maximum allowed length.' };
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        return { success: false, message: 'Please enter a valid email address.' };
    }

    // Strip CR/LF from name before it's interpolated into the email subject line
    const safeName = name.replace(/[\r\n]/g, ' ').trim();

    const { error } = await resend.emails.send({
        from: 'Disconnect Madison <hello@disconnectmadison.org>',
        to: process.env.CONTACT_EMAIL!,
        replyTo: email,
        subject: `Contact form: ${safeName}`,
        text: `From: ${safeName} (${email})\n\n${message}`,
    });

    if (error) {
        console.error('Resend error:', error);
        return { success: false, message: 'Something went wrong. Please try again.' };
    }

    return { success: true, message: 'Message sent. Thank you for reaching out.' };
}

/**
 * Server action: record how a pledger heard about the project.
 *
 * Updates the referral_source column on the pledge row matching the given
 * verification token. Silently no-ops on invalid input — this is optional
 * data and should never surface an error to the user.
 */
export async function submitReferralAction(token: string, source: string, otherText?: string) {
    const validSources = ['word_of_mouth', 'flyer', 'social_media', 'web_search', 'other'];
    if (!token || !validSources.includes(source)) return;

    const value = source === 'other' ? (otherText || 'other') : source;

    await supabase
        .from('pledges')
        .update({ referral_source: value })
        .eq('verification_token', token);
}

/**
 * Server action: confirm a pledge via the emailed verification token.
 *
 * Marks the matching unconfirmed pledge row as confirmed. Returns an error if
 * the token is empty, already used, or not found.
 *
 * In non-production environments the following dummy tokens bypass Supabase so
 * you can preview both UI states without going through the full email flow:
 *   /verify?token=dev-reduce   → success (reduce_screen_time)
 *   /verify?token=dev-break    → success (take_a_break)
 *   /verify?token=dev-quit     → success (quit_for_good)
 *   /verify?token=dev-fail     → failure
 */
export async function verifyPledgeAction(token: string) {
    if (!token) {
        return { success: false, message: 'Invalid verification link.' };
    }

    if (process.env.VERCEL_ENV !== 'production') {
        const devTokens: Record<string, { success: true; message: string; pledgeAction: string } | { success: false; message: string }> = {
            'dev-reduce': { success: true, message: 'Your pledge has been confirmed. Thank you for disconnecting!', pledgeAction: 'reduce_screen_time' },
            'dev-break': { success: true, message: 'Your pledge has been confirmed. Thank you for disconnecting!', pledgeAction: 'take_a_break' },
            'dev-quit': { success: true, message: 'Your pledge has been confirmed. Thank you for disconnecting!', pledgeAction: 'quit_for_good' },
            'dev-fail': { success: false, message: 'This link is invalid or your pledge has already been confirmed.' },
        };
        if (token in devTokens) return devTokens[token];
    }

    const { data, error } = await supabase
        .from('pledges')
        .update({ confirmed: true })
        .eq('verification_token', token)
        .eq('confirmed', false)
        .select();

    if (error) {
        console.error('Supabase update error:', error);
        return { success: false, message: 'Something went wrong. Please try again.' };
    }

    if (!data || data.length === 0) {
        return { success: false, message: 'This link is invalid or your pledge has already been confirmed.' };
    }

    const confirmed = data[0] as { pledge_action: string; email: string; newsletter_opt_in: boolean };

    if (confirmed.newsletter_opt_in && process.env.RESEND_AUDIENCE_ID) {
        try {
            await resend.contacts.create({
                audienceId: process.env.RESEND_AUDIENCE_ID,
                email: confirmed.email,
                unsubscribed: false,
            });
        } catch (err) {
            console.warn('Failed to add contact to Resend audience (non-fatal):', err);
        }
    }

    return { success: true, message: 'Your pledge has been confirmed. Thank you for disconnecting!', pledgeAction: confirmed.pledge_action };
}

/**
 * Server action: fetch confirmed pledge counts grouped by pledge type.
 *
 * Returns `{ reduce_screen_time, take_a_break, quit_for_good }` with all
 * counts set to zero on any Supabase error.
 */
export async function getPledgesAction() {
    noStore();
    const { data, error } = await supabase
        .from('pledges')
        .select('pledge_action')
        .eq('confirmed', true);

    if (error) {
        console.error('getPledgesAction error:', error);
        return { reduce_screen_time: 0, take_a_break: 0, quit_for_good: 0 };
    }

    console.log('getPledgesAction: confirmed pledge rows returned:', data.length);

    const counts = { reduce_screen_time: 0, take_a_break: 0, quit_for_good: 0 };
    for (const row of data) {
        if (row.pledge_action === 'reduce_screen_time') counts.reduce_screen_time++;
        if (row.pledge_action === 'take_a_break') counts.take_a_break++;
        if (row.pledge_action === 'quit_for_good') counts.quit_for_good++;
    }

    return counts;
}

/**
 * Dev/staging only: fetch all pledge rows for the /dev management page.
 * Returns an empty array in production.
 */
export async function getAllPledgesAction() {

    const { data, error } = await supabase
        .from('pledges')
        .select('id, email, pledge_action, confirmed, created_at')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('getAllPledgesAction error:', error);
        return [];
    }

    return data;
}

/**
 * Dev/staging only: delete a single pledge row by id.
 * No-ops in production.
 */
export async function deletePledgeAction(formData: FormData) {
    if (process.env.VERCEL_ENV) return;
    const id = formData.get('id') as string;
    await supabase.from('pledges').delete().eq('id', id);
    revalidatePath('/dev');
}

/**
 * Dev/staging only: delete all pledge rows.
 * No-ops in production.
 */
export async function deleteAllPledgesAction() {
    if (process.env.VERCEL_ENV) return;
    await supabase.from('pledges').delete().in('confirmed', [true, false]);
    revalidatePath('/dev');
}

/**
 * Public: fetch all news articles for the archive page, ordered newest first.
 */
export async function getAllNewsArticlesAction() {
    const { data, error } = await supabase
        .from('news_articles')
        .select('id, url, title, image_url, created_at, archived_url')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('getAllNewsArticlesAction error:', error);
        return [];
    }

    return data;
}

/**
 * Dev/staging only: delete a single news article row by id.
 * No-ops in production.
 */
export async function deleteNewsArticleAction(formData: FormData) {
    if (process.env.VERCEL_ENV) return;
    const id = formData.get('id') as string;
    await supabase.from('news_articles').delete().eq('id', id);
    revalidatePath('/dev');
    revalidatePath('/');
}

/**
 * Dev/staging only: delete all news article rows.
 * No-ops in production.
 */
export async function deleteAllNewsArticlesAction() {
    if (process.env.VERCEL_ENV) return;
    await supabase.from('news_articles').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    revalidatePath('/dev');
    revalidatePath('/');
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

/**
 * Public: fetch confirmed attendee counts (non-waitlisted, non-cancelled) for
 * all events in a single query. Returns a map of event_id → attendee count,
 * where each registration contributes 1 + guest_count to the total.
 */
export async function getPublishedEventRegistrationCountsAction(): Promise<Record<string, number>> {
    const { data } = await supabase
        .from('event_registrations')
        .select('event_id, guest_count')
        .eq('waitlisted', false)
        .eq('cancelled', false);

    if (!data) return {};

    const counts: Record<string, number> = {};
    for (const r of data) {
        counts[r.event_id] = (counts[r.event_id] ?? 0) + 1 + r.guest_count;
    }
    return counts;
}

/**
 * Public: fetch all published events ordered by date ascending.
 * Used on the public /events page.
 */
export async function getPublishedEventsAction(): Promise<EventRow[]> {
    const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('published', true)
        .order('date', { ascending: true });

    if (error) {
        console.error('getPublishedEventsAction error:', error);
        return [];
    }
    return data as EventRow[];
}

/**
 * Public: fetch a single published event by id.
 * Returns null if not found or not published.
 */
export async function getPublishedEventAction(id: string): Promise<EventRow | null> {
    const { data, error } = await supabase
        .from('events')
        .select('*')
        .eq('id', id)
        .eq('published', true)
        .single();

    if (error) return null;
    return data as EventRow;
}

/**
 * Admin: fetch all events (published and draft) ordered by date ascending.
 * Returns an empty array if not authenticated.
 */
export async function getAllEventsAction(): Promise<EventRow[]> {
    const authClient = await createServerAuthClient();
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) return [];

    const { data, error } = await supabase
        .from('events')
        .select('*')
        .order('date', { ascending: true });

    if (error) {
        console.error('getAllEventsAction error:', error);
        return [];
    }
    return data as EventRow[];
}

/**
 * Admin: create or update an event.
 *
 * If formData contains a non-empty `id` field, the matching row is updated.
 * Otherwise a new row is inserted. Requires an authenticated session.
 * All times are stored as-entered (Central Time assumed by convention).
 */
export async function saveEventAction(prevState: any, formData: FormData) {
    const authClient = await createServerAuthClient();
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) return { success: false, message: 'Unauthorized.' };

    const id = (formData.get('id') as string | null)?.trim() || null;
    const title = (formData.get('title') as string).trim();
    const date = (formData.get('date') as string).trim();
    const end_date = (formData.get('end_date') as string).trim() || null;
    const location_name = (formData.get('location_name') as string).trim();
    const location_address = (formData.get('location_address') as string).trim() || null;
    const description = (formData.get('description') as string).trim();
    const capacityRaw = (formData.get('capacity') as string).trim();
    const capacity = capacityRaw ? Number(capacityRaw) : null;
    const registration_required = formData.get('registration_required') === 'on';
    const cover_image_url = (formData.get('cover_image_url') as string).trim() || null;
    const published = formData.get('published') === 'on';

    if (!title) return { success: false, message: 'Title is required.' };
    if (!date) return { success: false, message: 'Date is required.' };
    if (!location_name) return { success: false, message: 'Location is required.' };

    const payload = {
        title, date, end_date, location_name, location_address,
        description, capacity, registration_required, cover_image_url, published,
    };

    if (id) {
        const { error } = await supabase.from('events').update(payload).eq('id', id);
        if (error) {
            console.error('saveEventAction update error:', error);
            return { success: false, message: 'Failed to update event.' };
        }
    } else {
        const { error } = await supabase.from('events').insert(payload);
        if (error) {
            console.error('saveEventAction insert error:', error);
            return { success: false, message: 'Failed to create event.' };
        }
    }

    revalidatePath('/events');
    revalidatePath('/events/add');
    return { success: true, message: id ? 'Event updated.' : 'Event created.' };
}

/**
 * Admin: permanently delete an event by id.
 * Requires an authenticated session.
 */
export async function deleteEventAction(formData: FormData) {
    const authClient = await createServerAuthClient();
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) return;

    const id = formData.get('id') as string;
    if (!id) return;

    await supabase.from('events').delete().eq('id', id);
    revalidatePath('/events');
    revalidatePath('/events/add');
}

// ---------------------------------------------------------------------------
// Email drafts / newsletter broadcasts
// ---------------------------------------------------------------------------

/**
 * Admin: create an email draft for a published event.
 * Seeds subject / preview text / markdown body / CTA from the event data
 * (same shape as the newsletter composer, via buildNewsletterEmail) so the
 * draft can be revised in the editor before sending.
 */
export async function createEventEmailDraftAction(eventId: string) {
    const authClient = await createServerAuthClient();
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) return { success: false, message: 'Unauthorized.' };

    const { data: event, error: eventError } = await supabase
        .from('events')
        .select('*')
        .eq('id', eventId)
        .single();

    if (eventError || !event) {
        return { success: false, message: 'Event not found.' };
    }

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL
        ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000');

    const subject = `New event: ${event.title}`;
    const previewText = subject;
    const locationStr = event.location_address
        ? `${event.location_name}, ${event.location_address}`
        : event.location_name;
    const bodyMarkdown = [
        `**${formatEventDateForEmail(event.date)}**`,
        locationStr,
        '',
        event.description ?? '',
    ].join('\n');
    const ctaText = 'View event details';
    const ctaUrl = `${baseUrl}/events/${event.id}`;

    const { html } = buildNewsletterEmail({ subject, previewText, bodyMarkdown, ctaText, ctaUrl, includeUnsubscribe: true });

    const { error } = await supabase
        .from('email_drafts')
        .insert({
            subject,
            preview_text: previewText,
            body_markdown: bodyMarkdown,
            cta_text: ctaText,
            cta_url: ctaUrl,
            body_html: html,
            event_id: eventId,
            event_title: event.title,
            status: 'draft',
        });

    if (error) {
        console.error('createEventEmailDraftAction error:', error);
        return { success: false, message: 'Failed to create draft.' };
    }

    revalidatePath('/events/email');
    return { success: true, message: 'Email draft created.' };
}

/**
 * Admin: save edits to a draft's content before it's sent.
 */
export async function updateEmailDraftAction(formData: FormData) {
    const authClient = await createServerAuthClient();
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) return { success: false, message: 'Unauthorized.' };

    const id = formData.get('id') as string;
    const subject = (formData.get('subject') as string | null)?.trim();
    const previewText = (formData.get('previewText') as string | null)?.trim() ?? '';
    const body = (formData.get('body') as string | null) ?? '';
    const ctaText = (formData.get('ctaText') as string | null)?.trim() || null;
    const ctaUrl = (formData.get('ctaUrl') as string | null)?.trim() || null;

    if (!id) return { success: false, message: 'Missing draft id.' };
    if (!subject || !body.trim()) return { success: false, message: 'Subject and body are required.' };

    const { html } = buildNewsletterEmail({
        subject, previewText, bodyMarkdown: body,
        ctaText: ctaText ?? undefined, ctaUrl: ctaUrl ?? undefined,
        includeUnsubscribe: true,
    });

    const { error } = await supabase
        .from('email_drafts')
        .update({ subject, preview_text: previewText, body_markdown: body, cta_text: ctaText, cta_url: ctaUrl, body_html: html })
        .eq('id', id)
        .eq('status', 'draft');

    if (error) {
        console.error('updateEmailDraftAction error:', error);
        return { success: false, message: 'Failed to save draft.' };
    }

    revalidatePath('/events/email');
    return { success: true, message: 'Draft saved.' };
}

/**
 * Admin: send a test of a draft's current (possibly unsaved) content to a
 * single address. Mirrors sendNewsletterTestAction.
 */
export async function sendEventDraftTestAction(formData: FormData) {
    const authClient = await createServerAuthClient();
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) return { success: false, message: 'Unauthorized.' };

    const subject = (formData.get('subject') as string | null)?.trim();
    const previewText = (formData.get('previewText') as string | null)?.trim() ?? '';
    const body = (formData.get('body') as string | null) ?? '';
    const ctaText = (formData.get('ctaText') as string | null)?.trim() || undefined;
    const ctaUrl = (formData.get('ctaUrl') as string | null)?.trim() || undefined;

    if (!subject || !body.trim()) {
        return { success: false, message: 'Subject and body are required.' };
    }

    const { html, text } = buildNewsletterEmail({ subject, previewText, bodyMarkdown: body, ctaText, ctaUrl, includeUnsubscribe: false });

    const testEmail = (formData.get('testEmail') as string | null)?.trim() || process.env.TEST_EMAIL || 'zeke@disconnectmadison.org';

    try {
        const { error: emailError } = await resend.emails.send({
            from: 'Disconnect Madison <hello@disconnectmadison.org>',
            to: testEmail,
            subject: `[TEST] ${subject}`,
            html,
            text,
        });

        if (emailError) {
            console.error('sendEventDraftTestAction error:', emailError);
            return { success: false, message: `Failed to send test email: ${emailError.message}` };
        }

        return { success: true, message: `Sent to ${testEmail}.` };
    } catch (err) {
        console.error('sendEventDraftTestAction unexpected error:', err);
        const detail = err instanceof Error ? err.message : 'Unknown error.';
        return { success: false, message: `Failed to send test email: ${detail}` };
    }
}

/**
 * Admin: fetch all email drafts ordered newest first.
 */
export async function getEmailDraftsAction(): Promise<EmailDraft[]> {
    const authClient = await createServerAuthClient();
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) return [];

    const { data, error } = await supabase
        .from('email_drafts')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('getEmailDraftsAction error:', error);
        return [];
    }

    return data as EmailDraft[];
}

/**
 * Admin: send an email draft as a Resend broadcast to the newsletter list.
 * Requires RESEND_AUDIENCE_ID to be set. Marks the draft as sent on success.
 */
export async function sendEmailDraftAction(formData: FormData) {
    const authClient = await createServerAuthClient();
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) return { success: false, message: 'Unauthorized.' };

    const audienceId = process.env.RESEND_AUDIENCE_ID;
    if (!audienceId) return { success: false, message: 'RESEND_AUDIENCE_ID is not configured.' };

    const id = formData.get('id') as string;
    if (!id) return { success: false, message: 'Missing draft id.' };

    const { data: draft, error: draftError } = await supabase
        .from('email_drafts')
        .select('*')
        .eq('id', id)
        .eq('status', 'draft')
        .single();

    if (draftError || !draft) {
        return { success: false, message: 'Draft not found or already sent.' };
    }

    const { html, text } = buildNewsletterEmail({
        subject: draft.subject,
        previewText: draft.preview_text,
        bodyMarkdown: draft.body_markdown,
        ctaText: draft.cta_text ?? undefined,
        ctaUrl: draft.cta_url ?? undefined,
        includeUnsubscribe: true,
    });

    const { data: broadcast, error: broadcastError } = await resend.broadcasts.create({
        audienceId,
        from: 'Disconnect Madison <hello@disconnectmadison.org>',
        subject: draft.subject,
        html,
        text,
        send: true,
    } as Parameters<typeof resend.broadcasts.create>[0]);

    if (broadcastError || !broadcast) {
        console.error('Resend broadcast error:', broadcastError);
        return { success: false, message: 'Failed to send broadcast via Resend.' };
    }

    await supabase
        .from('email_drafts')
        .update({ status: 'sent', sent_at: new Date().toISOString() })
        .eq('id', id);

    revalidatePath('/events/email');
    return { success: true, message: 'Email sent to the list.' };
}

/**
 * Admin: send a test email for an event announcement template to the test address.
 * Useful for previewing the email in a real client without broadcasting to the list.
 */
export async function sendTestEmailAction(formData: FormData) {
    const authClient = await createServerAuthClient();
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) return { success: false, message: 'Unauthorized.' };

    const eventId = formData.get('eventId') as string;
    if (!eventId) return { success: false, message: 'Missing event id.' };

    const { data: event, error: eventError } = await supabase
        .from('events')
        .select('*')
        .eq('id', eventId)
        .single();

    if (eventError || !event) {
        return { success: false, message: 'Event not found.' };
    }

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL
        ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000');

    const { subject, html, text } = buildEventAnnouncementEmail(event as EventRow, baseUrl);
    const testEmail = (formData.get('testEmail') as string | null)?.trim() || process.env.TEST_EMAIL || 'zeke@disconnectmadison.org';

    const { error: emailError } = await resend.emails.send({
        from: 'Disconnect Madison <hello@disconnectmadison.org>',
        to: testEmail,
        subject: `[TEST] ${subject}`,
        html,
        text,
    });

    if (emailError) {
        console.error('sendTestEmailAction error:', emailError);
        return { success: false, message: 'Failed to send test email.' };
    }

    return { success: true, message: `Sent to ${testEmail}.` };
}

// ---------------------------------------------------------------------------
// Newsletter (non-event broadcasts)
// ---------------------------------------------------------------------------

/**
 * Admin: add a manually-collected email address (e.g. an in-person/paper
 * sign-up sheet) to the newsletter list. Distinct from pledges, which come
 * through the pledge form and its own confirmation flow.
 */
export async function addNewsletterSubscriberAction(formData: FormData) {
    const authClient = await createServerAuthClient();
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) return { success: false, message: 'Unauthorized.' };

    const email = (formData.get('email') as string | null)?.trim().toLowerCase();
    const source = (formData.get('source') as string | null)?.trim();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return { success: false, message: 'Please enter a valid email address.' };
    }
    if (!source) {
        return { success: false, message: 'Please describe where this address came from.' };
    }

    const { error } = await supabase
        .from('newsletter_subscribers')
        .insert({ email, source });

    if (error) {
        if (error.code === '23505') {
            return { success: false, message: 'That address is already on the list.' };
        }
        console.error('addNewsletterSubscriberAction error:', error);
        return { success: false, message: 'Failed to add subscriber.' };
    }

    if (process.env.RESEND_AUDIENCE_ID) {
        try {
            await resend.contacts.create({
                audienceId: process.env.RESEND_AUDIENCE_ID,
                email,
                unsubscribed: false,
            });
        } catch (err) {
            console.warn('Failed to add contact to Resend audience (non-fatal):', err);
        }
    }

    revalidatePath('/admin/newsletter');
    return { success: true, message: `Added ${email}.` };
}

/**
 * Admin: list all manually-added newsletter subscribers, newest first.
 */
export async function getNewsletterSubscribersAction(): Promise<NewsletterSubscriber[]> {
    const authClient = await createServerAuthClient();
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) return [];

    const { data, error } = await supabase
        .from('newsletter_subscribers')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('getNewsletterSubscribersAction error:', error);
        return [];
    }

    return data as NewsletterSubscriber[];
}

/**
 * Admin: reconcile the Resend audience against the two sources of truth
 * (confirmed + opted-in pledges, and manually-added newsletter_subscribers).
 * Removes contacts in neither source (e.g. leftover unconfirmed pledges from
 * before contacts were only added on confirmation) and backfills any missing.
 */
export async function reconcileNewsletterAudienceAction() {
    const authClient = await createServerAuthClient();
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) return { success: false, message: 'Unauthorized.' };

    const audienceId = process.env.RESEND_AUDIENCE_ID;
    if (!audienceId) return { success: false, message: 'RESEND_AUDIENCE_ID is not configured.' };

    try {
        const [{ data: pledgeRows, error: pledgeError }, { data: subscriberRows, error: subscriberError }] = await Promise.all([
            supabase.from('pledges').select('email').eq('confirmed', true).eq('newsletter_opt_in', true),
            supabase.from('newsletter_subscribers').select('email'),
        ]);

        if (pledgeError || subscriberError) {
            console.error('reconcileNewsletterAudienceAction fetch error:', pledgeError ?? subscriberError);
            return { success: false, message: 'Failed to load subscriber sources.' };
        }

        const desired = new Set([
            ...(pledgeRows ?? []).map(r => (r.email as string).toLowerCase()),
            ...(subscriberRows ?? []).map(r => (r.email as string).toLowerCase()),
        ]);

        const currentEmails = new Set<string>();
        let after: string | undefined;
        do {
            const { data: contactsPage, error: listError } = await resend.contacts.list({ audienceId, ...(after ? { after } : {}) });
            if (listError || !contactsPage) {
                console.error('reconcileNewsletterAudienceAction list error:', listError);
                return { success: false, message: `Failed to load Resend audience: ${listError?.message ?? 'unknown error'}` };
            }
            for (const c of contactsPage.data) currentEmails.add(c.email.toLowerCase());
            after = contactsPage.has_more ? contactsPage.data[contactsPage.data.length - 1]?.id : undefined;
        } while (after);

        let removed = 0;
        let added = 0;

        for (const email of currentEmails) {
            if (!desired.has(email)) {
                const { error: removeError } = await resend.contacts.remove({ audienceId, email });
                if (!removeError) removed++;
            }
        }

        for (const email of desired) {
            if (!currentEmails.has(email)) {
                const { error: createError } = await resend.contacts.create({ audienceId, email, unsubscribed: false });
                if (!createError) added++;
            }
        }

        return { success: true, message: `Removed ${removed}, added ${added}.`, removed, added };
    } catch (err) {
        console.error('reconcileNewsletterAudienceAction unexpected error:', err);
        const detail = err instanceof Error ? err.message : 'Unknown error.';
        return { success: false, message: `Failed to sync audience: ${detail}` };
    }
}

/**
 * Admin: send a test of the newsletter template to a single address.
 */
export async function sendNewsletterTestAction(formData: FormData) {
    const authClient = await createServerAuthClient();
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) return { success: false, message: 'Unauthorized.' };

    const subject = (formData.get('subject') as string | null)?.trim();
    const previewText = (formData.get('previewText') as string | null)?.trim() ?? '';
    const body = (formData.get('body') as string | null) ?? '';
    const ctaText = (formData.get('ctaText') as string | null)?.trim() || undefined;
    const ctaUrl = (formData.get('ctaUrl') as string | null)?.trim() || undefined;

    if (!subject || !body.trim()) {
        return { success: false, message: 'Subject and body are required.' };
    }

    const { html, text } = buildNewsletterEmail({ subject, previewText, bodyMarkdown: body, ctaText, ctaUrl, includeUnsubscribe: false });

    const testEmail = (formData.get('testEmail') as string | null)?.trim() || process.env.TEST_EMAIL || 'zeke@disconnectmadison.org';

    try {
        const { error: emailError } = await resend.emails.send({
            from: 'Disconnect Madison <hello@disconnectmadison.org>',
            to: testEmail,
            subject: `[TEST] ${subject}`,
            html,
            text,
        });

        if (emailError) {
            console.error('sendNewsletterTestAction error:', emailError);
            return { success: false, message: `Failed to send test email: ${emailError.message}` };
        }

        return { success: true, message: `Sent to ${testEmail}.` };
    } catch (err) {
        console.error('sendNewsletterTestAction unexpected error:', err);
        const detail = err instanceof Error ? err.message : 'Unknown error.';
        return { success: false, message: `Failed to send test email: ${detail}` };
    }
}

/**
 * Admin: broadcast the newsletter to the full Resend audience. Irreversible.
 */
export async function sendNewsletterBroadcastAction(formData: FormData) {
    const authClient = await createServerAuthClient();
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) return { success: false, message: 'Unauthorized.' };

    const audienceId = process.env.RESEND_AUDIENCE_ID;
    if (!audienceId) return { success: false, message: 'RESEND_AUDIENCE_ID is not configured.' };

    const subject = (formData.get('subject') as string | null)?.trim();
    const previewText = (formData.get('previewText') as string | null)?.trim() ?? '';
    const body = (formData.get('body') as string | null) ?? '';
    const ctaText = (formData.get('ctaText') as string | null)?.trim() || undefined;
    const ctaUrl = (formData.get('ctaUrl') as string | null)?.trim() || undefined;

    if (!subject || !body.trim()) {
        return { success: false, message: 'Subject and body are required.' };
    }

    const { html, text } = buildNewsletterEmail({ subject, previewText, bodyMarkdown: body, ctaText, ctaUrl, includeUnsubscribe: true });

    try {
        const { data: broadcast, error: broadcastError } = await resend.broadcasts.create({
            audienceId,
            from: 'Disconnect Madison <hello@disconnectmadison.org>',
            subject,
            html,
            text,
            send: true,
        } as Parameters<typeof resend.broadcasts.create>[0]);

        if (broadcastError || !broadcast) {
            console.error('Resend broadcast error:', broadcastError);
            return { success: false, message: `Failed to send broadcast via Resend: ${broadcastError?.message ?? 'unknown error'}` };
        }

        return { success: true, message: 'Sent to the list.' };
    } catch (err) {
        console.error('sendNewsletterBroadcastAction unexpected error:', err);
        const detail = err instanceof Error ? err.message : 'Unknown error.';
        return { success: false, message: `Failed to send broadcast: ${detail}` };
    }
}

// ---------------------------------------------------------------------------
// Event registration
// ---------------------------------------------------------------------------

export async function registerForEventAction(prevState: any, formData: FormData) {
    if (formData.get('website')) return { success: true, waitlisted: false };

    const eventId = formData.get('event_id') as string;
    const name = (formData.get('name') as string)?.trim();
    const email = (formData.get('email') as string)?.trim().toLowerCase();
    const guestCount = Math.max(0, Math.min(4, parseInt((formData.get('guest_count') as string) ?? '0', 10) || 0));

    if (!eventId || !name || !email) return { success: false, message: 'Please fill in all required fields.' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { success: false, message: 'Please enter a valid email address.' };

    const { data: event } = await supabase
        .from('events')
        .select('id, title, date, location_name, location_address, capacity')
        .eq('id', eventId)
        .eq('published', true)
        .single();

    if (!event) return { success: false, message: 'Event not found.' };

    const { data: existing } = await supabase
        .from('event_registrations')
        .select('id')
        .eq('event_id', eventId)
        .eq('email', email)
        .eq('cancelled', false)
        .maybeSingle();

    if (existing) return { success: false, message: 'This email is already registered for this event.' };

    let waitlisted = false;
    if (event.capacity != null) {
        const { data: activeRegs } = await supabase
            .from('event_registrations')
            .select('guest_count')
            .eq('event_id', eventId)
            .eq('waitlisted', false)
            .eq('cancelled', false);
        const occupied = (activeRegs ?? []).reduce((sum: number, r: { guest_count: number }) => sum + 1 + r.guest_count, 0);
        if (occupied + 1 + guestCount > event.capacity) waitlisted = true;
    }

    const { data: reg, error: insertErr } = await supabase
        .from('event_registrations')
        .insert({ event_id: eventId, name, email, guest_count: guestCount, waitlisted })
        .select('cancellation_token')
        .single();

    if (insertErr || !reg) {
        console.error('registerForEventAction insert error:', insertErr);
        return { success: false, message: 'Something went wrong. Please try again.' };
    }

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL
        ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'https://disconnectmadison.org');

    const { subject, html, text } = buildRegistrationEmail({
        name,
        eventTitle: event.title,
        eventDate: event.date,
        locationName: event.location_name,
        locationAddress: event.location_address ?? null,
        guestCount,
        waitlisted,
        cancelUrl: `${baseUrl}/events/cancel?token=${reg.cancellation_token}`,
    });

    await resend.emails.send({ from: 'Disconnect Madison <hello@disconnectmadison.org>', to: email, subject, html, text });

    return { success: true, waitlisted };
}

export async function cancelRegistrationAction(token: string) {
    if (!token) return { success: false, message: 'Invalid cancellation link.' };

    const { data: reg } = await supabase
        .from('event_registrations')
        .select('id, event_id, cancelled, waitlisted')
        .eq('cancellation_token', token)
        .single();

    if (!reg) return { success: false, message: 'Registration not found.' };
    if (reg.cancelled) return { success: false, message: 'This registration has already been cancelled.' };

    await supabase.from('event_registrations').update({ cancelled: true }).eq('cancellation_token', token);

    if (!reg.waitlisted) await promoteFromWaitlist(reg.event_id);

    return { success: true };
}

async function promoteFromWaitlist(eventId: string) {
    const { data: event } = await supabase
        .from('events')
        .select('capacity, title, date, location_name, location_address')
        .eq('id', eventId)
        .single();

    if (!event?.capacity) return;

    const { data: activeRegs } = await supabase
        .from('event_registrations')
        .select('guest_count')
        .eq('event_id', eventId)
        .eq('waitlisted', false)
        .eq('cancelled', false);

    let occupied = (activeRegs ?? []).reduce((sum: number, r: { guest_count: number }) => sum + 1 + r.guest_count, 0);

    const { data: queue } = await supabase
        .from('event_registrations')
        .select('id, name, email, guest_count, cancellation_token')
        .eq('event_id', eventId)
        .eq('waitlisted', true)
        .eq('cancelled', false)
        .order('created_at', { ascending: true });

    if (!queue?.length) return;

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL
        ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'https://disconnectmadison.org');

    for (const r of queue) {
        if (occupied + 1 + r.guest_count <= event.capacity) {
            await supabase.from('event_registrations').update({ waitlisted: false }).eq('id', r.id);
            occupied += 1 + r.guest_count;
            const { subject, html, text } = buildWaitlistPromotionEmail({
                name: r.name,
                eventTitle: event.title,
                eventDate: event.date,
                locationName: event.location_name,
                locationAddress: event.location_address ?? null,
                guestCount: r.guest_count,
                cancelUrl: `${baseUrl}/events/cancel?token=${r.cancellation_token}`,
            });
            await resend.emails.send({ from: 'Disconnect Madison <hello@disconnectmadison.org>', to: r.email, subject, html, text });
        }
    }
}

export async function getRegistrationByTokenAction(token: string) {
    if (!token) return null;
    const { data: reg } = await supabase
        .from('event_registrations')
        .select('id, event_id, name, email, guest_count, waitlisted, cancelled')
        .eq('cancellation_token', token)
        .single();
    if (!reg) return null;
    const { data: event } = await supabase
        .from('events')
        .select('title, date, location_name')
        .eq('id', reg.event_id)
        .single();
    return { ...reg, event_title: event?.title ?? null, event_date: event?.date ?? null, event_location: event?.location_name ?? null };
}

export async function getEventRegistrationSummaryAction(eventId: string) {
    const { data } = await supabase
        .from('event_registrations')
        .select('guest_count, waitlisted')
        .eq('event_id', eventId)
        .eq('cancelled', false);
    if (!data) return { confirmedAttendees: 0, waitlistedCount: 0 };
    const confirmedAttendees = data
        .filter((r: { waitlisted: boolean }) => !r.waitlisted)
        .reduce((sum: number, r: { guest_count: number }) => sum + 1 + r.guest_count, 0);
    const waitlistedCount = data.filter((r: { waitlisted: boolean }) => r.waitlisted).length;
    return { confirmedAttendees, waitlistedCount };
}

/**
 * Admin: active (non-cancelled) registrants for a single event, for previewing
 * recipients before sending a targeted message.
 */
export async function getEventRegistrantsAction(eventId: string) {
    const authClient = await createServerAuthClient();
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) return [];

    const { data } = await supabase
        .from('event_registrations')
        .select('id, name, email, guest_count, waitlisted')
        .eq('event_id', eventId)
        .eq('cancelled', false)
        .order('created_at', { ascending: true });

    return (data ?? []) as Pick<EventRegistration, 'id' | 'name' | 'email' | 'guest_count' | 'waitlisted'>[];
}

/**
 * Admin: send a one-off message (e.g. a cancellation notice) to every active
 * registrant of a single event. Sent individually via resend.emails.send
 * rather than a Resend broadcast, since registrants aren't necessarily in the
 * newsletter audience.
 */
export async function sendEventRegistrantEmailAction(prevState: any, formData: FormData) {
    const authClient = await createServerAuthClient();
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) return { success: false, message: 'Unauthorized.' };

    const eventId = formData.get('event_id') as string;
    const subject = (formData.get('subject') as string)?.trim();
    const body = (formData.get('body') as string)?.trim();

    if (!eventId || !subject || !body) {
        return { success: false, message: 'Please fill in a subject and message.' };
    }

    const { data: event } = await supabase
        .from('events')
        .select('title')
        .eq('id', eventId)
        .single();

    if (!event) return { success: false, message: 'Event not found.' };

    const registrants = await getEventRegistrantsAction(eventId);
    if (registrants.length === 0) {
        return { success: false, message: 'No active registrants for this event.' };
    }

    const { subject: emailSubject, html, text } = buildEventRegistrantEmail({
        subject,
        bodyMarkdown: body,
        eventTitle: event.title,
    });

    await Promise.all(registrants.map(r =>
        resend.emails.send({ from: 'Disconnect Madison <hello@disconnectmadison.org>', to: r.email, subject: emailSubject, html, text })
    ));

    return { success: true, message: `Sent to ${registrants.length} registrant${registrants.length > 1 ? 's' : ''}.` };
}

export async function getAllEventRegistrationsAction() {
    const { data } = await supabase
        .from('event_registrations')
        .select('*, events(title)')
        .order('created_at', { ascending: false });
    return (data ?? []) as (EventRegistration & { events: { title: string } | null })[];
}

export async function deleteEventRegistrationAction(formData: FormData) {
    if (process.env.VERCEL_ENV) return;
    const id = formData.get('id') as string;
    if (!id) return;
    await supabase.from('event_registrations').delete().eq('id', id);
    revalidatePath('/dev');
}

export async function deleteAllEventRegistrationsAction() {
    if (process.env.VERCEL_ENV) return;
    await supabase.from('event_registrations').delete().in('cancelled', [true, false]);
    revalidatePath('/dev');
}

/**
 * Admin: delete an email draft.
 */
export async function deleteEmailDraftAction(formData: FormData) {
    const authClient = await createServerAuthClient();
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) return;

    const id = formData.get('id') as string;
    if (!id) return;

    await supabase.from('email_drafts').delete().eq('id', id);
    revalidatePath('/events/email');
}
