import {journeys} from "../showrooms/shared/journeys.mjs";
// roof-solar · the page. Choose a place, read it from open data, work out the roof and a year of sun, draw it.
import { loadSite, askAddress, pickBuilding, inNZ, ADDRESS_CREDIT, OUTLINE_CREDIT } from "./site.mjs";
import { readPhoto, readRelief } from "./photo.mjs?v=1";
import { toNZTM } from "./linz/nztm.js";
import { analyse } from "./plan.mjs";
import { ASSUME, blocked } from "./pv.mjs";
import { panelPoints } from "./pv.mjs";
import { sunPosition, sunVector, nzMidnight, nzClock, nzDayLabel, MONTHS } from "./sun.mjs";
import { inRings } from "./roof.mjs";
import { PANEL } from "./roof.mjs";
import { mapLite } from "./maplite.mjs";

// A public place for first look and for stills: the library and Artworks at Oneroa, Waiheke (Auckland Council's library is at 131-133 Ocean View Road). The point is LINZ's for that
// Wikipedia page: 41°16′35″S 174°46′49″E. It is a roof that shows the method, not a place to put panels.
export const LANDMARK = { name: "Library and Artworks, Oneroa, Waiheke", lat: -36.78149, lon: 175.00742 };

const $ = (s, r = document) => r.querySelector(s), esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const nf = (x, d = 0) => (x == null || !isFinite(x) ? "n/a" : x.toLocaleString("en-NZ", { maximumFractionDigits: d, minimumFractionDigits: d }));
const round = (x, step) => Math.round(x / step) * step;
const COMPASS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"], compass = (az) => COMPASS[Math.round((((az % 360) + 360) % 360) / 45) % 8];
const q = new URLSearchParams(location.search), reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const year = new Date().getFullYear();

const S = { site: null, plan: null, sc: null, abort: null, run: 0, playing: false, raf: 0 };
// The public pavilion uses the embedded twin renderer. Avoid fetching a
// second copy of Three.js, SSAO and the LiDAR scene for that journey.
let study;
const expand = $("#sceneExpand");
const canExpand = window === window.top && !document.documentElement.matches(".clean,.roof-plate");
let returnScroll = 0;
function focusScene(on) {
  if (on === document.body.classList.contains("sun-focus")) return;
  if (on) returnScroll = window.scrollY;
  document.body.classList.toggle("sun-focus", on);
  expand.setAttribute("aria-expanded",String(!on));
  expand.querySelector("span").textContent = on ? "Show details" : "Expand view";
  if (on) $(".hero").scrollIntoView({block:"start", behavior:"instant"});
  else window.scrollTo({top:returnScroll,behavior:"instant"});
}
expand.addEventListener("click",()=>focusScene(!document.body.classList.contains("sun-focus")));
function restoreScene(e){
  if (e.key !== "Escape" || !document.body.classList.contains("sun-focus")) return;
  focusScene(false);
  expand.focus({preventScroll:true});
}
window.addEventListener("keydown", restoreScene);
$(".skip").addEventListener("click",()=>focusScene(false));
for(const bar of document.querySelectorAll('.sunbar')){
  const opts=bar.querySelector('details.opts')
  $("#find").before(opts)
  const sync=()=>opts.hidden=bar.hidden
  new MutationObserver(sync).observe(bar,{attributes:true,attributeFilter:['hidden']})
  sync()
}
window.__roof = S; // for checks

// ---- the sun controls ------------------------------------------------------------------------------------------------------------------
const doyDate = (doy) => { const d = new Date(Date.UTC(year, 0, doy)); return { month: d.getUTCMonth() + 1, day: d.getUTCDate() }; };
const sunInstant = () => { const { month, day } = doyDate(+$("#day").value); return new Date(nzMidnight(year, month, day).getTime() + +$("#min").value * 60e3); };
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
function sunChanged() {
  study?.date(doyDate(+$("#day").value));
  const d = sunInstant(); $("#dayOut").textContent = nzDayLabel(d); $("#minOut").textContent = hhmm(+$("#min").value) + " NZ time";
  if (!S.sc) return; S.sc.setSun(d); const p = S.sc.sunPos; let line = p.elevation > 0 ? `Sun ${p.elevation.toFixed(0)}° up, bearing ${p.azimuth.toFixed(0)}° (${compass(p.azimuth)})` : "Sun below the horizon";
  if (S.plan?.panels.length && p.elevation > 0) { const v = sunVector(p); let lit = 0; for (const pn of S.plan.panels) { const cos = v[0] * pn.normal[0] + v[1] * pn.normal[1] + v[2] * pn.normal[2]; if (cos > 0 && panelPoints(pn).filter((pt, i) => i % 2 === 0).some((pt) => !blocked(S.site.dsm, pt[0], pt[1], pt[2], v))) lit++; }
    line += ` · ${lit} of ${S.plan.panels.length} panels in direct sun`; }
  $("#readout").textContent = line;
}
for (const id of ["day", "min"]) $("#" + id).addEventListener("input", sunChanged);
for (const b of document.querySelectorAll("[data-doy]")) b.addEventListener("click", () => { $("#day").value = b.dataset.doy; $("#min").value = 12 * 60 + 40 + (+b.dataset.doy > 300 || +b.dataset.doy < 40 ? 60 : 0); sunChanged(); });
$("#heat").addEventListener("change", (e) => { S.sc?.setHeat(e.target.checked); $("#legend").hidden = !e.target.checked || !S.plan?.panels.length; });
// the options popover closes on a tap outside it or Escape
for (const d of document.querySelectorAll("details.opts")) { document.addEventListener("pointerdown", (e) => { if (d.open && !d.contains(e.target)) d.open = false; }); d.addEventListener("keydown", (e) => { if (e.key === "Escape") { d.open = false; d.querySelector("summary").focus(); } }); }
$("#paths").addEventListener("change", (e) => S.sc?.setPaths(e.target.checked));
$("#propertyLayer").addEventListener("change",(e)=>S.sc?.setPropertyVisible(e.target.checked));
function clearProperty(){
  $("#propertyControl").hidden=true; $("#propertyInfo").hidden=true;
}
function showProperty(property){
  const n=property?.outlines?.length||0;
  $("#propertyControl").hidden=!n; const info=$("#propertyInfo"); info.hidden=false;
  info.replaceChildren();
  const link=document.createElement("a");link.href="https://data.linz.govt.nz/layer/122657-nz-property-boundaries/";link.target="_blank";link.rel="noopener";link.textContent="LINZ NZ Property Boundaries";
  const message=n?"Rose lines show mapped property boundaries at the selected point. Visual context only, not a survey or an input to the solar estimate.":property?.status==="available"?"No mapped property boundary at this point.":"Property boundary lookup unavailable.";
  info.append(document.createTextNode(message+" "),link,document.createTextNode(" · CC BY 4.0"));
}
async function getProperty(lat,lon,signal){
  try{
    const sig=signal?AbortSignal.any([signal,AbortSignal.timeout(8000)]):AbortSignal.timeout(8000);
    const response=await fetch("/api/garden-site",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({mode:"property",lat,lon}),signal:sig,cache:"no-store"});
    if(response.ok)return (await response.json()).property;
  }catch{}
  return null;
}
$("#clay").addEventListener("change", (e) => S.sc?.setClay(e.target.checked));
const setPlay = (on) => { S.playing = on; $("#play").setAttribute("aria-pressed", String(on)); $("#play .sr").textContent = on ? "Pause" : "Play the day"; };
$("#play").addEventListener("click", () => {
  setPlay(!S.playing); if (!S.playing) return cancelAnimationFrame(S.raf);
  let last = performance.now(); const step = (t) => { const dt = t - last; last = t; let m = +$("#min").value + dt * 0.09; if (m > 1439) m = 0; $("#min").value = m; sunChanged(); S.raf = requestAnimationFrame(step); }; S.raf = requestAnimationFrame(step);
});

