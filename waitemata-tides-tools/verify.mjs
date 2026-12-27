// Behaviour checks for Waitematā tides with the clock under control. The visitor's own time zone is New York, to show that every time on
// the page is New Zealand time. Run: node waitemata-tides-tools/verify.mjs   (PLAYWRIGHT_BROWSERS_PATH if the browsers live elsewhere)
import assert from 'node:assert/strict'
import {open} from './serve.mjs'
const BASE='https://x.local/waitemata-tides/',ready=p=>p.waitForSelector('#turns button')
let n=0;const ok=m=>{n++;console.log('ok',m)}
const text=(p,s)=>p.locator(s).innerText()

{ // the reading and the day, from a fixed moment, seen from another time zone
 const {browser,page,errors}=await open({tz:'America/New_York',reduce:true});await page.clock.install({time:new Date('2026-11-23T23:00:00Z')}) // 12:00 NZDT, 24 Nov 2026
 await page.goto(BASE+'?poster');await ready(page)
 assert.match(await text(page,'#turns'),/13:32[\s\S]*19:50/);assert.equal(await text(page,'#clock'),'12:00');assert.equal(await text(page,'#zone'),'NZDT');assert.match(await text(page,'#height'),/^\d\.\d$/);assert.match(await text(page,'#way'),/rising|falling/)
 ok('24 Nov 2026 at 12:00 NZDT for a visitor in New York: low 13:32 and high 19:50, in New Zealand time')
 assert.match(await page.locator('#curve').getAttribute('aria-valuetext'),/^12:00 NZDT, about \d\.\d metres, (rising|falling)$/);ok('a height between a high and a low says “about”')
 const day=async d=>{await page.locator('#day').fill(d);await page.locator('#day').dispatchEvent('change')}
 await day('2026-09-27');assert.equal(await page.locator('#curve').getAttribute('aria-valuemax'),'1380');assert.match(await text(page,'#turns'),/01:09/)
 assert.equal(await page.locator('#hours span').nth(1).evaluate(e=>Math.round(parseFloat(e.style.left)*100)/100),21.74);ok('27 Sep 2026, when daylight saving starts, is a 23-hour day with its published 01:09 tide, and 06:00 is five hours in')
 await day('2026-04-05');assert.equal(await page.locator('#curve').getAttribute('aria-valuemax'),'1500');ok('5 Apr 2026, when daylight saving ends, is a 25-hour day')
 await page.locator('#turns button').first().click();assert.match(await text(page,'#way'),/^(High|Low) tide$/);assert.match(await page.locator('#curve').getAttribute('aria-valuetext'),/^\d\d:\d\d NZ[SD]T, \d\.\d metres, (High|Low) tide$/);ok('choosing a published tide shows the published height, without “about”')
 await day('2025-01-01');assert.ok(await page.locator('#prev').isDisabled());await day('2029-12-31');assert.ok(await page.locator('#next').isDisabled());ok('the days stop at the ends of the published tables')
 await page.locator('#now').click();assert.equal(await page.locator('#day').inputValue(),'2026-11-24');assert.equal(await text(page,'#clock'),'12:00');ok('Now goes back to this minute in Auckland')
 await page.locator('#curve').focus();await page.keyboard.press('ArrowRight');assert.equal(await text(page,'#clock'),'12:15');await page.keyboard.press('Shift+ArrowLeft');assert.equal(await text(page,'#clock'),'11:15');ok('the arrow keys move the day')
 assert.equal(await page.locator('#weekRows tr').count(),7);assert.match(await text(page,'#weekRows tr >> nth=0'),/Today/);assert.match(await page.locator('#monthLink').getAttribute('href'),/2026-11\.html$/)
 await page.locator('#weekRows a').nth(3).click();assert.equal(await page.locator('#day').inputValue(),'2026-11-27');ok('a day in the week opens on the sand')
 assert.deepEqual(errors,[]);await browser.close()
}
{ // past the end of the published tables
 const {browser,page}=await open({reduce:true});await page.clock.install({time:new Date('2030-01-04T09:37:00Z')});await page.goto(BASE+'?poster');await ready(page)
 assert.equal(await page.locator('#day').inputValue(),'2029-12-31');await page.locator('#curve').focus();await page.keyboard.press('End');assert.match(await text(page,'#soon'),/Past the published tables/);assert.equal(await text(page,'#height'),'–');ok('after the last published tide the page says so instead of making one up')
 await browser.close()
}
for(const width of [320,393,768,1400]){ // no sideways scrolling, and room for a thumb
 const {browser,page}=await open({viewport:{width,height:width<800?745:860},reduce:true});await page.goto(BASE+'?poster&date=2026-12-28');await ready(page)
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'sideways scroll at '+width)
 const small=await page.evaluate(()=>[...document.querySelectorAll('.top a,.row button,.row .date,.go a,.more summary')].filter(b=>b.offsetParent&&b.getBoundingClientRect().height<43.5).map(b=>b.id||b.textContent.trim()));assert.deepEqual(small,[],'small targets at '+width)
 const out=await page.evaluate(()=>{const b=document.querySelector('#board').getBoundingClientRect();return [...document.querySelectorAll('#board .row>*,#board .read>*')].filter(e=>e.offsetParent&&(e.getBoundingClientRect().right>b.right-8||e.getBoundingClientRect().left<b.left+6)).map(e=>e.id||e.className)});assert.deepEqual(out,[],'past the edge of the board at '+width);await browser.close()
}
ok('nothing runs off the side at 320, 393, 768 and 1400 px, and everything you press is 44 px high')
{ // the tables without JavaScript, and one page of paper
 const {browser,page}=await open({js:false,viewport:{width:393,height:745}});await page.goto(BASE);assert.ok(await page.locator('#view noscript img, #view picture img').count()||/still-/.test(await page.content()));await page.goto(BASE+'tables/');await page.locator('a[href="2026-12.html"]').click()
 assert.equal(await page.locator('table.month tbody tr').count(),31);assert.match(await text(page,'#d2026-12-01'),/01:14[\s\S]*3\.2 m/);await page.goto(BASE+'tables/2026-09.html');assert.match(await text(page,'#d2026-09-27'),/NZST[\s\S]*NZDT/);ok('the monthly tables open without JavaScript, and the day the clocks change is marked');await browser.close()
}
{const {browser,page}=await open({viewport:{width:1200,height:900}});await page.goto(BASE+'tables/2026-12.html');const pdf=await page.pdf({format:'A4'});assert.equal((pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g)||[]).length,1);ok('a month prints on one A4 page');await browser.close()}
{ // the beach itself, in WebGL 2
 const {browser,page,errors}=await open({viewport:{width:640,height:420}});await page.goto(BASE+'?webgl&still&at='+encodeURIComponent('2026-12-27T15:40+13:00'));await page.waitForFunction(()=>window.tides||document.documentElement.classList.contains('no3d'),null,{timeout:180000})
 const s=await page.evaluate(()=>({at:tides.bay.ask,post:tides.bay.post,sand:[tides.bay.at(0,-4),tides.bay.at(0,200)],report:tides.bay.report}));assert.ok(Math.abs(s.at.level-.8)<.15,'sea at '+s.at.level);assert.ok(s.sand[0]>3&&s.sand[1]<1.4);assert.match(s.report,/on show/);assert.match(await text(page,'#soon'),/^By 16:50 the sea will be \d+ m further out\.$/);ok('the beach draws with the sea at the predicted height ('+s.report+')')
 const spot=await page.evaluate(()=>tides.bay.spot(.3,.60));assert.ok(spot&&spot.f>2);assert.deepEqual(errors,[]);await browser.close()
}
{ // when the beach cannot load, everything else still works
 const {browser,page,errors}=await open({viewport:{width:393,height:745}});await page.route('**/bay/bay.min.js*',r=>r.fulfill({status:500,body:''}));await page.goto(BASE);await page.waitForFunction(()=>document.documentElement.classList.contains('no3d'),null,{timeout:60000});assert.ok(await page.locator('#view picture img').isVisible());assert.match(await text(page,'#height'),/^\d\.\d$/);assert.equal(await page.locator('#weekRows tr').count(),7);ok('without the live beach there is a still of it, and the tides work');await browser.close()
}
console.log(n,'checks passed')
