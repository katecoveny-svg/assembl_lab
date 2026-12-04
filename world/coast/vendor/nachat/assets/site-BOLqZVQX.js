var e={ja:`なちゃっと水族館`,en:`Nachat's Aquarium`},t=`nachat.lang`,n=`gachi-fishing.lang`;function r(e){try{return localStorage.getItem(e)}catch{return null}}var i=(()=>{let e=r(t)??r(n);return e===`ja`||e===`en`?e:(navigator.language||`ja`).toLowerCase().startsWith(`ja`)?`ja`:`en`})();document.documentElement.lang=i;var a=[],o=()=>i;function s(e){i=e,document.documentElement.lang=e;try{localStorage.setItem(t,e)}catch{}for(let t of a)t(e)}function c(e){a.push(e),e(i)}var l=`
.site-home, .site-lang {
  position: fixed; top: 14px; z-index: 50;
  font: 500 13px/1 system-ui, 'Hiragino Sans', 'Yu Gothic UI', sans-serif;
  transition: opacity 0.8s;
}
.site-home {
  left: 14px; display: inline-flex; align-items: center; gap: 6px;
  padding: 8px 12px 8px 10px; border-radius: 999px;
  color: #dfe6ff; text-decoration: none; letter-spacing: 0.04em;
  background: rgba(6, 10, 26, 0.55); border: 1px solid rgba(170, 190, 255, 0.22);
  backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
}
.site-home:hover { background: rgba(20, 28, 60, 0.75); border-color: rgba(190, 205, 255, 0.5); }
.site-home svg { width: 14px; height: 14px; flex: none; }
.site-lang {
  right: 14px; display: inline-flex; padding: 3px; border-radius: 999px;
  background: rgba(6, 10, 26, 0.55); border: 1px solid rgba(170, 190, 255, 0.22);
  backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
}
.site-lang button {
  font: inherit; font-size: 12.5px; padding: 6px 12px; border: 0; border-radius: 999px;
  background: none; color: #9fadd8; cursor: pointer; letter-spacing: 0.03em;
}
.site-lang button:hover { color: #fff; }
.site-lang button[aria-pressed='true'] { background: rgba(140, 160, 255, 0.28); color: #fff; }
/* 消えている間は押せない（水槽の下のボタンと同じ。スマホで見えないボタンを押してしまわないように。タップ・マウスを動かせば出てくる） */
.site-chrome-hide { opacity: 0; pointer-events: none; }
.site-chrome-gone { display: none !important; }
`,u=!1;function d(){if(u)return;u=!0;let e=document.createElement(`style`);e.textContent=l,document.head.appendChild(e)}function f(t={}){d();let n=document.createElement(`a`);n.className=`site-home`,n.id=`home`,n.href=t.href??`./`;let r=document.createElement(`span`);return n.innerHTML=`<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3 5 8l5 5"/></svg>`,n.append(r),document.body.append(n),c(t=>{r.textContent=e[t],n.title=t===`ja`?`トップページへ`:`Back to the top page`}),n}function p(){d();let e=document.createElement(`div`);e.className=`site-lang`,e.id=`langSwitch`,e.setAttribute(`role`,`group`),e.setAttribute(`aria-label`,`Language / 言語`);let t=[[`ja`,`日本語`],[`en`,`English`]].map(([t,n])=>{let r=document.createElement(`button`);return r.type=`button`,r.textContent=n,r.lang=t,r.onclick=()=>s(t),e.append(r),[t,r]});return document.body.append(e),c(e=>t.forEach(([t,n])=>n.setAttribute(`aria-pressed`,String(t===e)))),e}function m(e,t){let n=()=>{for(let n of e)n.classList.toggle(`site-chrome-hide`,t.classList.contains(`hide`)),n.classList.toggle(`site-chrome-gone`,t.classList.contains(`gone`))};new MutationObserver(n).observe(t,{attributes:!0,attributeFilter:[`class`]}),n()}export{p as a,f as i,m as n,c as o,o as r,e as t};