import { test, expect } from '@playwright/test';

const routes = [
    '/',
    '/about',
    '/learn',
    '/sources',
    '/join',
    '/contact',
];

test.describe('Page navigation', () => {
    for (const url of routes) {
        test(`${url} loads without HTTP error`, async ({ page }) => {
            const response = await page.goto(url);
            expect(response?.status()).toBeLessThan(400);
            await expect(page).not.toHaveTitle(/404|not found/i);
        });
    }

    test('nav link to /learn works', async ({ page }) => {
        await page.goto('/');
        await page.getByRole('link', { name: /^learn$/i }).first().click();
        await expect(page).toHaveURL('/learn');
    });

    test('top bar CTA goes to /join', async ({ page }) => {
        await page.goto('/');
        await page.locator('header').getByRole('link', { name: /join our mailing list/i }).click();
        await expect(page).toHaveURL('/join');
    });

    test('homepage hero CTA goes to /join', async ({ page }) => {
        await page.goto('/');
        await page.locator('#join-button').click();
        await expect(page).toHaveURL('/join');
    });

    test('nav link to /about works', async ({ page }) => {
        await page.goto('/');
        await page.getByRole('link', { name: /^about$/i }).first().click();
        await expect(page).toHaveURL('/about');
    });
});

test.describe('Retired pledge routes', () => {
    for (const url of ['/pledge', '/verify?token=abc']) {
        test(`${url} permanently redirects to /join`, async ({ request }) => {
            const response = await request.get(url, { maxRedirects: 0 });
            expect(response.status()).toBe(308);
            expect(response.headers()['location']).toMatch(/^\/join(\?|$)/);
        });
    }

    test('no page links to /pledge or /verify', async ({ page }) => {
        for (const url of ['/', '/faq', '/about', '/grow', '/events', '/links', '/learn/kids']) {
            await page.goto(url);
            const hrefs = await page.locator('a[href]').evaluateAll(as => as.map(a => a.getAttribute('href') ?? ''));
            expect(hrefs.filter(h => /^\/(pledge|verify)\b/.test(h)), url).toEqual([]);
        }
    });
});
