import assert from 'node:assert/strict';
import { expect as playwrightExpect } from 'playwright/test';

const expect = playwrightExpect.configure({ timeout: 30_000 });
const cases = [
  {
    zone: 'America/Los_Angeles',
    now: '2030-06-11T04:00:00Z',
    utcDay: '2030-06-11',
    localDay: '2030-06-10',
  },
  {
    zone: 'Asia/Tokyo',
    now: '2030-06-10T18:00:00Z',
    utcDay: '2030-06-10',
    localDay: '2030-06-11',
  },
  {
    zone: 'UTC',
    now: '2030-06-11T04:00:00Z',
    utcDay: '2030-06-11',
    localDay: '2030-06-11',
  },
  {
    zone: 'America/Los_Angeles',
    now: '2030-01-01T04:00:00Z',
    utcDay: '2030-01-01',
    localDay: '2029-12-31',
  },
  {
    zone: 'America/Los_Angeles',
    now: '2030-03-10T07:30:00Z',
    utcDay: '2030-03-10',
    localDay: '2030-03-09',
  },
];

const midnight = day => `${day}T00:00:00.000Z`;
const addDays = (day, count) =>
  new Date(Date.parse(midnight(day)) + count * 86_400_000)
    .toISOString()
    .slice(0, 10);
const dateLabel = day =>
  new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(midnight(day)));

async function expectWindow({ page, origin, day, action }) {
  const start = midnight(day);
  const end = midnight(addDays(day, 7));
  const [response] = await Promise.all([
    page.waitForResponse(response => {
      const url = new URL(response.url());
      return (
        url.origin === origin &&
        url.pathname === '/api/calendar/cabins' &&
        url.searchParams.get('start') === start &&
        url.searchParams.get('end') === end
      );
    }),
    action(),
  ]);
  assert.equal(response.status(), 200);
  const body = await response.json();
  assert.equal(body.success, true);
  assert.equal(body.data.start, start);
  assert.equal(body.data.end, end);
}

export async function verifyCalendarUtcToday({ browser, origin, headers }) {
  for (const { zone, now, utcDay, localDay } of cases) {
    const context = await browser.newContext({
      timezoneId: zone,
      locale: 'en-US',
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    });
    try {
      const page = await context.newPage();
      page.setDefaultTimeout(60_000);
      const pageErrors = [];
      page.on('pageerror', error => pageErrors.push(error.message));
      // Match the existing signed staff browser harness; do not send
      // its session headers to any external origin.
      await page.route('**/*', route => {
        const url = new URL(route.request().url());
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
      // Freeze Date, not timers or animation scheduling.
      await page.clock.setFixedTime(new Date(now));
      await expectWindow({
        page,
        origin,
        day: utcDay,
        action: () => page.goto(`${origin}/calendar`),
      });
      const actualClock = await page.evaluate(() => {
        const date = new Date();
        const pad = n => String(n).padStart(2, '0');
        return {
          utc: date.toISOString().slice(0, 10),
          local: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
        };
      });
      assert.deepEqual(actualClock, { utc: utcDay, local: localDay });

      const results = page.getByRole('region', { name: 'Calendar results' });
      const heading = results.getByRole('heading', { level: 2 });
      const opener = page.getByRole('button', { name: 'Jump to date' });
      const todayButton = page.getByRole('button', {
        name: 'Today',
        exact: true,
      });
      const dayField = page.getByRole('spinbutton', {
        name: /^day, Date \(UTC\)$/i,
      });

      async function openAndCheckToday(selected) {
        await opener.click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        // Check the accessibility tree independently of the visual marker.
        const todayCell = dialog.getByRole('button', { name: /\btoday\b/i });
        await expect(todayCell).toHaveCount(1);
        await expect(todayCell).toHaveAccessibleName(
          new RegExp(dateLabel(utcDay))
        );
        await expect(dialog.locator('[data-today="true"]:visible')).toHaveCount(
          1
        );
        await expect(todayCell).toHaveAttribute('data-today', 'true');
        if (selected) {
          await expect(todayCell).toHaveAttribute('data-selected', 'true');
        } else {
          await expect(todayCell).not.toHaveAttribute('data-selected', 'true');
        }
        return dialog;
      }

      await expect(heading).toHaveText(dateLabel(utcDay));
      await expect(results).toHaveAttribute('aria-busy', 'false');
      await expect(
        page.getByRole('spinbutton', { name: /Date \(UTC\)/ })
      ).toHaveCount(3);
      const firstDialog = await openAndCheckToday(true);
      await page.keyboard.press('Escape');
      await expect(firstDialog).toBeHidden();
      await expect(opener).toBeFocused();

      // Keyboard edits must still select the date, not a shifted instant.
      await dayField.press('ArrowUp');
      await expect(heading).toHaveText(dateLabel(addDays(utcDay, 1)));
      const dialog = await openAndCheckToday(false);

      // Jump beyond the current seven-day window, but within the same month.
      const jumpDay = `${utcDay.slice(0, 7)}-22`;
      await expectWindow({
        page,
        origin,
        day: jumpDay,
        action: () =>
          dialog.getByRole('button', { name: dateLabel(jumpDay) }).click(),
      });
      await expect(dialog).toBeHidden();
      await expect(heading).toHaveText(dateLabel(jumpDay));
      await expect(results).toHaveAttribute('aria-busy', 'false');
      await openAndCheckToday(false);
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(opener).toBeFocused();

      // Today must restore the original UTC day and range, not local midnight.
      await expectWindow({
        page,
        origin,
        day: utcDay,
        action: () => todayButton.click(),
      });
      await expect(heading).toHaveText(dateLabel(utcDay));
      await expect(results).toHaveAttribute('aria-busy', 'false');

      // Same picker and selection after crossing the desktop breakpoint.
      await page.setViewportSize({ width: 1440, height: 900 });
      await expect(
        page.getByRole('group', { name: 'Calendar range' })
      ).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Previous week' })
      ).toBeVisible();
      await openAndCheckToday(true);
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      assert.deepEqual(pageErrors, []);
      console.log(`PASS Calendar UTC Today: ${zone} at ${now}`);
    } finally {
      await context.close();
    }
  }
}