// ---- loading a place --------------------------------------------------------------------------------------------------------------------
const badge = (t, load) => { $("#badge").innerHTML = (load ? '<i class="ld" aria-hidden="true"></i>' : "") + esc(t); };
// Never show the illustrative pavilions as a measured address while data
// is arriving. Only instantiate their picture if the view cannot open.
function exampleImage(){
  const tpl = $("#fallbackImage");
  if(tpl)tpl.replaceWith(tpl.content.cloneNode(true));
  document.documentElement.classList.add("poster-on");
  $("#credit").textContent=S.study?"Example still · Timber pavilion study":"Example still · Timber pavilions · Separate from the selected roof";
}
const AERIAL = "Simulation · LINZ aerial photo laid over LINZ laser heights";
const setLive = (on) => {
  document.documentElement.classList.toggle("live", on);
  expand.hidden = !on || !canExpand;
  if (!on && document.body.classList.contains("sun-focus")) focusScene(false);
  if (on && canExpand && S.twin) S.twin.frame.contentWindow.addEventListener("keydown", restoreScene);
  $("#credit").textContent = on ? (S.site?.seen ? AERIAL : "Simulation · Drawn live in your browser")
    : "Sun path · illustration";
};
function disposeRoof() {
  if (!S.sc) return;
  S.sc.canvas.removeEventListener("pointerdown", pd);
  S.sc.canvas.removeEventListener("pointerup", pu);
  S.sc.dispose();
  S.sc = null;
}
function resetView(isStudy) {
  S.ready = false; S.study = isStudy; S.site = S.plan = S.twin = null;
  delete document.documentElement.dataset.ready;
  document.documentElement.classList.remove("poster-on");
  setLive(false); setPlay(false); cancelAnimationFrame(S.raf);
  study?.clear(); clearProperty();
  $("#legend").hidden = $("#roofs").hidden = $("#twinControls").hidden = $("#measuredControls").hidden = true;
  $("#twinView").replaceChildren(); $("#twinView").hidden = true; $("#gl").hidden = isStudy;
  $("#sampleStudy").setAttribute("aria-pressed", String(isStudy));
  $("#methodBody").textContent = $("#sourcesBody").textContent = "Choose a roof to see the method and sources for that site.";
  $("#roofTable").replaceChildren(); $("#readout").textContent = "";
  $("#monthBody").innerHTML = MONTH_EMPTY;
  $("#addrMsg").textContent = "";
}
const MONTH_EMPTY = '<p class="band-p">Choose a New Zealand roof to see its months. The timber pavilion study is a design view: it has no measured place, so no yield is worked out for it.</p>';
export async function choose(lat, lon, label) {
  resetView(false);
  $("#clay").disabled = $("#heat").disabled = false;
  S.abort?.abort(); const ctl = (S.abort = new AbortController()), run = ++S.run; badge("Reading LINZ's LiDAR", true);
  $("#kind").textContent = "Likely generation"; $("#result").innerHTML = `<p class="place">${esc(label || "Your point")}</p><p class="rs-msg">Reading the roof, the sun and the aerial photo for this place: ${phone() ? "about 4" : "about 6"} MB from LINZ, in your browser.</p>`;
  const propertyRead=getProperty(lat,lon,ctl.signal);
  // the picture of the place is for the eye only: if LINZ has none, or it does not answer, the ground and roofs are drawn instead
  const photo = readPhoto({ lat, lon, ...toNZTM(lat, lon) }, 90, phone() ? 0.3 : 0.15, { signal: ctl.signal }).catch((e) => { if (!ctl.signal.aborted) console.warn("Aerial photo unavailable", e); return null; });
  try {
    const site = await loadSite(lat, lon, { signal: ctl.signal, onStage: (t) => run === S.run && badge(t, true) }); if (run !== S.run) return;
    if (!site.chosen) throw new Error("LINZ has no building outline within 40 m of that point. Pick a point on or beside a building.");
    S.site = site; site.photo = photo; site.label = label || null; await work(site, site.chosen, run);
    propertyRead.then((property)=>{
      if(S.site!==site||!S.ready||S.study||ctl.signal.aborted)return;
      site.property=property;showProperty(property);S.sc?.buildProperty(property);S.sc?.setPropertyVisible($("#propertyLayer").checked);
    });
  } catch (e) {
    if (run !== S.run || ctl.signal.aborted) return;
    disposeRoof(); S.site = S.plan = null;
    exampleImage(); badge("Could not read this place");
    const reason = e instanceof TypeError ? "The site data could not be reached. Try again or choose a different roof." : e.message;
    $("#result").innerHTML = `<p class="place">${esc(label || "Your point")}</p><p class="rs-msg" role="alert">${esc(reason)}</p><p class="rs-msg">No estimate for this place.</p>`;
    daylightPlan();
  }
}
const phone = () => matchMedia("(max-width:700px)").matches;
/** the aerial photo, laid over the drawn ground and roofs when it arrives, then a sharper piece round the chosen building */
async function showPhoto(site, building) {
  const wide = await site.photo; if (S.site !== site || site.chosen !== building || !S.sc) return; S.sc.setPhoto(wide); photoCredit(site, wide); if (!wide) return;
  const r = building.rings[0], es = r.map((p) => p[0]), ns = r.map((p) => p[1]), e = (Math.min(...es) + Math.max(...es)) / 2, n = (Math.min(...ns) + Math.max(...ns)) / 2, half = Math.max(16, Math.min(40, Math.max(Math.max(...es) - Math.min(...es), Math.max(...ns) - Math.min(...ns)) / 2 + 5));
  const here = () => S.site === site && site.chosen === building && S.sc;
  readPhoto({ ...site.point, e, n }, half, half > 24 ? 0.15 : 0.075, { only: wide.set }).then((close) => { if (close && here()) S.sc.setPhoto(wide, close); }).catch(() => {});
  site.country ??= Promise.all([readPhoto(site.point, 640, phone() ? 2 : 1, { only: wide.set }), readRelief(site.point, 640)]).catch(() => []);
  site.country.then(([far, relief]) => { if (here()) S.sc.setCountry(far, relief); });
}
function photoCredit(site, p) {
  site.seen = p; if (p && document.documentElement.classList.contains("live")) $("#credit").textContent = AERIAL;
  const el = $("#photoSource"); if (el) el.innerHTML = p ? `<b>Aerial photo.</b> ${esc(p.title)}, ${esc(p.by)}, from Toitū Te Whenua LINZ's open imagery; accessed today in your browser. Licence: <a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener">CC BY 4.0</a>. For the picture only: no number on this page comes from it.` : "<b>Aerial photo.</b> LINZ has none here that could be read, so the ground and roofs are drawn.";
}
async function work(site, building, run) {
  badge("Reading the roof planes", true); await new Promise((r) => setTimeout(r, 30));
  const plan = await analyse({ dsm: site.dsm, point: site.point, climate: site.climate, rings: building.rings }, { onProgress: (t) => run === S.run && badge(t, true) }); if (run !== S.run) return;
  site.chosen = building; S.plan = plan;
  // The monthly analysis is independent of the graphics context.
  render(site, plan); $("#roofs").hidden = false;
  try {
    const [{ RoofScene }, { siteStudy }] = await Promise.all([
      import("./scene.mjs?v=photo1"), import("./src/site-controls.mjs")
    ]);
    if (run !== S.run) return;
    study ??= siteStudy($("#siteStudy"),year);
    if (!S.sc) { S.sc = new RoofScene($("#gl"), { tier: matchMedia("(max-width:700px)").matches ? "low" : "high", frame: frameShift }); S.sc.canvas.addEventListener("pointerdown", pd); S.sc.canvas.addEventListener("pointerup", pu); }
    S.sc.setPhoto(null); S.sc.setSite(site, plan); showPhoto(site, building); S.sc.setPropertyVisible($("#propertyLayer").checked); S.sc.setHeat($("#heat").checked); S.sc.setPaths($("#paths").checked); S.sc.setClay($("#clay").checked); $("#legend").hidden = !$("#heat").checked || !plan.panels.length;
    study.date(doyDate(+$("#day").value));
    study.load(site,plan,S.sc);
    await S.sc.renderer.compileAsync?.(S.sc.scene,S.sc.camera);
    if(run!==S.run)return;
    badge(site.label || "Chosen roof"); sunChanged(); $("#measuredControls").hidden = false; setLive(true); S.ready = true; document.documentElement.dataset.ready = "1";
  } catch (err) {
    if (run !== S.run) return;
    console.warn("Roof view unavailable", err);
    S.ready = false; delete document.documentElement.dataset.ready;
    setLive(false); study?.clear(); disposeRoof(); $("#measuredControls").hidden = $("#legend").hidden = true;
    exampleImage(); badge("3D unavailable · See the monthly results below");
    $("#roofTable .change-roof")?.remove();
    daylightPlan();
  }
}
/** The timber pavilion design study: opened by its button, ?study=pavilion, ?studyHour or the homepage plate. The bare route opens the measured landmark so the estimate shows first. */
// PostMessage bridge for embedded solar plate view.
const plateOrigin=(()=>{
 if(!document.documentElement.classList.contains('roof-plate')||parent===window||!document.referrer)return null;
 const url=new URL(document.referrer);
 if(url.origin===location.origin)return url.origin;
 if(url.protocol==='https:'&&(/^(www\.)?assembl\.co\.nz$/.test(url.hostname)||/^[a-z0-9-]+\.assembl-home\.pages\.dev$/.test(url.hostname)))return url.origin;
 return null;
})();
function frameShift() { return 0; }
const studySun = $("#studySun");
function linkedStudyHour() {
  const values = q.getAll("studyHour");
  if (values.length !== 1 || !/^\d{1,2}$/.test(values[0])) return null;
  const hour = Number(values[0]);
  return hour >= Number(studySun.min) && hour <= Number(studySun.max) ? hour : null;
}
// Keep a second, explicitly illustrative study accessible while the
// detailed renderer starts or falls back. Carry just the selected hour.
function daylightPlan(hour){
 const link=document.createElement('a'),codec=journeys.seasons.codec
 link.href='/showrooms/studies/?scene=seasons&view=plan#decision='+codec.pack({...codec.make(),clock:(hour??14)*4})
 link.className='rs-chipbtn';link.id='shadePlan'
 link.style.cssText='display:inline-flex;align-items:center;padding:12px 14px;margin-top:8px;text-decoration:none'
 link.textContent='Try a different example in 2D · Auckland sun and shade ↗'
 $("#result").append(link)
}
async function showSampleStudy(initialHour=null){
 S.abort?.abort(); const run=++S.run;
 resetView(true);
 disposeRoof();
 $("#clay").checked=$("#heat").checked=false; $("#clay").disabled=$("#heat").disabled=true;
 badge("Timber pavilion study"); $("#kind").textContent="Design study";
 $("#result").innerHTML='<p class="place">Two timber pavilions</p><p class="rs-msg">Explore the proposed buildings when the 3D view opens, or try an illustrated sun study.</p>';
 daylightPlan(initialHour);
 try{
  if (!window.WebGL2RenderingContext) throw Error('WebGL 2 unavailable');
  const m=await import('./twin16a.mjs?v=roof-frame3');
  if(run!==S.run)return;
  const twin=await m.mountTwin16a($("#twinView"),()=>run===S.run,frameShift);
  if(run!==S.run)return;
  S.twin=twin;
  const panels=Object.values(S.twin.units).reduce((a,b)=>a+b,0);
  $("#twinControls").hidden=false; $("#showSolar").checked=true;
  if(initialHour!==null){
    studySun.value=initialHour;
    studySun.dispatchEvent(new Event("input"));
  }else{
    studySun.value=new Intl.DateTimeFormat("en-NZ",{timeZone:"Pacific/Auckland",hour:"numeric",hourCycle:"h23"}).format(S.twin.app.when);
    $("#studySunTime").textContent=studySun.value.padStart(2,"0")+":00";
  }
  badge("Timber pavilion study · design view");
  $("#result").innerHTML='<p class="place">Two timber pavilions, north-facing roofs</p><p class="big"><b>'+panels+'</b><span>illustrative panels</span></p><p class="sub">Slide the sun to compare morning and afternoon shade across the two roofs.</p><div class="tags"><span class="rs-chip a">Design study</span><span class="rs-chip">No yield worked out</span></div><details class="priv"><summary class="mono">What this study is</summary><p>Roof shapes and true north follow architectural study drawings and traced survey geometry. Building forms, terrain and plant placements are kept; roof, decking and landscape finishes are illustrative. The study has no verified place in this tool, so no yield or measured shade is worked out. For that, check a New Zealand address, a map point or the public landmark.</p></details>';
  $("#methodBody").innerHTML="<p>Design view only: illustrative panels on the north-facing slope of each roof, on traced survey terrain. The shade you see comes from the geometry shown, not from measured surroundings. Check a New Zealand roof above for the measured method.</p>";
  $("#sourcesBody").innerHTML="<p>Illustrative timber pavilion design study: traced survey terrain and architectural massing. Approximate Auckland-region sun. No address or parcel location is included.</p>";
  for (const b of ["#houseView","#roofView","#moduleView","#siteView"]) $(b).setAttribute("aria-pressed", String(b==="#houseView"));
  setLive(true); S.ready=true;document.documentElement.dataset.ready="1";
  if(document.documentElement.classList.contains('roof-plate')){
   if(plateOrigin)parent.postMessage({type:'assembl:plate-ready',hour:Number($('#studySun').value)},plateOrigin);
  }
 }catch(e){
  if(run!==S.run)return;
  S.twin = null; $("#twinControls").hidden = true;
  $("#twinView").replaceChildren();
  $("#twinView").hidden=true;
  exampleImage(); badge("Pavilion preview · still image");
  $("#result").innerHTML='<p class="place">Two timber pavilions</p><p class="rs-msg" role="status">This browser could not open the 3D study. Try the interactive sun and shade plan, or select Timber pavilion study to retry.</p>';
  daylightPlan(initialHour);
 }

}
$("#sampleStudy").addEventListener('click',()=>{if(!S.study||!S.ready)showSampleStudy();});
const seg=(id)=>{for(const b of ["#houseView","#roofView","#moduleView","#siteView"])$(b).setAttribute("aria-pressed",String(b===id));};
$("#moduleView").addEventListener("click",()=>{seg("#moduleView");S.twin?.reset('module');});
$("#roofView").addEventListener("click",()=>{seg("#roofView");S.twin?.reset();});
$("#siteView").addEventListener("click",()=>{seg("#siteView");S.twin?.reset('overview');});
$("#houseView").addEventListener("click",()=>{seg("#houseView");S.twin?.reset('home');});
$("#studySun").addEventListener("input",e=>{if(!S.twin)return;const hour=+e.target.value;
 const m=S.twin.app.when;
 const d=new Date(m); const dateParts=new Intl.DateTimeFormat("en-NZ",{timeZone:"Pacific/Auckland",year:"numeric",month:"numeric",day:"numeric"}).formatToParts(d);
 const get=k=>+dateParts.find(p=>p.type===k).value;
 S.twin.app.setSun(S.twin.app.constructor.nzToUTC(get("year"),get("month"),get("day"),hour));
 $("#studySunTime").textContent=String(hour).padStart(2,"0")+":00";
});
$("#showSolar").addEventListener("change",e=>{if(S.twin){
  S.twin.overlay.visible=e.target.checked;
  S.twin.app.controls?.dispatchEvent({type:'change'});
}});
// click a building in the 3D view to work on that one
let pdown = null; const pd = (e) => { pdown = { x: e.clientX, y: e.clientY, t: performance.now() }; };
const pu = async (e) => { if (!pdown || Math.hypot(e.clientX - pdown.x, e.clientY - pdown.y) > 5 || performance.now() - pdown.t > 450) return; const hit = S.sc.pick(e.clientX, e.clientY); pdown = null; if (!hit || study?.place(hit)) return;
  const b = S.site.buildings.filter((x) => inRings(hit.e, hit.n, x.rings)).sort((a, c) => a.areaM2 - c.areaM2)[0]; if (!b || b === S.site.chosen) return; const run = ++S.run; try { await work(S.site, b, run); } catch (err) { badge("Could not work out that roof"); } };

