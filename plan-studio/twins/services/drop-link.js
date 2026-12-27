// Plan to 4D (drop tool): once a plan is in, offer its services in the same tab, where the plan is kept for the session
(() => {
  const KEEP = "assembl-twin-dropped-plan";
  const panel = document.getElementById("panel"); if (!panel) return;
  const card = document.createElement("section"), a = document.createElement("a");
  card.className = "card"; card.hidden = true; card.innerHTML = "<h3>Services</h3><p>Pipes, ducts and cables for this plan: laid in 3D, clash-checked and pre-checked.</p>";
  a.className = "pill"; a.href = "/plan-studio/twins/services/?plan=dropped"; a.textContent = "Open services";
  card.append(a); panel.querySelector(".panel__top")?.after(card);
  const check = () => { let ok = false; try { ok = !!JSON.parse(sessionStorage.getItem(KEEP) || "null")?.plan?.buildings?.length; } catch { /* blocked */ } card.hidden = !ok; };
  check(); setInterval(check, 1500);
})();
