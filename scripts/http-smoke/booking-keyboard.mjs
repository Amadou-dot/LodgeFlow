import assert from 'node:assert/strict';
import { chromium, expect as playwrightExpect } from 'playwright/test';
import { expectBrowserJson } from './assert-http.mjs';

const expect = playwrightExpect.configure({ timeout: 30_000 });

async function navigateTo(page, target, key = 'Tab') {
  await expect(target).toBeVisible();
  for (let i = 0; i < 60; i++) {
    if (await target.evaluate(el => el === document.activeElement)) return;
    await page.keyboard.press(key);
  }
  await expect(target).toBeFocused();
}

async function checkPreview(page) {
  const opener = page.getByRole('button', { name: 'Print / Download' });
  await navigateTo(page, opener);
  await page.keyboard.press('Enter');

  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAccessibleName('Print Preview');
  await expect(page.locator('[role="dialog"]:focus-within')).toBeVisible();
  for (const key of ['Tab', 'Shift+Tab']) {
    const visited = new Set();
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press(key);
      await expect(page.locator('[role="dialog"]:focus-within')).toBeVisible();
      visited.add(
        await dialog
          .locator(':focus')
          .evaluate(
            el => el.getAttribute('aria-label') || el.textContent.trim()
          )
      );
    }
    for (const button of ['Close', 'Print', 'Download PDF']) {
      assert(visited.has(button), `${key} did not reach ${button}`);
    }
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
}

async function checkPaymentDialog(page) {
  const opener = page.getByRole('button', {
    name: 'Record Payment',
    exact: true,
  });
  await navigateTo(page, opener);
  await page.keyboard.press('Enter');
  const payment = page.getByRole('dialog', { name: /Record Payment/ });
  const method = payment.getByRole('button', {
    name: /Select payment method/i,
  });
  await navigateTo(page, method);
  await page.keyboard.press('Space');
  const options = page.getByRole('listbox');
  await expect(options).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(options).toBeHidden();
  await expect(method).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(payment).toHaveCount(0);
  await expect(opener).toBeFocused();
}

export async function verifyReservationKeyboard({ page, origin }) {
  const url = `${origin}/reservations?from=1970-01-01`;
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { data } = await expectBrowserJson({
    page,
    matches: response =>
      new URL(response.url()).pathname === '/api/reservations',
    action: () => page.goto(url),
  });
  assert(data.rows.length >= 2, 'The inbox needs two reservation rows');
  const fromField = page.locator('[data-slot="input-field"]').filter({
    has: page.getByRole('spinbutton', { name: 'month, From' }),
  });
  await expect(fromField).toHaveCSS('transition-property', 'none');
  const second = data.rows[1];
  const destinations = [
    second.type === 'cabin'
      ? `/bookings/${second._id}`
      : `/reservations/${second.type}/${second._id}`,
    `/guests/${encodeURIComponent(second.customer)}`,
  ];
  const grid = page.getByRole('grid', { name: 'Reservations' });
  const rows = grid.locator('tbody').getByRole('row');
  const pager = page.getByRole('navigation', { name: /pagination/i });
  for (const [index, href] of destinations.entries()) {
    await navigateTo(page, rows.first());
    await page.keyboard.press('ArrowDown');
    await expect(rows.nth(1)).toBeFocused();
    if (index === 0) {
      await page.keyboard.press('Tab');
      await expect(pager.locator(':focus')).toBeVisible();
      await page.keyboard.press('Shift+Tab');
      await expect(rows.nth(1)).toBeFocused();
    }
    const link = rows.nth(1).getByRole('link').nth(index);
    await expect(link).toHaveAttribute('href', href);
    await navigateTo(page, link, 'ArrowRight');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new URL(href, origin).href);
    if (index === 0) await page.goto(url);
  }

  // A large result set makes the phone pager wrap. Hold page two long
  // enough to observe keyboard focus on both sides of the request.
  const release = Promise.withResolvers();
  await page.route('**/api/reservations?*', async route => {
    const number = Number(
      new URL(route.request().url()).searchParams.get('page')
    );
    if (number === 2) await release.promise;
    await route.fulfill({
      json: { success: true, data: { ...data, page: number, total: 500 } },
    });
  });
  try {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto(url);
    const results = page.getByRole('region', { name: 'Reservation results' });
    const next = pager.getByRole('button', { name: /next page/ });
    await next.focus();
    await page.keyboard.press('Enter');
    await expect(results).toHaveAttribute('aria-busy', 'true');
    await expect(next).toBeFocused();
    release.resolve();
    await expect(results).toHaveAttribute('aria-busy', 'false');
    await expect(next).toBeFocused();
    const last = pager.getByRole('button', { name: /pagination item 20\b/ });
    await last.press('Enter');
    await expect(last).toHaveAttribute('aria-current', 'true');
    const marker = pager.locator('[data-slot="cursor"]:visible');
    if (await marker.count()) {
      await expect
        .poll(async () => {
          const selected = await last.boundingBox();
          const highlight = await marker.boundingBox();
          return Math.abs(
            selected.y +
              selected.height / 2 -
              highlight.y -
              highlight.height / 2
          );
        })
        .toBeLessThanOrEqual(1);
    } else {
      const first = pager.getByRole('button', {
        name: 'pagination item 1',
        exact: true,
      });
      const inactiveColor = await first.evaluate(
        el => getComputedStyle(el).backgroundColor
      );
      await expect(last).not.toHaveCSS('background-color', inactiveColor);
    }
  } finally {
    release.resolve();
    await page.unroute('**/api/reservations?*');
  }
}

