async (page) => {
 // The Matariki sky (/matariki-sky/). Same harness as the other checks: a page function run against the
 // repo served at http://127.0.0.1:8341/ (override with globalThis.LAB_BASE). Needs WebGL (SwiftShader is fine).
 const base=globalThis.LAB_BASE||'http://127.0.0.1:8341';
 const checks=[];const check=(ok,label)=>{if(!ok)throw new Error(label);checks.push(label)};
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const open=async q=>{await page.goto(base+'/matariki-sky/'+(q||''));await page.waitForFunction(()=>window.__sky&&window.__sky.ready,null,{timeout:30000})};
 await page.setViewportSize({width:1440,height:900});await open();
 // labels and the cultural boundary
 check(await page.locator('h1').count()===1,'one h1');
 check(await page.locator('h1').getAttribute('aria-label')==='Matariki','the kinetic title still reads as one word, Matariki');
 // the scene opens close on the cluster in 3D, rendered with WebGL 2 and antialiasing
 check(await page.evaluate(()=>window.__sky.S.mode)==='space','opens in 3D, close on the cluster');
 const R0=await page.evaluate(()=>window.__sky.R());check(R0.webgl2&&R0.aa,'WebGL 2 with antialiasing');
 check(R0.dpr<=2&&R0.dprMax<=2,'pixel ratio capped');
 // no cards over the 3D: the names and callouts are words on the sky, the controls one slim bar
 check(await page.evaluate(()=>['#nine-legend','.callout'].every(q=>{const e=document.querySelector(q);const c=getComputedStyle(e);return c.backgroundColor==='rgba(0, 0, 0, 0)'&&c.backgroundImage==='none'})),'no glass cards over the scene');
 check(await page.locator('.stage-bar .glass-bar').count()===1,'one slim glass bar');
 check(await page.getByText('Drawn live in your browser. Not a photograph.').count()>=1,'truth label: drawn live, not a photograph');
 check(await page.getByText(/Cultural layer: draft, pending cultural review/i).count()>=2,'cultural layer marked draft, pending cultural review');
 check(await page.locator('meta[name="robots"][content*="noindex"]').count()===1,'not indexed until the cultural layer is reviewed');
 const lede=await page.locator('.lede-s').first().innerText();check(lede.indexOf('Matariki')<lede.indexOf('Pleiades'),'Matariki named before the Pleiades');
 // the cultural hold is the default: the nine names as Te Papa lists them, no name or meaning tied to a star
 const tepapa=['Matariki','Pōhutukawa','Tupuānuku','Tupuārangi','Waitī','Waitā','Ururangi','Waipunarangi','Hiwa-i-te-Rangi'];
 const nine=['Matariki','Pōhutukawa','Tupuānuku','Tupuārangi','Waitī','Waitā','Waipuna-ā-rangi','Ururangi','Hiwa-i-te-rangi'];
 const nfc=a=>JSON.stringify(a.map(n=>n.normalize('NFC')));
 check(nfc(await page.locator('.names li').allInnerTexts())===nfc(tepapa),'the nine names are listed in Te Papa’s spellings');
 check(await page.locator('table.nine').count()===0,'default: no star-by-star matching table');
 check(await page.evaluate(()=>!/health and wellbeing|passed on|attainment of goals|Connected to/i.test(document.body.innerText)),'default: no per-star associations shown');
 check(await page.getByText(/Which name belongs to which star is not shown/).count()===1,'the hold is stated on the page');
 check(await page.locator('.cite a[href*="tepapa.govt.nz"]').count()>=1&&await page.locator('.cite a[href*="teara.govt.nz"]').count()>=1,'sources for the names are cited');
 check(await page.evaluate(()=>!/karakia|whaikōrero|mihimihi|pepeha|waiata/i.test(document.body.innerText)),'no karakia, whaikōrero, mihimihi, pepeha or waiata on the page');
 // sky from here: Auckland, 27 June 2027, pre-dawn
 const r=await page.locator('#readout').evaluate(e=>e.textContent);
 check(/rises at 05:0\d/.test(r)&&/towards the east-north-east/.test(r),'Matariki rises about 05:0x in the east-north-east from Auckland (27 June 2027)');
 check(/Dawn twilight begins 06:0\d/.test(r),'astronomical dawn about 06:0x');
 check(await page.locator('.quick button[data-date="2027-06-25"]').count()===1,'the 2027 public holiday is one tap away');
 // a star's details
 await page.evaluate(()=>window.__sky.select(0));
 const info=await page.locator('#info').innerText();
 check(/Gaia DR3/.test(info)&&/HIP 17702/.test(info)&&/B7III/.test(info)&&/light-years/.test(info),'Alcyone shows catalogue ids, spectral type and distance');
 check(!/te reo Māori|health and wellbeing/.test(info)&&(await page.locator('#info-title').innerText())==='Alcyone','default: Alcyone keeps its catalogue name, with no Māori name or association assigned');
 // moving in: catalogue-name callouts, and the nine names as a list for the cluster as a whole
 const moveIn=()=>page.evaluate(()=>{window.__sky.select(null);const S=window.__sky.S;S.auto=false;const m=S.mat.now;S.az=m.azimuth;S.alt=m.altitude;S.fov=3.7});
 await open('?view=sky');await moveIn();await page.waitForTimeout(1500);
 check(await page.locator('.callout:visible').count()===9,'nine callouts when moved in on the cluster');
 check((await page.locator('.callout .co-name').allInnerTexts()).sort().join()==='Alcyone,Atlas,Celaeno,Electra,Maia,Merope,Pleione,Sterope,Taygeta','default: callouts carry catalogue names only');
 check(await page.locator('#nine-legend').isVisible()&&nfc(await page.locator('#legend-names li').allInnerTexts())===nfc(tepapa),'default: the nine names show as a list, not tied to stars');
 await page.evaluate(()=>{const S=window.__sky.S;S.fov=60;S.alt=13});await page.waitForTimeout(600);
 // the preview switch (?matching=1) shows the star-by-star matching from the published sources, marked not yet reviewed
 await open('?matching=1');
 check(nfc(await page.locator('.nine tbody th').allInnerTexts())===nfc(nine),'preview: the nine names, with macrons');
 check((await page.locator('.nine tbody td:nth-child(2)').allInnerTexts()).join(',')==='Alcyone,Sterope,Pleione,Atlas,Maia,Taygeta,Electra,Merope,Celaeno','preview: each name matched to its catalogued star as published');
 check(await page.getByText(/not yet reviewed by cultural advisers/i).count()>=1&&await page.locator('.cite a[href*="sciencelearn.org.nz"]').count()>=1,'preview: marked not yet reviewed, source cited');
 await page.evaluate(()=>window.__sky.select(0));
 check(/health and wellbeing/.test(await page.locator('#info').innerText())&&(await page.locator('#info-title').innerText())==='Matariki','preview: Alcyone is shown as Matariki, with its published association');
 await open('?matching=1&view=sky');await moveIn();await page.waitForTimeout(1500);
 check(nfc((await page.locator('.callout .co-name').allInnerTexts()).sort())===nfc([...nine].sort())&&!(await page.locator('#nine-legend').isVisible()),'preview: callouts carry the nine names');
 await open();
 // keyboard
 await page.evaluate(()=>{window.__sky.select(null);scrollTo(0,0)});await page.keyboard.press('Tab');
 check(await page.evaluate(()=>document.activeElement.className)==='skip','skip link is the first tab stop');
 await page.focus('#view');await page.keyboard.press(']');
 check(await page.locator('#info').isVisible(),'] selects a bright star from the keyboard');
 await page.keyboard.press('Escape');check(!(await page.locator('#info').isVisible()),'Escape closes the star details');
 // the full flight out (with the turn that shows depth) and back, with no errors
 await open('?view=sky');await page.click('#fly');await page.waitForFunction(()=>window.__sky.S.mode==='space',null,{timeout:40000});
 check(errors.length===0,'flies out to the cluster and turns it without errors');
 check(await page.evaluate(()=>window.__sky.S.th)>0.6,'the arrival turns the cluster (42°) to show its depth');
 await page.click('#fly');await page.waitForFunction(()=>window.__sky.S.mode==='sky',null,{timeout:40000});
 check(errors.length===0,'flies back to Aotearoa without errors');
 // pulling back from the cluster (scroll or pinch out) flies home to the sky over Aotearoa
 await open();await page.evaluate(()=>{window.__sky.S.intro=null});await page.mouse.move(700,450);for(let i=0;i<12;i++){await page.mouse.wheel(0,400);await page.waitForTimeout(40)}
 await page.waitForFunction(()=>window.__sky.S.mode==='sky',null,{timeout:40000});
 check(errors.length===0,'pulling back from the cluster flies home to the sky');
 // reduced motion: the fly-to arrives at once
 await page.emulateMedia({reducedMotion:'reduce'});await open('?view=sky');
 await page.focus('#view');await page.keyboard.press('f');await page.waitForTimeout(200);
 check(await page.evaluate(()=>window.__sky.S.mode)==='space','reduced motion: F arrives at the cluster without the flight');
 check(/light-years from the Sun/.test(await page.locator('#hud').innerText()),'the view says how far from the Sun you are');
 check(await page.evaluate(()=>getComputedStyle(document.querySelector('#title .ch')).opacity==='1'),'reduced motion: the title shows at once');
 await page.emulateMedia({reducedMotion:'no-preference'});
 // widths
 // embed: the sky only, with the data credit kept
 await page.setViewportSize({width:1200,height:700});await open('?embed=hero&still=0.5');
 check(!(await page.locator('.title-card').isVisible())&&!(await page.locator('#dock').isVisible())&&!(await page.locator('.foot').isVisible()),'embed shows no words, panel or footer');
 check(await page.locator('.credit').isVisible(),'embed keeps the star data credit');
 for(const w of [320,375,390]){await page.setViewportSize({width:w,height:800});await open();check(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`no horizontal scroll at ${w}px`)}
 check(errors.length===0,'no page errors: '+errors.join(' | '));
 return checks;
}
