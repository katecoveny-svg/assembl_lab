// Behaviour checks for Waitematā tides with the clock under control (the visitor's own time zone is New York, to show
// every time on the page is New Zealand time). Run: node waitemata-tides-tools/test-tide.mjs, then
//   PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node waitemata-tides-tools/verify.mjs
import assert from 'node:assert/strict';
import { open } from './serve.mjs';
const BASE = 'https://x.local/waitemata-tides/';
let n = 0;
const ok = (m) => { n++; console.log('ok', m); };

{ // the glanceable answer and the day, from a fixed moment, seen from another time zone
  const { browser, page, errors } = await open({ tz: 'America/New_York', reduce: true });
  await page.clock.install({ time: new Date('2026-11-23T23:00:00Z') }); // 12:00 NZDT, 24 Nov 2026
  await page.goto(BASE + '?poster');
  await page.waitForSelector('#events li');
  assert.match(await page.locator('#nextHigh').innerText(), /19:50[\s\S]*3\.\d m[\s\S]*Today/);
  assert.match(await page.locator('#nextLow').innerText(), /13:32/);
  assert.match(await page.locator('#nowLine').innerText(), /Predicted 12:00 NZDT · ≈ \d\.\d\d m · (rising|falling)/);
  ok('next high 19:50 and next low 13:32 on 24 Nov 2026, shown in NZ time to a visitor in New York');
  assert.match(await page.locator('#reading').innerText(), /^12:00 NZDT · about \d\.\d m, (rising|falling) · computed$/);
  ok('the playhead reads the clock in NZ time and labels the in-between height as computed');
  const day = async (d) => { await page.locator('#day').fill(d); await page.locator('#day').dispatchEvent('change'); };
  await day('2026-09-27');
  assert.equal(await page.locator('#curve').getAttribute('aria-valuemax'), '1380');
  assert.match(await page.locator('#events').innerText(), /01:09/);
  ok('27 Sep 2026 (daylight saving starts) is a 23-hour day with its published 01:09 tide');
  await day('2026-04-05');
  assert.equal(await page.locator('#curve').getAttribute('aria-valuemax'), '1500');
  ok('5 Apr 2026 (daylight saving ends) is a 25-hour day');
  await page.locator('#events button').first().click();
  assert.match(await page.locator('#reading').innerText(), /(High|Low) tide \d\d:\d\d NZ[SD]T · \d\.\d m · LINZ/);
  ok('choosing a published tide shows the LINZ value, labelled LINZ');
  await day('2025-01-01'); assert.ok(await page.locator('#prev').isDisabled());
  await day('2029-12-31'); assert.ok(await page.locator('#next').isDisabled());
  ok('the date controls stop at the ends of the published coverage');
  await page.locator('#now').click();
  assert.equal(await page.locator('#day').inputValue(), '2026-11-24');
  ok('Now returns to today in Auckland');
  assert.deepEqual(errors, []);
  await browser.close();
}
{ // past the end of the published tables
  const { browser, page } = await open({ reduce: true });
  await page.clock.install({ time: new Date('2029-12-31T09:37:00Z') });
  await page.goto(BASE + '?poster');
  await page.waitForSelector('#events li');
  assert.match(await page.locator('#nextHigh').innerText(), /Past the published tables/);
  ok('after the last published high, the page says so instead of inventing one');
  await browser.close();
}
{ // layout: no sideways scrolling, phone controls at least 44 px
  for (const width of [320, 390, 768, 1400]) {
    const { browser, page } = await open({ viewport: { width, height: 860 }, reduce: true });
    await page.goto(BASE + '?poster'); await page.waitForSelector('#events li');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow at ' + width);
    if (width <= 390) {
      const small = await page.evaluate(() => [...document.querySelectorAll('.panel button, .panel .datebtn')].filter((b) => b.getBoundingClientRect().height < 44).map((b) => b.id || b.textContent.trim()));
      assert.deepEqual(small, [], 'small controls at ' + width);
    }
    await browser.close();
  }
  ok('no sideways scroll at 320, 390, 768 and 1400 px; phone controls are 44 px or more');
}
{ // the tables work without script, and a month is one table
  const { browser, page } = await open({ js: false, viewport: { width: 390, height: 844 } });
  await page.goto(BASE + 'tables/');
  await page.locator('a[href="2026-12.html"]').click();
  assert.equal(await page.locator('table.month tbody tr').count(), 31);
  assert.match(await page.locator('#d2026-12-01').innerText(), /01:14[\s\S]*3\.2 m/);
  await page.goto(BASE + 'tables/2026-09.html');
  assert.match(await page.locator('#d2026-09-27').innerText(), /NZST[\s\S]*NZDT/);
  ok('monthly tables open without JavaScript; December has 31 rows; the changeover day marks NZST and NZDT');
  await browser.close();
}
{ // a month prints on one A4 page
  const { browser, page } = await open({ viewport: { width: 1200, height: 900 } });
  await page.goto(BASE + 'tables/2026-12.html');
  const pdf = await page.pdf({ format: 'A4' });
  const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
  assert.equal(pages, 1, 'pages: ' + pages);
  ok('December 2026 prints on one A4 page');
  await browser.close();
}
{ // the live scene draws in WebGL 2 without errors
  const { browser, page, errors } = await open({});
  await page.goto(BASE + '?still&at=2026-12-08T22:30:00Z');
  await page.waitForFunction(() => window.__tidesReady || window.__tidesErr, null, { timeout: 180000 });
  assert.equal(await page.evaluate(() => window.__tidesErr || null), null);
  const s = await page.evaluate(() => window.__tides.stats());
  assert.deepEqual(errors, []);
  ok(`the scene draws (${s.calls} draw calls, ${s.triangles} triangles in the last pass, mirror ${s.mirror})`);
  await browser.close();
}
console.log(n, 'checks passed');
