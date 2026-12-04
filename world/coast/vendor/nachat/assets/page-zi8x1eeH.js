import{a as e,i as t,n}from"./site-BOLqZVQX.js";var r=`
html[lang='ja'] #ui button small, html[lang='ja'] #title .en, html[lang='ja'] #panel small { display: none; }
html[lang='en'] #ui button:has(small), html[lang='en'] #title, html[lang='en'] #panel .row > span:first-child { font-size: 0; }
html[lang='en'] #ui button small { display: inline; font-size: 12px; margin: 0; opacity: 1; letter-spacing: 0.02em; }
html[lang='en'] #title .en { font-size: 13px; opacity: 1; letter-spacing: 0.2em; }
html[lang='en'] #title #cap { font-size: 11px; }
html[lang='en'] #panel small { font-size: 12px; opacity: 1; }
/* 開発中のページは左上に題があるので、その下へずらす */
body.site-dev #top { top: 58px; }
`,i=document.createElement(`style`);if(i.textContent=r,document.head.appendChild(i),!new URLSearchParams(location.search).has(`rec`)){let r=[t(),e()],i=document.getElementById(`ui`);document.getElementById(`top`)?document.body.classList.add(`site-dev`):i&&n(r,i)}