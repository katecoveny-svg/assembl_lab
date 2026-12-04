import{a as e,t}from"./quality-CLzVfoMz.js";var n=.035,r=matchMedia(`(max-width: 820px), (pointer: coarse)`),i=()=>matchMedia(`(pointer: coarse)`).matches?5:3.5,a=`
/* 下のボタンは 3 種類で見た目を分ける（groupButtons）：
   - 視点（全体・群れ・自由…）：1 つの枠にまとめた切り替え。選んでいるものだけ白く塗る
   - 体験（ガラスを叩く・餌をやる・イワシを入れる）：絵の付いた、暖かい色の角の丸い四角
   - 低画質：設定なので小さく控えめに。チェックボックス */
#shots {
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}
#shots .views {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  border-radius: 999px;
  border: 1px solid rgba(160, 180, 255, 0.22);
  background: rgba(8, 12, 30, 0.6);
  backdrop-filter: blur(6px);
}
#shots .views button {
  padding: 5px 13px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: #aab6e8;
  backdrop-filter: none;
  transition: background 0.2s, color 0.2s;
}
#shots .views button.on {
  background: rgba(225, 232, 255, 0.94);
  color: #0c1233;
}
#shots .views button.on small {
  opacity: 0.65;
}
#shots .acts {
  display: inline-flex;
  gap: 6px;
}
#shots .acts button {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 6px 13px 6px 10px;
  border-radius: 12px;
  border: 1px solid rgba(255, 196, 120, 0.45);
  background: rgba(48, 28, 10, 0.6);
  color: #ffe1bb;
  text-align: left;
  transition: background 0.2s, color 0.2s, box-shadow 0.2s, opacity 0.3s, transform 0.1s;
}
#shots .acts button svg {
  flex: none;
  width: 18px;
  height: 18px;
}
#shots .acts button:active {
  transform: scale(0.95);
}
/* ガラスを叩ける間 */
#shots .acts button.on {
  background: rgba(255, 178, 92, 0.9);
  border-color: #ffd7a3;
  color: #2b1600;
  box-shadow: 0 0 14px rgba(255, 170, 80, 0.45);
}
/* 餌をやったすぐあと（続けて押せない間。food.ts の addFeedButton） */
#shots .acts button.cool {
  opacity: 0.5;
}
@media (hover: hover) {
  #shots .views button:not(.on):hover {
    background: rgba(160, 180, 255, 0.12);
    color: #e2e8ff;
  }
  #shots .acts button:not(.on):hover {
    background: rgba(90, 54, 18, 0.7);
    color: #fff0dc;
  }
}
/* 低画質：字の大きさ・高さ・枠は、となりの視点の枠と同じにそろえる（前は字も箱も一回り小さく、枠もなくて、浮いて見えた） */
#shots label.qual {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  min-height: 34px;
  box-sizing: border-box;
  padding: 5px 14px 5px 11px;
  border-radius: 999px;
  border: 1px solid rgba(160, 180, 255, 0.22);
  background: rgba(8, 12, 30, 0.6);
  backdrop-filter: blur(6px);
  color: #aab6e8;
  cursor: pointer;
  user-select: none;
}
#shots label.qual input {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: 0;
  opacity: 0;
  pointer-events: none;
}
/* チェックの箱（前はオン・オフのスイッチだったが、どちらの状態か分からないと言われた。✓ なら一目で分かる） */
#shots label.qual .cb {
  flex: none;
  display: grid;
  place-items: center;
  width: 16px;
  height: 16px;
  box-sizing: border-box;
  border-radius: 4px;
  border: 1.5px solid rgba(170, 182, 232, 0.7);
  background: transparent;
  color: #0c1233;
  transition: background 0.15s, border-color 0.15s;
}
#shots label.qual .cb svg {
  width: 12px;
  height: 12px;
  opacity: 0;
  transition: opacity 0.15s;
}
#shots label.qual input:checked + .cb {
  background: rgba(225, 232, 255, 0.94);
  border-color: rgba(225, 232, 255, 0.94);
}
#shots label.qual input:checked + .cb svg {
  opacity: 1;
}
#shots label.qual input:focus-visible + .cb {
  outline: 2px solid #8ea2ff;
  outline-offset: 2px;
}
#shots label.qual:has(input:checked) {
  color: #e2e8ff;
  border-color: rgba(200, 212, 255, 0.45);
}
html[lang='ja'] #shots label.qual small { display: none; }
html[lang='en'] #shots label.qual .ja { display: none; }
/* 消えている間は押せない（見えないボタンを指で押してしまわないように）。そのタップは水槽に届き、それで下の操作が出てくる */
#ui.hide > * { pointer-events: none; }
#shots button, #shots label.qual { touch-action: manipulation; -webkit-tap-highlight-color: transparent; }

/* スマホ・タブレット（狭い画面・指で触る）：PC と同じ細い見た目のまま、真ん中にそろえる。
   水槽の名前と「ドラッグで回す…」の説明は出さない（前は 題と説明 → 視点 → 体験と低画質 の 3 段で、水槽が見えにくかった。
   名前は上の「なちゃっと水族館」とページで分かり、ドラッグで回すのは触れば分かる）。
   視点の切り替え・体験のボタン・低画質は 1 行に並べ、入らなければ折り返して 2 段にする。
   指で押せる高さ（36〜38px）だけ確保し、箱を太らせない（前は幅いっぱいの大きな箱で、重たく見えた）。画面の端の切り欠き・ホームバー（safe-area）をよける */
@media (max-width: 820px), (pointer: coarse) {
  #ui {
    left: calc(12px + env(safe-area-inset-left));
    right: calc(12px + env(safe-area-inset-right));
    bottom: calc(14px + env(safe-area-inset-bottom));
    flex-direction: column;
    flex-wrap: nowrap;
    align-items: center;
    gap: 10px;
  }
  #title {
    display: none;
  }
  #shots {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    gap: 8px;
    max-width: 100%;
  }
  #shots .views {
    max-width: 100%;
    box-sizing: border-box;
    background: rgba(8, 12, 30, 0.66);
  }
  #shots .views button {
    min-width: 0;
    min-height: 36px;
    padding: 6px 14px;
    font-size: 13px;
    white-space: nowrap;
  }
  #shots .acts button {
    min-height: 38px;
    padding: 6px 14px 6px 11px;
    font-size: 13px;
    white-space: nowrap;
  }
  #shots label.qual {
    min-height: 38px;
    gap: 7px;
    padding: 5px 9px 5px 12px;
    font-size: 13px;
    white-space: nowrap;
    background: rgba(8, 12, 30, 0.66);
  }
  .site-home, .site-lang {
    top: calc(12px + env(safe-area-inset-top)) !important;
  }
  .site-home { left: calc(12px + env(safe-area-inset-left)) !important; }
  .site-lang { right: calc(12px + env(safe-area-inset-right)) !important; }
}
/* 幅の狭いスマホ（320〜400px）：英語でも 1 行に入るよう、すき間を詰める（前は 360px までで、375px の英語では視点の列が画面からはみ出していた） */
@media (max-width: 400px) {
  #shots .views button { padding: 6px 10px; }
  #shots .acts button { padding: 6px 11px 6px 9px; }
}
/* さらに狭い（〜360px）：体験のボタンと低画質が 1 行に入るよう、字を少し小さく */
@media (max-width: 360px) {
  #shots .views button, #shots .acts button { font-size: 12px; }
  #shots .acts button { gap: 5px; }
  #shots label.qual { gap: 6px; padding: 5px 8px 5px 10px; font-size: 12px; }
}
/* いちばん狭い（〜340px）：英語で視点が 5 つ（全体・テトラ・ディスカス・エビ・自由）でも画面に入るように */
@media (max-width: 340px) {
  #shots .views button { padding: 6px 8px; }
  html[lang='en'] #shots .views button small { font-size: 11px; }
}
/* 横向きのスマホ（背が低い）：ボタンを真ん中に 1 列（題と説明は縦向きと同じく出さない）。はみ出す分は横にすべらせる */
@media (pointer: coarse) and (max-height: 500px) and (orientation: landscape), (max-width: 820px) and (max-height: 500px) and (orientation: landscape) {
  #ui {
    flex-direction: row;
    align-items: flex-end;
    justify-content: center;
  }
  #shots {
    display: flex;
    flex: 0 1 auto;
    min-width: 0;
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
  }
  #shots > * {
    flex: none;
  }
  #shots .views button {
    min-height: 34px;
  }
  #shots .acts button, #shots label.qual {
    min-height: 36px;
  }
}

#tapnote {
  position: fixed;
  right: 16px;
  bottom: 84px;
  width: min(320px, calc(100vw - 32px));
  box-sizing: border-box;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid rgba(160, 180, 255, 0.25);
  background: rgba(8, 12, 30, 0.8);
  backdrop-filter: blur(8px);
  font-size: 12px;
  line-height: 1.6;
  color: #c9d3ff;
}
#tapnote[hidden] {
  display: none;
}
/* 数秒で自動で消える（addTapButton） */
#tapnote {
  transition: opacity 0.6s;
}
#tapnote.fade {
  opacity: 0;
}
#tapnote p {
  margin: 0;
}
#tapnote small {
  display: block;
  font-size: 10px;
  opacity: 0.7;
}
#tapnote .warn {
  margin-top: 10px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(255, 120, 90, 0.14);
  border: 1px solid rgba(255, 150, 120, 0.4);
  color: #ffd9cc;
}
@media (max-width: 820px), (pointer: coarse) {
  #tapnote {
    bottom: auto;
    top: calc(64px + env(safe-area-inset-top)); /* 上の「なちゃっと水族館」と言語の切り替え（src/site/page.ts）の下 */
    right: calc(10px + env(safe-area-inset-right));
  }
}
`;{let e=document.createElement(`style`);e.textContent=a,document.head.appendChild(e)}var o={tap:`<circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/><path d="M8 8a5.7 5.7 0 0 0 0 8M16 8a5.7 5.7 0 0 1 0 8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14"/>`,feed:`<path d="M3 6.5c1.5-1.2 3-1.2 4.5 0s3 1.2 4.5 0 3-1.2 4.5 0 3 1.2 4.5 0"/><g fill="currentColor" stroke="none"><circle cx="9" cy="11" r="1.5"/><circle cx="15" cy="12" r="1.4"/><circle cx="11.5" cy="15.5" r="1.4"/><circle cx="7.5" cy="18.5" r="1.2"/><circle cx="14.5" cy="19.5" r="1.3"/></g>`,sparkle:`<path d="M12 3.5l1.9 5.2 5.2 1.9-5.2 1.9-1.9 5.2-1.9-5.2-5.2-1.9 5.2-1.9z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>`,fish:`<path d="M2.5 12c3.2-4.6 9.3-5.8 13.3-1.6L20.5 7v10l-4.7-3.4C11.8 17.8 5.7 16.6 2.5 12z"/><circle cx="7.3" cy="11.2" r="1" fill="currentColor" stroke="none"/>`};function s(e){let t=document.createElement(`div`);t.className=`views`,t.setAttribute(`role`,`group`),t.setAttribute(`aria-label`,`視点 / View`);let n=document.createElement(`div`);n.className=`acts`,n.setAttribute(`role`,`group`),n.setAttribute(`aria-label`,`体験 / Try`);for(let r of[...e.children]){if(!(r instanceof HTMLButtonElement))continue;if(r.dataset.id){t.appendChild(r);continue}let e=o[r.dataset.icon??(r.classList.contains(`tap`)?`tap`:`feed`)],i=document.createElement(`span`);i.append(...r.childNodes),r.replaceChildren(i),e&&r.insertAdjacentHTML(`afterbegin`,`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${e}</svg>`),n.appendChild(r)}n.childElementCount&&e.prepend(n),t.childElementCount&&e.prepend(t)}function c(n){s(n);let r=document.createElement(`label`);r.className=`qual`,r.title=`画面を小さく描き、ぼけ・にじみ・粒を減らして軽くします / Renders lighter for laptops and phones without a dedicated GPU`;let i=document.createElement(`input`);i.type=`checkbox`,i.checked=t,i.onchange=()=>e(i.checked);let a=document.createElement(`span`);a.innerHTML=`<span class="ja">低画質</span><small>Low quality</small>`;let o=document.createElement(`span`);return o.className=`cb`,o.innerHTML=`<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 6.2l2.4 2.4 4.6-5"/></svg>`,r.append(i,o,a),n.appendChild(r),r}var l=Math.tan(26*Math.PI/180);function u(e,t){if(t>=16/9)return e;let n=Math.tan(e*Math.PI/360)*16/9;t<1&&(n*=.4+.6*t);let r=t<1?Math.min(n/t,l):n/t;return Math.min(80,2*Math.atan(r)*180/Math.PI)}var d=7e3;function f(e){let t=document.createElement(`div`);t.id=`tapnote`,t.hidden=!0,t.setAttribute(`role`,`note`),t.innerHTML=`<p>水槽をクリック（スマホはタップ）すると、そこのガラスを叩けます。近くの魚がおどろいて逃げます。<small>Click (or tap) the tank to knock on the glass. Nearby fish will dart away.</small></p><p class="warn">⚠ 本物の水槽では、ガラスを絶対に叩かないでください。魚はとてもおどろき、ぶつかってけがをしたり、弱ったりします。<small>Never knock on the glass of a real aquarium. It frightens the fish badly, and they can get hurt or fall ill.</small></p>`,e.root.appendChild(t);let n=!1,r=0,i=0,a=()=>{clearTimeout(r),clearTimeout(i),t.classList.add(`fade`),i=window.setTimeout(()=>t.hidden=!0,600)},o=()=>{clearTimeout(r),clearTimeout(i),t.hidden=!1,t.classList.remove(`fade`),r=window.setTimeout(a,d)};t.addEventListener(`click`,a);let s=document.createElement(`button`);return s.className=`tap`,s.innerHTML=`ガラスを叩く<small>Tap the glass</small>`,s.setAttribute(`aria-pressed`,`false`),s.onclick=()=>{n=!n,s.classList.toggle(`on`,n),s.setAttribute(`aria-pressed`,String(n)),n?o():a()},e.buttons.appendChild(s),{isOn:()=>n,noteShown:()=>!t.hidden}}function p(e,t){let n=()=>{let n=innerWidth,i=innerHeight;if(!r.matches||n>=i)return e.clearViewOffset();let a=(60+t.getBoundingClientRect().top)/2,o=Math.max(0,Math.min(i*.2,i/2-a));o<2?e.clearViewOffset():e.setViewOffset(n,i,0,o,n,i)};n(),addEventListener(`resize`,n),new ResizeObserver(n).observe(t)}export{p as a,f as i,i as n,u as o,c as r,n as t};