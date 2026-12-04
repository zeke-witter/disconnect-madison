import { test, expect } from '@playwright/test';

// These tests never submit a real, valid address: local dev talks to the
// production Supabase project and Resend audience. Only the invalid-email and
// honeypot paths are exercised, and both return before any write or send.
test.describe('/join mailing list form', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/join');
    });

    test('renders email input and submit button', async ({ page }) => {
        await expect(page.getByLabel(/email address/i)).toBeVisible();
        await expect(page.getByRole('button', { name: /sign me up/i })).toBeVisible();
    });

    test('records the join-page source', async ({ page }) => {
        await expect(page.locator('main input[name="source"]')).toHaveValue('join-page');
    });

    test('browser validation blocks a malformed address', async ({ page }) => {
        const email = page.getByLabel(/email address/i);
        await email.fill('not-an-email');
        await page.getByRole('button', { name: /sign me up/i }).click();
        expect(await email.evaluate((el: HTMLInputElement) => el.validity.valid)).toBe(false);
        await expect(page.getByRole('status')).toHaveCount(0);
    });

    test('server rejects a malformed address when browser validation is bypassed', async ({ page }) => {
        await page.locator('main form').evaluate((f: HTMLFormElement) => { f.noValidate = true; });
        await page.getByLabel(/email address/i).fill('not-an-email');
        await page.getByRole('button', { name: /sign me up/i }).click();
        await expect(page.locator('main form p[role="alert"]')).toHaveText('Please enter a valid email address.');
    });

    test('filled honeypot gets the success message', async ({ page }) => {
        await page.locator('main input[name="website"]').evaluate((el: HTMLInputElement) => { el.value = 'spam'; });
        await page.getByLabel(/email address/i).fill('honeypot-e2e@example.com');
        await page.getByRole('button', { name: /sign me up/i }).click();
        await expect(page.getByRole('status')).toContainText("You're on the list.");
    });
});

test.describe('embedded mailing list forms', () => {
    for (const [url, source] of [['/events', 'events-page'], ['/grow', 'grow-page']]) {
        test(`${url} embeds the signup form with source ${source}`, async ({ page }) => {
            await page.goto(url);
            await expect(page.locator(`main input[name="source"][value="${source}"]`)).toHaveCount(1);
            await expect(page.getByRole('button', { name: /sign me up/i })).toBeVisible();
        });
    }
});

test.describe('/contact form', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/contact');
    });

    test('renders name field', async ({ page }) => {
        await expect(page.getByLabel(/^name$/i)).toBeVisible();
    });

    test('renders email field', async ({ page }) => {
        await expect(page.getByLabel(/^email$/i)).toBeVisible();
    });

    test('renders message field', async ({ page }) => {
        await expect(page.getByLabel(/^message$/i)).toBeVisible();
    });

    test('renders submit button', async ({ page }) => {
        await expect(page.getByRole('button', { name: /send message/i })).toBeVisible();
    });

});

test.describe('/contact query param pre-fill', () => {
    test('pre-fills message from ?message param', async ({ page }) => {
        await page.goto('/contact?message=Hello%20world');
        await expect(page.getByLabel(/^message$/i)).toHaveValue('Hello world');
    });

    test('pre-fills name from ?name param', async ({ page }) => {
        await page.goto('/contact?name=Alice');
        await expect(page.getByLabel(/^name$/i)).toHaveValue('Alice');
    });

    test('pre-fills email from ?email param', async ({ page }) => {
        await page.goto('/contact?email=alice%40example.com');
        await expect(page.getByLabel(/^email$/i)).toHaveValue('alice@example.com');
    });

    test('pre-fills all fields together', async ({ page }) => {
        await page.goto('/contact?name=Bob&email=bob%40example.com&message=Bug+report');
        await expect(page.getByLabel(/^name$/i)).toHaveValue('Bob');
        await expect(page.getByLabel(/^email$/i)).toHaveValue('bob@example.com');
        await expect(page.getByLabel(/^message$/i)).toHaveValue('Bug report');
    });

    test('empty params leave fields blank', async ({ page }) => {
        await page.goto('/contact');
        await expect(page.getByLabel(/^name$/i)).toHaveValue('');
        await expect(page.getByLabel(/^email$/i)).toHaveValue('');
        await expect(page.getByLabel(/^message$/i)).toHaveValue('');
    });
});

// SKIPPED: these submit the real contact form. Local dev uses the production
// Resend key, so the submit succeeds and emails CONTACT_EMAIL instead of
// showing the error state these tests expect. Re-enable only once the error
// path can be forced without a real send (e.g. a stubbed Resend in test env).
test.describe.skip('/contact form error state', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/contact');
        await page.getByLabel(/^name$/i).fill('Alice');
        await page.getByLabel(/^email$/i).fill('alice@example.com');
        await page.getByLabel(/^message$/i).fill('Hello there');
        await page.getByRole('button', { name: /send message/i }).click();
    });

    test('shows "Try emailing us directly" mailto link', async ({ page }) => {
        await expect(page.getByRole('link', { name: /try emailing us directly/i })).toBeVisible();
    });

    test('mailto link href starts with mailto:', async ({ page }) => {
        const link = page.getByRole('link', { name: /try emailing us directly/i });
        await expect(link).toBeVisible();
        const href = await link.getAttribute('href') ?? '';
        expect(href).toMatch(/^mailto:/);
        expect(href).toContain('subject=');
        expect(href).toContain('body=');
    });
});
