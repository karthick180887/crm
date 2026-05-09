/**
 * Diagnostic e2e for the Google Places autocomplete component.
 * Runs against the running dev server at localhost:3000.
 *
 * Strategy: open /leads/new, type "salem" into pickup, observe:
 *   1. browser console errors
 *   2. network requests to maps.googleapis.com
 *   3. whether the predictions dropdown appears in the DOM
 *
 * Pass conditions are loose — we WANT this to surface failures clearly.
 */
import { test, expect } from '@playwright/test';

const PICKUP = 'input[placeholder*="Salem" i], input[placeholder*="pickup" i]';

test('autocomplete on /leads/new — Google when key valid, warning when not', async ({ page }) => {
  const requests: string[] = [];
  const responses: { url: string; status: number; body?: string }[] = [];
  const consoleErrors: string[] = [];

  page.on('request', (req) => {
    const u = req.url();
    if (u.includes('maps.googleapis.com') || u.includes('places.googleapis.com') || u.includes('maps.gstatic.com')) {
      requests.push(`${req.method()} ${u.slice(0, 140)}`);
    }
  });
  page.on('response', async (res) => {
    const u = res.url();
    if (u.includes('maps.googleapis.com') || u.includes('places.googleapis.com')) {
      let body: string | undefined;
      try { if (!res.ok() || u.includes('AutocompletionService') || u.includes('autocomplete')) body = (await res.text()).slice(0, 400); } catch {}
      responses.push({ url: u.slice(0, 140), status: res.status(), body });
    }
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error' || /google|places|maps/i.test(msg.text())) {
      consoleErrors.push(`[${msg.type()}] ${msg.text().slice(0, 300)}`);
    }
  });
  page.on('pageerror', (err) => consoleErrors.push(`[pageerror] ${err.message}`));

  await page.goto('/leads/new', { waitUntil: 'domcontentloaded' });
  const pickup = page.getByPlaceholder('Salem');
  await expect(pickup).toBeVisible();
  await pickup.click();
  await pickup.type('salem', { delay: 100 });
  await page.waitForTimeout(2500);

  const isFallback = await pickup.evaluate((el) => el.getAttribute('data-autocomplete') === 'disabled');
  const warnings = await page.getByText('Google Maps key invalid').count();
  const dropdown = page.locator('ul.absolute');
  const dropdownCount = await dropdown.count();

  console.log('—— autocomplete diagnostic ——');
  console.log('  fallback active     :', isFallback);
  console.log('  warning banners     :', warnings);
  console.log('  Google dropdowns    :', dropdownCount);
  console.log('  maps.googleapis.com :', requests.length, 'requests');
  for (const r of requests) console.log('    →', r);
  for (const r of responses) console.log(`    ← ${r.status} ${r.url}${r.body ? '\n        body: ' + r.body : ''}`);
  if (consoleErrors.length) {
    console.log('  console errors:');
    for (const e of consoleErrors) console.log('    ', e);
  }

  if (isFallback) {
    expect(warnings, 'invalid-key warning should be visible to operator').toBeGreaterThan(0);
    expect(requests, 'fallback should not call Google').toHaveLength(0);
    return;
  }

  // Real Google flow — verify the picked label includes the state, not just the city
  expect(requests.length, 'with a valid key Google should be called').toBeGreaterThan(0);
  expect(dropdownCount, 'dropdown should appear after typing').toBeGreaterThan(0);

  // Pick the first prediction and read back the input value
  const firstOption = dropdown.first().locator('li').first();
  await expect(firstOption).toBeVisible({ timeout: 5000 });
  await firstOption.click();
  await page.waitForTimeout(800); // PlacesService.getDetails round-trip

  const inputValue = await pickup.inputValue();
  console.log('  selected label       :', JSON.stringify(inputValue));
  expect(inputValue.toLowerCase()).toContain('salem');
  expect(inputValue, 'input should show "City, State" not just "City"').toMatch(/,\s*\w+/);
  // Should NOT include the redundant ", India" suffix
  expect(inputValue).not.toMatch(/,\s*India\s*$/i);
});