export async function verifyBookingKeyboard({ origin, headers }) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    });
    page.setDefaultTimeout(60_000);
    const pageErrors = [];
    page.on('pageerror', error => pageErrors.push(error.message));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      // The staff test UI uses the signed session on the server. Keep the
      // hosted Clerk browser client out of this local keyboard check.
      if (
        url.hostname === 'clerk.smoke.test' &&
        url.pathname.endsWith('/clerk.browser.js')
      ) {
        return route.fulfill({
          contentType: 'application/javascript',
          headers: { 'access-control-allow-origin': origin },
          body: 'window.Clerk = { load: async () => {} };',
        });
      }
      if (url.origin !== origin) return route.abort();
      return route.continue({
        headers: { ...route.request().headers(), ...headers },
      });
    });
    const {
      data: [first, second],
    } = await expectBrowserJson({
      page,
      matches: response => new URL(response.url()).pathname === '/api/bookings',
      action: () => page.goto(`${origin}/bookings`),
    });
    assert(first && second, 'The check needs two distinct bookings');
    assert.notEqual(first._id, second._id);
    const grid = page.getByRole('grid', { name: 'Bookings table' });
    const rows = grid.locator('tbody').getByRole('row');
    await expect(rows.nth(1)).toBeVisible();
    await navigateTo(page, rows.first());
    await page.keyboard.press('ArrowDown');
    await expect(rows.nth(1)).toBeFocused();
    assert(await rows.nth(1).evaluate(row => row.matches(':focus-visible')));
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(`${origin}/bookings/${second._id}`);
    await expect(
      page.getByText(`Booking ID: ${second._id}`, { exact: true })
    ).toBeVisible();
    await checkPreview(page);

    await page.goto(`${origin}/bookings`);
    const actions = rows
      .first()
      .getByRole('button', { name: 'Booking actions' });
    const details = page.getByRole('menuitem', { name: 'View Details' });
    await navigateTo(page, rows.first());
    await navigateTo(page, actions, 'ArrowRight');
    await page.keyboard.press('Enter');
    await expect(details).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(`${origin}/bookings/${first._id}`);
    await checkPaymentDialog(page);

    await page.goto(`${origin}/bookings`);
    await actions.scrollIntoViewIfNeeded();
    await actions.click();
    await details.click();
    await expect(page).toHaveURL(`${origin}/bookings/${first._id}`);
    await verifyReservationKeyboard({ page, origin });
    assert.deepEqual(pageErrors, []);
    console.log(
      `PASS Chromium ${browser.version()} booking actions and dialogs, reservation grid and phone pagination`
    );
    const { verifyCalendarUtcToday } = await import('./calendar-utc-today.mjs');
    await verifyCalendarUtcToday({ browser, origin, headers });
  } finally {
    await browser.close();
  }
}