// ---- the answer ---------------------------------------------------------------------------------------------------------------------------
function chart(plan) {
  const W = 560, H = 210, pad = 26, base = H - 24, max = Math.max(...plan.monthlyClear, 1), bw = (W - pad * 2) / 12, top = 14;
  const nice = (() => { const raw = max / 3, p = 10 ** Math.floor(Math.log10(raw)), m = raw / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; })();
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Monthly generation in kWh, with and without the shade of neighbours and trees">`;
  for (let v = nice; v <= max; v += nice) { const y = base - ((base - top) * v) / max; s += `<line x1="${pad}" x2="${W - 4}" y1="${y}" y2="${y}" stroke="rgba(16,38,46,.08)"/><text x="${pad - 6}" y="${y + 3}" text-anchor="end">${nf(v)}</text>`; }
  plan.monthly.forEach((v, m) => { const x = pad + m * bw + 4, h = ((base - top) * v) / max, hc = ((base - top) * plan.monthlyClear[m]) / max;
    s += `<rect x="${x}" y="${base - hc}" width="${bw - 8}" height="${hc}" rx="3" fill="none" stroke="#0c8790" stroke-width="1.2" stroke-dasharray="3 2.5"/><rect x="${x + 2}" y="${base - h}" width="${bw - 12}" height="${h}" rx="3" fill="#10262e"/><text x="${x + (bw - 8) / 2}" y="${H - 6}" text-anchor="middle">${MONTHS[m].slice(0, 3)}</text>`; });
  s += `<line x1="${pad}" x2="${W - 4}" y1="${base}" y2="${base}" stroke="rgba(16,38,46,.25)"/></svg>`;
  return `<div class="chartcard">${s}<p class="key"><span><i class="k1"></i>With the real shade of neighbours, trees and the roof's own parts</span><span><i class="k2"></i>A clear horizon</span></p></div>`;
}
function monthTable(plan) {
  const rows = plan.monthly.map((v, m) => `<tr><td>${MONTHS[m]}</td><td>${nf(v)}</td><td>${nf(plan.monthlyClear[m])}</td></tr>`).join("");
  return `<details><summary>Monthly numbers, kWh</summary><div class="rs-scroll"><table class="rs-tbl"><thead><tr><th>Month</th><th>With shade</th><th>Clear horizon</th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
}
function render(site, plan) {
  const t = plan.totals, place = esc(site.label || "Chosen roof");
  if (!t.panels) {
    $("#result").innerHTML = `<p class="place">${place}</p><p class="sub" role="status">No panels fit on this roof under the rules used: ${plan.planes.length ? "each plane is too small, too steep or gets too little sun" : "LiDAR shows no flat plane big enough"}. Nothing is estimated in their place.</p><div class="tags"><span class="rs-chip m">Roof and shade: measured</span></div>`;
    $("#monthBody").innerHTML = `<p class="band-p">No panels fit on this roof under the rules used, so there are no months to show. The planes found are listed below.</p>`;
  } else {
    const kwh = `about ${nf(round(t.annualKwh, 50))} kWh`;
    $("#result").innerHTML = `<p class="place">${place}</p>
      <p class="big"><b id="kwh">${kwh}</b><span>a year</span></p>
      <p class="sub">From ${t.panels} panels (${nf(t.kwp, 1)} kW) on average weather.</p>
      <div class="stats"><div><b>${nf(t.kwhPerKwp, 0)}</b><span>kWh per kW</span></div><div><b>${nf(t.shadeLossShare * 100, 0)} %</b><span>lost to shade</span></div><div><b>${nf(t.areaM2, 0)} m²</b><span>of panel</span></div></div>
      <div class="tags"><span class="rs-chip e">Estimate</span><span class="rs-chip m">Roof and shade: measured</span></div>`;
    $("#monthBody").innerHTML = `<div class="month-grid">${chart(plan)}<div class="totals"><div class="bigline"><b>${kwh}</b><span>a year from ${t.panels} panels, ${nf(t.kwp, 1)} kW, on average weather</span></div><p>Shade from neighbours, trees and the roof's own parts takes about ${nf(t.shadeLossShare * 100, 0)} % of what a clear horizon would give. A run of real years would vary: NASA's page gives no uncertainty figure for its sunlight data, so none is invented here.</p>${monthTable(plan)}<p><span class="rs-chip e">Estimate</span> <span class="rs-chip m">Roof and shade: measured</span> <span class="rs-chip p">Sunlight: published</span></p></div></div>`;
  }
  const rows = plan.planes.map((p) => `<tr class="${p.usable ? "used" : ""}"><td>${p.id + 1}</td><td data-k="Faces">${compass(p.azimuth)}<small>${p.azimuth.toFixed(0)}° bearing</small></td><td data-k="Pitch">${p.pitch.toFixed(0)}°</td><td data-k="Roof area">${nf(p.areaRoofM2, 0)} m²</td><td data-k="Sunlight">${nf(p.yearShare * 100, 0)} %<small>of the best roof here</small></td><td data-k="Panels">${p.usable ? `<b>${p.panels.length} panels</b>` : `not used<small>${esc(p.why)}</small>`}</td></tr>`).join("");
  const count = plan.panels.length;
  const panelTotal = (count * 359).toLocaleString('en-NZ',{style:'currency',currency:'NZD'});
  $("#roofTable").innerHTML = `<p class="planes-intro"><b>Panel supply · NZD</b><br>
    ${count} × NZ$359 = ${panelTotal} · <a href="https://www.batteryworx.co.nz/products/trina-430w-vertex-s-module" target="_blank" rel="noopener noreferrer">BatteryWorx Trina Vertex S+ 430 W ↗</a><br>
    Retail reference · 13 Dec 2026 · confirm GST and stock. Excludes installation, freight, inverter, rails and electrical work.</p><p class="planes-intro">${plan.planes.length} flat patches found in LINZ's cells inside ${site.chosen.name ? esc(site.chosen.name) + "'s" : "the"} outline (${site.chosen.areaM2} m² on the ground, ${site.how}). ${nf((plan.cellsInPlanes / Math.max(1, plan.insideCells)) * 100, 0)} % of the outline's cells belong to a plane; ridges, edges, chimneys and trees over the roof do not, and panels keep clear of them. <span class="change-roof">Tap another building in the 3D view to work on it instead.</span> A person confirms every plane before it is trusted.</p>
    <div class="tablecard planes"><div class="rs-scroll"><table class="rs-tbl"><thead><tr><th>#</th><th>Faces</th><th>Pitch</th><th>Roof area</th><th>Sunlight</th><th>Panels</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
  method(site, plan); sources(site); if (site.seen !== undefined) photoCredit(site, site.seen);
}
function method(site, plan) {
  $("#methodBody").innerHTML = `<div class="rs-two"><div>
    <h3>Measured</h3><ul>
      <li><b>The roof.</b> LINZ's 1 m LiDAR surface heights inside the building's outline. A plane is a patch of cells that agree on one slope (within 0.15 m over a 3 × 3 block, 8° between neighbours). Its pitch and the way it faces are fitted to those cells.</li>
      <li><b>Shade.</b> For each panel and each step of the year, a line is walked from the panel toward the sun across the LiDAR surface, up to ${ASSUME.reach} m. If any cell stands more than ${ASSUME.shadeTolerance} m above the line, the sun's direct light is blocked. The sky's scattered light is cut by the same surface, by the share of sky each panel can see.</li>
      <li><b>The sun.</b> Its position at every step of twelve typical days (one per month, Klein 1977), by the Meeus low-precision method (about 0.01°). Checked against Meeus's worked example and an independent library in the tests.</li></ul>
    <h3>Published</h3><ul><li><b>Sunlight for the place.</b> NASA POWER's 25-year monthly means of direct, scattered and total sunlight on level ground, and air temperature, for the half-degree cell nearest the point (${nf(site.climate.grid.lat, 1)}, ${nf(site.climate.grid.lon, 1)}). Satellite and model data, not a measurement at your roof.</li></ul></div><div>
    <h3>Assumed (and set here, not found)</h3><ul>
      <li>Panel: ${PANEL.watts} W, ${PANEL.w} × ${PANEL.l} m, ${(ASSUME.moduleEfficiency * 100).toFixed(1)} % efficient, lying ${(PANEL.standoff * 100).toFixed(0)} cm off the roof. Power falls ${(Math.abs(ASSUME.tempCoeffPerK) * 100).toFixed(2)} % per °C of cell temperature above 25 °C; cell temperature from air temperature and NOCT ${ASSUME.noct} °C.</li>
      <li>System losses ${(ASSUME.systemLosses * 100).toFixed(0)} % (wiring, mismatch, dirt, inverter): the default NREL's PVWatts uses. No battery, no export limits, no degradation with age.</li>
      <li>Ground reflects ${(ASSUME.albedo * 100).toFixed(0)} % of sunlight; sky light is taken as even across the sky; glass reflection by the ASHRAE angle rule (b0 ${ASSUME.b0}).</li>
      <li>A plane is used if it gets at least ${(ASSUME.usableShare * 100).toFixed(0)} % of the yearly power of the best possible roof here (north-facing, ${plan.best.tilt}° tilt, no shade) and is under 70° steep. Panels sit in rows, ${0.25} m clear of the plane's edge, on cells that belong to the plane.</li>
      <li>Flat roofs get panels lying flat on the roof, not tilted on frames.</li>
      <li>The month's sunlight is spread over a typical day by a clear-sky shape (Meinel and Meinel) and scaled to NASA's monthly total. That puts average sunlight where a clear day would put it; it carries no real hour-by-hour cloud.</li></ul>
    <h3>How the 3D view is drawn</h3><ul><li>Buildings are LINZ outlines raised from the LiDAR ground model to the roof read from the surface, drawn as the flat faces found there and cut where those faces cross. LINZ's aerial photo lies over the ground and the roofs, so their colours are what the camera saw on the day it flew. The walls are plain and stand 0.4 m in from the edge of the roof: neither is measured. Trees are grown from the canopy height (surface minus ground): each top is the measured top and each crown is as wide as the canopy stays above half that height; where the crown starts is assumed. Leaves take their colour from the photo. Clouds are drawn. The sums do not use the drawing; they walk the measured surface. Turn on "Measured LiDAR surface" under Options to see it.</li></ul>
    <h3>What it cannot see</h3><ul><li>Anything LINZ's survey does not hold: trees grown or felled since it was flown, new buildings, roof fittings under about 1 m, glass, or dirt. Hills beyond ${ASSUME.reach} m, or beyond the square read (${site.dsm.n} m wide), are ignored. Roof materials, structure, wiring, consents and the meter are not checked.</li></ul></div></div>`;
}
function sources(site) {
  const sv = site.surface.values.survey, c = site.climate, lic = site.surface.licence;
  $("#sourcesBody").innerHTML = `<p><span class="rs-chip m">Measured</span><span class="rs-chip p">Latest published</span><span class="rs-chip e">Estimate</span><span class="rs-chip a">Assumed</span></p><ul>
    <li><span class="rs-chip m">Measured</span> <b>LiDAR heights.</b> ${esc(sv?.title ?? site.surface.label)}, flown ${esc(sv?.captured?.from ?? "")} to ${esc(sv?.captured?.to ?? site.surface.asOf)}; LINZ New Zealand Elevation open data, 1 m surface model, vertical datum NZVD2016. Read in your browser from LINZ's public bucket. ${esc(lic?.attribution ?? "")} Licence: <a href="${esc(lic?.url)}" rel="noopener">CC BY 4.0</a>. A survey from the air, not a site survey by a licensed surveyor.</li>
    <li><span class="rs-chip m">Measured</span> <b>Building outline.</b> LINZ NZ Building Outlines, layer last edited ${esc(site.outlinesAsOf ?? "date not given")}${site.chosen.capturedTo ? `, this outline from imagery to ${esc(site.chosen.capturedTo)}` : ""}; about ±1 m, roofs of 10 m² and over. ${esc(OUTLINE_CREDIT)} Licence: CC BY 4.0.</li>
    <li><span class="rs-chip p">Latest published</span> <b>Sunlight and temperature.</b> NASA Langley Research Center POWER Project, climatology API ${esc(c.version ?? "")}, ${esc(c.period)}, MERRA-2 and CERES SYN1deg data, cell ${nf(c.grid.lat, 1)}, ${nf(c.grid.lon, 1)}; accessed ${esc(c.accessed)}. NASA's referencing page states no licence or formal terms and asks that the service, version and date accessed are named, as here. NIWA's SolarView was looked at and not used: it has no open licence or open data feed.</li>
    <li><span class="rs-chip m">Measured</span> <b>The sun.</b> Computed here from astronomy (Meeus), no data source. New Zealand clock time by the Pacific/Auckland time zone rules.</li>
    <li><span class="rs-chip e">Estimate</span> <b>Yearly generation.</b> Worked out on this page from the above and the assumptions in the method. An estimate for an average year, not a guarantee, quote or design.</li>
    <li id="photoSource"><b>Aerial photo.</b> Reading it.</li>
    <li><b>Address search</b> (only if used): LINZ NZ Addresses. ${esc(ADDRESS_CREDIT)} <b>Map:</b> © OpenStreetMap contributors, <a href="https://www.openstreetmap.org/copyright" rel="noopener">ODbL</a>. <b>Maths and code:</b> assembl lab, <code>roof-solar/</code>; panels sized by assumption, not a product. LiDAR reading code is the plan page's LINZ reader.</li></ul>`;
}

