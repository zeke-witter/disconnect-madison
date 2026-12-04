import { describe, it, expect, vi, beforeEach } from 'vitest';

// ─── Hoisted mocks (must run before vi.mock factories) ───────────────────────

const { mockBuilder, mockResendSend, mockResendContactsCreate, mockResendContactsList, mockResendContactsRemove, mockGetUser } = vi.hoisted(() => {
    // Chainable Supabase query builder.
    // All methods return `b` itself so chains work.
    // insert() and limit() are terminal and return Promises.
    // b is also thenable so that `await b.eq(...)` resolves correctly.
    const b: Record<string, ReturnType<typeof vi.fn>> = {};
    b.from   = vi.fn().mockReturnValue(b);
    b.select = vi.fn().mockReturnValue(b);
    b.update = vi.fn().mockReturnValue(b);
    b.delete = vi.fn().mockReturnValue(b);
    b.eq     = vi.fn().mockReturnValue(b);
    b.order  = vi.fn().mockReturnValue(b);
    b.insert = vi.fn().mockResolvedValue({ data: null, error: null });
    b.limit  = vi.fn().mockResolvedValue({ data: [], error: null });
    // Thenable: allows `await b` (i.e. when the last chain method returns b)
    b.then   = vi.fn().mockImplementation(
        (resolve: (val: unknown) => void) =>
            Promise.resolve({ data: null, error: null }).then(resolve),
    );

    const mockResendSend = vi.fn().mockResolvedValue({ data: {}, error: null });
    const mockResendContactsCreate = vi.fn().mockResolvedValue({ data: {}, error: null });
    const mockResendContactsList = vi.fn().mockResolvedValue({ data: { data: [] }, error: null });
    const mockResendContactsRemove = vi.fn().mockResolvedValue({ data: {}, error: null });

    const mockGetUser = vi.fn().mockResolvedValue({ data: { user: null } });

    return { mockBuilder: b, mockResendSend, mockResendContactsCreate, mockResendContactsList, mockResendContactsRemove, mockGetUser };
});

// ─── Module mocks ─────────────────────────────────────────────────────────────

vi.mock('@/lib/supabase', () => ({ supabase: mockBuilder }));

type MockResend = {
    emails: { send: typeof mockResendSend };
    contacts: {
        create: typeof mockResendContactsCreate;
        list: typeof mockResendContactsList;
        remove: typeof mockResendContactsRemove;
    };
};

vi.mock('resend', () => ({
    // Must be a regular function (not arrow) so `new Resend()` works
    Resend: function (this: MockResend) {
        this.emails = { send: mockResendSend };
        this.contacts = { create: mockResendContactsCreate, list: mockResendContactsList, remove: mockResendContactsRemove };
    },
}));

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));

vi.mock('@/lib/supabase-auth', () => ({
    createServerAuthClient: vi.fn().mockResolvedValue({
        auth: { getUser: mockGetUser },
    }),
}));

// ─── Imports (after mocks) ────────────────────────────────────────────────────

import {
    subscribeToNewsletterAction,
    submitContactAction,
    addNewsArticleAction,
    getNewsArticlesAction,
    reconcileNewsletterAudienceAction,
} from '@/lib/actions';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeFormData(fields: Record<string, string>): FormData {
    const fd = new FormData();
    for (const [key, value] of Object.entries(fields)) fd.append(key, value);
    return fd;
}

const VALID_CONTACT_FIELDS = {
    name: 'Alice',
    email: 'alice@example.com',
    message: 'Hello there',
};

beforeEach(() => {
    vi.clearAllMocks();

    // Re-apply default chaining after clearAllMocks (clears call history only,
    // but re-apply mockReturnValue to be safe after any mockReturnValueOnce calls)
    mockBuilder.from.mockReturnValue(mockBuilder);
    mockBuilder.select.mockReturnValue(mockBuilder);
    mockBuilder.update.mockReturnValue(mockBuilder);
    mockBuilder.delete.mockReturnValue(mockBuilder);
    mockBuilder.eq.mockReturnValue(mockBuilder);
    mockBuilder.order.mockReturnValue(mockBuilder);
    mockBuilder.insert.mockResolvedValue({ data: null, error: null });
    mockBuilder.limit.mockResolvedValue({ data: [], error: null });
    mockBuilder.then.mockImplementation(
        (resolve: (val: unknown) => void) =>
            Promise.resolve({ data: null, error: null }).then(resolve),
    );

    mockResendSend.mockResolvedValue({ data: {}, error: null });

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
        json: () => Promise.resolve({ success: true }),
        text: () => Promise.resolve(''),
    }));
});

// ─── subscribeToNewsletterAction ──────────────────────────────────────────────

describe('subscribeToNewsletterAction', () => {
    it('returns fake success when the honeypot is filled, without touching Supabase or Resend', async () => {
        const fd = makeFormData({ website: 'http://bot.example.com', email: 'bot@example.com' });
        const result = await subscribeToNewsletterAction({}, fd);
        expect(result.success).toBe(true);
        expect(mockBuilder.insert).not.toHaveBeenCalled();
        expect(mockResendContactsCreate).not.toHaveBeenCalled();
        expect(mockResendSend).not.toHaveBeenCalled();
    });

    it('rejects a missing email', async () => {
        const result = await subscribeToNewsletterAction({}, makeFormData({}));
        expect(result).toEqual({ success: false, message: 'Please enter a valid email address.' });
        expect(mockBuilder.insert).not.toHaveBeenCalled();
    });

    it('rejects an invalid email', async () => {
        const result = await subscribeToNewsletterAction({}, makeFormData({ email: 'not-an-email' }));
        expect(result.success).toBe(false);
        expect(mockBuilder.insert).not.toHaveBeenCalled();
    });

    it('trims and lowercases the email and stores a valid source', async () => {
        await subscribeToNewsletterAction({}, makeFormData({ email: '  Person@Example.COM ', source: 'events-page' }));
        expect(mockBuilder.from).toHaveBeenCalledWith('newsletter_subscribers');
        expect(mockBuilder.insert).toHaveBeenCalledWith({ email: 'person@example.com', source: 'events-page' });
    });

    it.each([
        ['missing', undefined],
        ['uppercase', 'Footer'],
        ['spaces', 'join page'],
        ['markup', '<script>'],
        ['too long', 'a'.repeat(41)],
    ])('falls back to source "website" when the source is %s', async (_label, source) => {
        const fields: Record<string, string> = { email: 'person@example.com' };
        if (source !== undefined) fields.source = source;
        await subscribeToNewsletterAction({}, makeFormData(fields));
        expect(mockBuilder.insert).toHaveBeenCalledWith({ email: 'person@example.com', source: 'website' });
    });

    it('adds a new subscriber to the Resend audience and sends one welcome email', async () => {
        const result = await subscribeToNewsletterAction({}, makeFormData({ email: 'new@example.com', source: 'join-page' }));
        expect(result).toEqual({ success: true, message: "You're on the list." });
        expect(mockResendContactsCreate).toHaveBeenCalledWith({ audienceId: 'test-audience-id', email: 'new@example.com', unsubscribed: false });
        expect(mockResendSend).toHaveBeenCalledTimes(1);
        const sent = mockResendSend.mock.calls[0][0];
        expect(sent.to).toBe('new@example.com');
        expect(sent.replyTo).toBe('contact@example.com');
        expect(sent.html).not.toContain('RESEND_UNSUBSCRIBE_URL');
        expect(sent.text).not.toContain('RESEND_UNSUBSCRIBE_URL');
        // Plain-text part has real apostrophes, not HTML entities
        expect(sent.text).toContain("You're on the Disconnect Madison mailing list");
        expect(sent.text).not.toMatch(/&#0?39;/);
    });

    it('treats a duplicate (23505) as success but skips Resend and the welcome email', async () => {
        mockBuilder.insert.mockResolvedValueOnce({ data: null, error: { code: '23505', message: 'duplicate' } });
        const result = await subscribeToNewsletterAction({}, makeFormData({ email: 'existing@example.com' }));
        expect(result).toEqual({ success: true, message: "You're on the list." });
        expect(mockResendContactsCreate).not.toHaveBeenCalled();
        expect(mockResendSend).not.toHaveBeenCalled();
    });

    it('returns an error on any other Supabase failure', async () => {
        mockBuilder.insert.mockResolvedValueOnce({ data: null, error: { code: '500', message: 'boom' } });
        const result = await subscribeToNewsletterAction({}, makeFormData({ email: 'person@example.com' }));
        expect(result.success).toBe(false);
        expect(mockResendContactsCreate).not.toHaveBeenCalled();
        expect(mockResendSend).not.toHaveBeenCalled();
    });

    it('still succeeds when Resend fails (audience add and welcome email are non-fatal)', async () => {
        mockResendContactsCreate.mockRejectedValueOnce(new Error('resend down'));
        mockResendSend.mockRejectedValueOnce(new Error('resend down'));
        const result = await subscribeToNewsletterAction({}, makeFormData({ email: 'person@example.com' }));
        expect(result.success).toBe(true);
    });
});

// ─── submitContactAction ──────────────────────────────────────────────────────

describe('submitContactAction', () => {
    it('returns error when required fields are missing', async () => {
        const fd = makeFormData({ name: 'Alice' });
        const result = await submitContactAction({}, fd);
        expect(result).toEqual({ success: false, message: 'Please fill out all fields.' });
    });

    it('returns error when email is invalid', async () => {
        const fd = makeFormData({ ...VALID_CONTACT_FIELDS, email: 'bad-email' });
        const result = await submitContactAction({}, fd);
        expect(result).toEqual({ success: false, message: 'Please enter a valid email address.' });
    });

    it('returns error when Resend fails', async () => {
        mockResendSend.mockResolvedValueOnce({ data: null, error: { message: 'API error' } });
        const fd = makeFormData(VALID_CONTACT_FIELDS);
        const result = await submitContactAction({}, fd);
        expect(result).toEqual({ success: false, message: 'Something went wrong. Please try again.' });
    });

    it('returns success on happy path', async () => {
        const fd = makeFormData(VALID_CONTACT_FIELDS);
        const result = await submitContactAction({}, fd);
        expect(result).toEqual({ success: true, message: 'Message sent. Thank you for reaching out.' });
        expect(mockResendSend).toHaveBeenCalledOnce();
    });
});

// ─── addNewsArticleAction ─────────────────────────────────────────────────────

describe('addNewsArticleAction', () => {
    it('returns unauthorized when no user', async () => {
        mockGetUser.mockResolvedValueOnce({ data: { user: null } });
        const fd = makeFormData({ url: 'https://example.com/article' });
        const result = await addNewsArticleAction({}, fd);
        expect(result).toEqual({ success: false, message: 'Unauthorized.' });
    });

    it('returns error when URL is missing', async () => {
        mockGetUser.mockResolvedValueOnce({ data: { user: { id: 'admin-1' } } });
        const fd = makeFormData({});
        const result = await addNewsArticleAction({}, fd);
        expect(result).toEqual({ success: false, message: 'Please enter a URL.' });
    });

    it('inserts article on success', async () => {
        mockGetUser.mockResolvedValueOnce({ data: { user: { id: 'admin-1' } } });
        vi.stubGlobal('fetch', vi.fn()
            .mockResolvedValueOnce({
                // og:title fetch
                text: () =>
                    Promise.resolve(
                        '<html><head><meta property="og:title" content="Test Article" /><meta property="og:image" content="https://example.com/image.jpg" /></head></html>',
                    ),
            })
            .mockResolvedValueOnce({
                // Wayback Machine archive fetch
                headers: { get: (name: string) => name === 'Content-Location' ? '/web/20240101000000/https://example.com/article' : null },
            }),
        );
        const fd = makeFormData({ url: 'https://example.com/article' });
        const result = await addNewsArticleAction({}, fd);
        expect(result).toEqual({ success: true, message: 'Added: Test Article — archived.' });
        expect(mockBuilder.insert).toHaveBeenCalledWith(
            expect.objectContaining({ url: 'https://example.com/article', title: 'Test Article' }),
        );
    });
});

// ─── getNewsArticlesAction ────────────────────────────────────────────────────

describe('getNewsArticlesAction', () => {
    it('returns articles on success', async () => {
        const articles = [
            { id: 1, url: 'https://example.com', title: 'Example', image_url: null, created_at: '2024-01-01' },
        ];
        mockBuilder.limit.mockResolvedValueOnce({ data: articles, error: null });
        const result = await getNewsArticlesAction();
        expect(result).toEqual(articles);
    });

    it('returns empty array on error', async () => {
        mockBuilder.limit.mockResolvedValueOnce({ data: null, error: { message: 'DB error' } });
        const result = await getNewsArticlesAction();
        expect(result).toEqual([]);
    });
});

// ─── reconcileNewsletterAudienceAction ─────────────────────────────────────────

describe('reconcileNewsletterAudienceAction', () => {
    it('returns a graceful failure instead of rejecting when Resend throws', async () => {
        mockGetUser.mockResolvedValueOnce({ data: { user: { id: 'admin-1' } } });
        mockResendContactsList.mockRejectedValueOnce(new Error('This API key is restricted to only send emails'));
        const result = await reconcileNewsletterAudienceAction();
        expect(result.success).toBe(false);
        expect(result.message).toContain('restricted to only send emails');
    });

    it('returns success with counts on the happy path', async () => {
        mockGetUser.mockResolvedValueOnce({ data: { user: { id: 'admin-1' } } });
        const result = await reconcileNewsletterAudienceAction();
        expect(result).toEqual({ success: true, message: 'Removed 0, added 0.', removed: 0, added: 0 });
    });

    it('reads only newsletter_subscribers (never the legacy pledges table)', async () => {
        mockGetUser.mockResolvedValueOnce({ data: { user: { id: 'admin-1' } } });
        await reconcileNewsletterAudienceAction();
        expect(mockBuilder.from).toHaveBeenCalledWith('newsletter_subscribers');
        expect(mockBuilder.from).not.toHaveBeenCalledWith('pledges');
    });

    it('removes contacts not in newsletter_subscribers and backfills missing ones', async () => {
        mockGetUser.mockResolvedValueOnce({ data: { user: { id: 'admin-1' } } });
        mockBuilder.then.mockImplementationOnce(
            (resolve: (val: unknown) => void) =>
                Promise.resolve({ data: [{ email: 'Keep@Example.com' }, { email: 'missing@example.com' }], error: null }).then(resolve),
        );
        mockResendContactsList.mockResolvedValueOnce({
            data: { data: [{ id: '1', email: 'keep@example.com' }, { id: '2', email: 'stray@example.com' }], has_more: false },
            error: null,
        });
        const result = await reconcileNewsletterAudienceAction();
        expect(result).toEqual({ success: true, message: 'Removed 1, added 1.', removed: 1, added: 1 });
        expect(mockResendContactsRemove).toHaveBeenCalledWith({ audienceId: 'test-audience-id', email: 'stray@example.com' });
        expect(mockResendContactsCreate).toHaveBeenCalledWith({ audienceId: 'test-audience-id', email: 'missing@example.com', unsubscribed: false });
    });

    it('fails without touching Resend when the subscriber query errors', async () => {
        mockGetUser.mockResolvedValueOnce({ data: { user: { id: 'admin-1' } } });
        mockBuilder.then.mockImplementationOnce(
            (resolve: (val: unknown) => void) =>
                Promise.resolve({ data: null, error: { message: 'db down' } }).then(resolve),
        );
        const result = await reconcileNewsletterAudienceAction();
        expect(result.success).toBe(false);
        expect(mockResendContactsList).not.toHaveBeenCalled();
        expect(mockResendContactsRemove).not.toHaveBeenCalled();
    });
});