// ---- address search ----------------------------------------------------------------------------------------------------------------------
{
  const input = $("#addr"), list = $("#addrList"), msg = $("#addrMsg"); let matches = [], at = -1, timer, ctl, n = 0;
  const open = (o) => { list.hidden = !o; input.setAttribute("aria-expanded", String(o)); if (!o) { at = -1; input.removeAttribute("aria-activedescendant"); } };
  const act = (i) => { at = i; list.querySelectorAll("li").forEach((li, j) => li.setAttribute("aria-selected", String(j === i))); if (i >= 0) input.setAttribute("aria-activedescendant", "ao" + i); };
  const pick = (i) => { const m = matches[i]; if (!m) return; open(false); input.value = m.address; msg.textContent = "Reading that place."; $("#mapBtn").focus?.(); choose(m.lat, m.lon, "Your address"); };
  input.addEventListener("input", () => { clearTimeout(timer); ctl?.abort(); const my = ++n; open(false); matches = []; const w = input.value.trim(); if (w.length < 4) { open(false); msg.textContent = ""; return; } timer = setTimeout(async () => { ctl = new AbortController(); msg.textContent = "Searching LINZ addresses."; try { const r = await askAddress(w, ctl.signal); if (my !== n) return; matches = r.matches;
    list.innerHTML = matches.map((m, i) => { const c = m.address.indexOf(","); return `<li id="ao${i}" role="option" aria-selected="false" data-i="${i}">${esc(c < 0 ? m.address : m.address.slice(0, c))}<small>${esc(c < 0 ? "" : m.address.slice(c + 1).trim())}</small></li>`; }).join(""); open(matches.length > 0); msg.textContent = matches.length ? `${matches.length} match${matches.length > 1 ? "es" : ""}${r.more ? ", more not shown" : ""}. ${ADDRESS_CREDIT}` : "No current address matches. Check the number and street, or pick on the map."; } catch (e) { if (my === n && e?.name !== "AbortError") msg.textContent = e.message; } }, 300); });
  input.addEventListener("keydown", (e) => { if (e.key === "ArrowDown") { e.preventDefault(); if (!list.hidden) act(Math.min(matches.length - 1, at + 1)); } else if (e.key === "ArrowUp") { e.preventDefault(); if (!list.hidden) act(Math.max(0, at - 1)); } else if (e.key === "Enter" && at >= 0) { e.preventDefault(); pick(at); } else if (e.key === "Escape") open(false); });
  list.addEventListener("mousedown", (e) => { const li = e.target.closest("li"); if (li) { e.preventDefault(); pick(+li.dataset.i); } });
  input.addEventListener("blur", () => setTimeout(() => open(false), 150));
}
// ---- map and landmark -----------------------------------------------------------------------------------------------------------------------
let map = null;
$("#mapBtn").addEventListener("click", () => { const w = $("#mapWrap"), o = w.hidden; w.hidden = !o; $("#mapBtn").setAttribute("aria-expanded", String(o)); if (o && !map) map = mapLite($("#map"), { lat: S.site?.point.lat ?? LANDMARK.lat, lon: S.site?.point.lon ?? LANDMARK.lon, zoom: 17, onPick: (lat, lon) => { if (!inNZ(lat, lon)) { $("#addrMsg").textContent = "That point is outside New Zealand's main islands."; return; } choose(lat, lon, "Your point"); } }); });
$("#landmark").addEventListener("click", () => { choose(LANDMARK.lat, LANDMARK.lon, LANDMARK.name); map?.set(LANDMARK.lat, LANDMARK.lon, 17); });

// ---- start ---------------------------------------------------------------------------------------------------------------------------------
{
  const now = new Date(), start = q.get("d") ? +q.get("d") : Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 0)) / 864e5);
  $("#day").value = Math.max(1, Math.min(365, start)); $("#min").value = q.get("m") ? +q.get("m") : 15 * 60 + 30; sunChanged();
  const lat = parseFloat(q.get("lat")), lon = parseFloat(q.get("lon"));
  if (inNZ(lat, lon)) choose(lat, lon, "The point in the link"); else if(q.get("hero")==="1") showSampleStudy(14); else if(q.get("study")==="pavilion"||q.has("studyHour")||q.get("view")==="plate") showSampleStudy(linkedStudyHour()); else choose(LANDMARK.lat, LANDMARK.lon, LANDMARK.name);
}

addEventListener('message',event=>{
 if(event.source!==parent||event.origin!==plateOrigin||!plateOrigin)return;
 if(event.data?.type==='assembl:solar-hour' && S.ready && Number.isInteger(event.data.hour) && event.data.hour>=8 && event.data.hour<=18){
   $("#studySun").value=event.data.hour;
   $("#studySun").dispatchEvent(new Event('input',{bubbles:true}));
   parent.postMessage({type:'assembl:solar-hour-set',hour:Number($("#studySun").value)},plateOrigin);
 }
 if(event.data?.type==='assembl:roof-shot'&&['detail','home','overview'].includes(event.data.view))S.twin?.reset(event.data.view);
});

// ---- 1-click assembl. Studio Still PNG export ---------------------------------------------------------------------------------------------
function exportSolarStill(event) {
  if (!S.ready) return;
  const app = S.study ? S.twin?.app : null;
  // The pavilions live in their own same-origin frame, not on #gl. Draw
  // immediately before capture because WebGL may clear the back buffer.
  const cv = S.study ? app?.canvas : S.sc?.canvas;
  const button = event.currentTarget;
  if (!cv) return;
  try {
    if (app?.pipeline) app.pipeline.render();
    else if (app) app.renderer.render(app.scene, app.camera);
    else S.sc.draw();
    const out = document.createElement('canvas');
    out.width = cv.width;
    out.height = cv.height;
    const ctx = out.getContext('2d');
    ctx.drawImage(cv, 0, 0);
    const place = S.study ? 'Timber pavilion study (design view)' : (S.site?.label || 'Chosen roof');
    const kwh = !S.study && $('#kwh')?.textContent ? ' · ' + $('#kwh').textContent + ' a year (estimate)' : '';
    const stamp = new Date().toISOString().slice(0, 10);
    const title = 'assembl lab · Roof solar · ' + place + kwh + ' · ' + stamp;
    const size = Math.max(11, Math.round(out.width / 80));
    ctx.font = '600 ' + size + 'px "Instrument Sans", system-ui, sans-serif';
    const lines = [''];
    for (const word of title.split(' ')) {
      const last = lines.length - 1;
      const candidate = (lines[last] + ' ' + word).trim();
      if (ctx.measureText(candidate).width > out.width - size * 2) lines.push(word);
      else lines[last] = candidate;
    }
    const lineHeight = Math.ceil(size * 1.4), top = out.height - lineHeight * lines.length - size;
    ctx.fillStyle = 'rgba(16, 38, 46, 0.9)';
    ctx.fillRect(0, top, out.width, out.height - top);
    ctx.fillStyle = '#F5F1F2';
    lines.forEach((line, i) => ctx.fillText(line, size, top + lineHeight * (i + 1)));
    const a = document.createElement('a');
    a.download = 'assembl-roof-solar-' + stamp + '.png';
    a.href = out.toDataURL('image/png');
    a.click();
    button.textContent = 'Save a still (PNG)';
  } catch (error) {
    console.warn('Solar still export:', error);
    button.textContent = 'Could not save · Try again';
  }
}
$('#stillBtn')?.addEventListener('click', exportSolarStill);
$('#stillBtnStudy')?.addEventListener('click', exportSolarStill);
