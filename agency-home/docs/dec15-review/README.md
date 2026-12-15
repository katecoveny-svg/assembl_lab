# assembl · 15 December 2026

[Public homepage](https://www.assembl.co.nz/) · [Tested preview](https://8821c626-assembl-home-site.assembl-studio.workers.dev/) · [Previous journey](https://www.assembl.co.nz/showcase/) · [Kiwi Summer bedroom](https://lab.assembl.co.nz/architecture/house/?house=coastal&study=summer&view=inside)

The homepage opens on a moving room. Linework freezes the current frame and derives outlines from the pixels. The finishes control returns to the film. Open the studio carries the current camera position into Specification Studio. The cabinet sample uses the studio’s example allowances. The editable follow-up prompt runs locally and the visitor decides whether to use it in an AI tool.

The bedroom uses a continuous duvet edge, a separately draped runner, layered pillows, a higher-resolution coastal print and local pendant lighting. The renderer resolves the still view at a higher pixel density after movement stops.

## Release and rollback

The production branch is [main](https://github.com/katecoveny-svg/assembl_lab/tree/main). The homepage uses the assembl-home-site Worker. The Lab uses assembl-lab Pages. Both build from the same repository.

| Target | Current production identifier | Previous working identifier |
| --- | --- | --- |
| Worker | 7e5bb590-7f30-440c-ad27-7068d62f433e | 9bf553f7-97d9-4f95-b49e-88f8b302e7b6 |
| Pages | 2282d98b-bb0f-4c05-8ef4-31e2977c98ec | b2d6a971-3f19-4463-8e0f-16a96d158175 |
| Git | 26d7a24b383c72d1a464a89f37b4e2f49fb54196 | 226e6ebb5bdb1a66d8d98d1bb05df42e841745d8 |

[Homepage changes](https://github.com/katecoveny-svg/assembl_lab/pull/656/files) · [Bedroom changes](https://github.com/katecoveny-svg/assembl_lab/pull/655/files) · [Production checks](https://github.com/katecoveny-svg/assembl_lab/actions/runs/49437646373/job/152178651326)

The bedroom first shipped in 6e9a31aaee725bf4d30f80258e572446f31b5498 on Pages deployment 73a1e58e-0520-4350-a315-06983926c735. If only the homepage needs to be rolled back, restore the previous Worker version and leave Pages alone. To return both to the previous release, restore the previous Pages deployment too. Recheck both domains, the interactive controls, the project selector and the editable draft. No rollback was needed in this run.

## Render checks

Headless Chrome captured these review frames during development. The desktop and bedroom previews are downsampled. The captures show the layout and selected views. The final build also received an automated playback check. The original owner-only ChatGPT review still shows the earlier page because its editing environment was offline.

| Screen or interaction | Captured frame |
| --- | --- |
| Phone · 390 × 844 | ![Coastal House on a phone](coastal-phone.jpg) |
| Desktop · 1440 × 900 | ![Coastal House on desktop](coastal-desktop.jpg) |
| Linework · 734 × 861 | ![Generated contours](linework-tablet.jpg) |
| Marine · 390 × 844 | ![Boat with copy below it](marine-phone.jpg) |
| Kiwi Summer · 1380 × 900 | ![Bedroom with folded coverlet](kiwi-summer.jpg) |

## What was tested

- Chrome exercised the built page at 320 × 658, 390 × 844, 430 × 932, 734 × 861, 844 × 390, 1024 × 768 and 1440 × 900. It checked horizontal overflow, opening controls and hit targets, full-height framing, native chapter navigation, finish allowances, AI prompt, viewer teardown and enquiry text encoding. External studios were blocked in this test. No enquiry was sent.
- A separate run checked automatic playback, pause and resume, linework, focus mode, camera scrubbing and the studio link without GPU acceleration. The bedroom was reviewed in a rendered Pages preview.
- Both domains returned the built homepage and nine critical assets per domain byte for byte. The Lab linen module matched the released source. Other Lab URLs were checked for an HTML response and title. Those results alone cannot confirm a working control or selected mode inside every studio. Physical iPhone, Safari and native 8K playback were not verified.

## Public responses

Fresh read-only delivery checks against the live hosts. None of these addresses redirected. The requested URL and final URL matched for each HTTP request. Fragments identify browser targets and are not part of HTTP requests.

| HTTP | Address | Bytes | Result |
| --- | --- | ---: | --- |
| 200 | [assembl.co.nz/](https://assembl.co.nz/) | 20344 | Matched release |
| 200 | [assembl.co.nz/cinema/house.css?v=5](https://assembl.co.nz/cinema/house.css?v=5) | 16479 | Matched release |
| 200 | [assembl.co.nz/cinema/house.js?v=5](https://assembl.co.nz/cinema/house.js?v=5) | 15385 | Matched release |
| 200 | [assembl.co.nz/showcase/walkthrough.js?v=20261215r86](https://assembl.co.nz/showcase/walkthrough.js?v=20261215r86) | 12392 | Matched release |
| 200 | [assembl.co.nz/showcase/world/brief.js?v=20261214r80](https://assembl.co.nz/showcase/world/brief.js?v=20261214r80) | 7511 | Matched release |
| 200 | [assembl.co.nz/showrooms/shared/specification.mjs](https://assembl.co.nz/showrooms/shared/specification.mjs) | 15376 | Matched release |
| 200 | [assembl.co.nz/showcase/architecture.webp](https://assembl.co.nz/showcase/architecture.webp) | 321830 | Matched release |
| 200 | [assembl.co.nz/showcase/walkthrough.mp4](https://assembl.co.nz/showcase/walkthrough.mp4) | 5054326 | Matched release |
| 200 | [assembl.co.nz/work/](https://assembl.co.nz/work/) | 5979 | Matched release |
| 200 | [assembl.co.nz/privacy/](https://assembl.co.nz/privacy/) | 6255 | Matched release |
| 200 | [www.assembl.co.nz/](https://www.assembl.co.nz/) | 20344 | Matched release |
| 200 | [www.assembl.co.nz/cinema/house.css?v=5](https://www.assembl.co.nz/cinema/house.css?v=5) | 16479 | Matched release |
| 200 | [www.assembl.co.nz/cinema/house.js?v=5](https://www.assembl.co.nz/cinema/house.js?v=5) | 15385 | Matched release |
| 200 | [www.assembl.co.nz/showcase/walkthrough.js?v=20261215r86](https://www.assembl.co.nz/showcase/walkthrough.js?v=20261215r86) | 12392 | Matched release |
| 200 | [www.assembl.co.nz/showcase/world/brief.js?v=20261214r80](https://www.assembl.co.nz/showcase/world/brief.js?v=20261214r80) | 7511 | Matched release |
| 200 | [www.assembl.co.nz/showrooms/shared/specification.mjs](https://www.assembl.co.nz/showrooms/shared/specification.mjs) | 15376 | Matched release |
| 200 | [www.assembl.co.nz/showcase/architecture.webp](https://www.assembl.co.nz/showcase/architecture.webp) | 321830 | Matched release |
| 200 | [www.assembl.co.nz/showcase/walkthrough.mp4](https://www.assembl.co.nz/showcase/walkthrough.mp4) | 5054326 | Matched release |
| 200 | [www.assembl.co.nz/work/](https://www.assembl.co.nz/work/) | 5979 | Matched release |
| 200 | [www.assembl.co.nz/privacy/](https://www.assembl.co.nz/privacy/) | 6255 | Matched release |
| 200 | [lab.assembl.co.nz/](https://lab.assembl.co.nz/) | 21667 | HTML and title returned |
| 200 | [lab.assembl.co.nz/catalogue/#everything](https://lab.assembl.co.nz/catalogue/#everything) | 29437 | HTML and title returned |
| 200 | [lab.assembl.co.nz/showrooms/coastal-house/specification/](https://lab.assembl.co.nz/showrooms/coastal-house/specification/) | 8653 | HTML and title returned |
| 200 | [lab.assembl.co.nz/nz-planting-studio/garden-pool/?view=pool](https://lab.assembl.co.nz/nz-planting-studio/garden-pool/?view=pool) | 2418 | HTML and title returned |
| 200 | [lab.assembl.co.nz/nz-planting-studio/garden-pool/?hero=1](https://lab.assembl.co.nz/nz-planting-studio/garden-pool/?hero=1) | 2418 | HTML and title returned |
| 200 | [lab.assembl.co.nz/architecture/house/?house=coastal](https://lab.assembl.co.nz/architecture/house/?house=coastal) | 5858 | HTML and title returned |
| 200 | [lab.assembl.co.nz/plan-studio/twins/drop/](https://lab.assembl.co.nz/plan-studio/twins/drop/) | 7332 | HTML and title returned |
| 200 | [lab.assembl.co.nz/architecture/house/?house=coastal&study=summer&view=joinery](https://lab.assembl.co.nz/architecture/house/?house=coastal&study=summer&view=joinery) | 5858 | HTML and title returned |
| 200 | [lab.assembl.co.nz/architecture/house/?house=pavilion&view=living&time=dusk&study=lighting](https://lab.assembl.co.nz/architecture/house/?house=pavilion&view=living&time=dusk&study=lighting) | 5858 | HTML and title returned |
| 200 | [lab.assembl.co.nz/architecture/house/?house=tent&view=living&brief=tent](https://lab.assembl.co.nz/architecture/house/?house=tent&view=living&brief=tent) | 5858 | HTML and title returned |
| 200 | [lab.assembl.co.nz/architecture/house/?house=coastal&study=summer&view=inside](https://lab.assembl.co.nz/architecture/house/?house=coastal&study=summer&view=inside) | 5858 | HTML and title returned |
| 200 | [lab.assembl.co.nz/nz-planting-studio/waitomo-glowworm-caves](https://lab.assembl.co.nz/nz-planting-studio/waitomo-glowworm-caves) | 18091 | HTML and title returned |
| 200 | [lab.assembl.co.nz/architecture/yacht/?hero=1](https://lab.assembl.co.nz/architecture/yacht/?hero=1) | 4647 | HTML and title returned |
| 200 | [lab.assembl.co.nz/ocean/?mode=reef&fish=maomao](https://lab.assembl.co.nz/ocean/?mode=reef&fish=maomao) | 17573 | HTML and title returned |
| 200 | [lab.assembl.co.nz/auckland/fireworks/](https://lab.assembl.co.nz/auckland/fireworks/) | 5861 | HTML and title returned |
| 200 | [lab.assembl.co.nz/showrooms/coastal-house/](https://lab.assembl.co.nz/showrooms/coastal-house/) | 15552 | HTML and title returned |
| 200 | [lab.assembl.co.nz/architecture/house/?house=coastal&study=summer&view=terrace&brief=summer](https://lab.assembl.co.nz/architecture/house/?house=coastal&study=summer&view=terrace&brief=summer) | 5858 | HTML and title returned |
| 200 | [lab.assembl.co.nz/nz-planting-studio/garden-pool/?view=pool&brief=pool](https://lab.assembl.co.nz/nz-planting-studio/garden-pool/?view=pool&brief=pool) | 2418 | HTML and title returned |
| 200 | [lab.assembl.co.nz/architecture/yacht/?view=helm&time=sunset&brief=yacht](https://lab.assembl.co.nz/architecture/yacht/?view=helm&time=sunset&brief=yacht) | 4647 | HTML and title returned |
| 200 | [lab.assembl.co.nz/showrooms/studies/?scene=build](https://lab.assembl.co.nz/showrooms/studies/?scene=build) | 5447 | HTML and title returned |
| 200 | [lab.assembl.co.nz/roof-solar/?study=pavilion&studyHour=14&tier=low&brief=roof](https://lab.assembl.co.nz/roof-solar/?study=pavilion&studyHour=14&tier=low&brief=roof) | 10628 | HTML and title returned |
| 200 | [lab.assembl.co.nz/nz-planting-studio/garden-pool/?view=plan&brief=garden](https://lab.assembl.co.nz/nz-planting-studio/garden-pool/?view=plan&brief=garden) | 2418 | HTML and title returned |
| 200 | [lab.assembl.co.nz/tamaki-from-the-air/?brief=flight](https://lab.assembl.co.nz/tamaki-from-the-air/?brief=flight) | 13664 | HTML and title returned |
| 200 | [lab.assembl.co.nz/ocean/?mode=reef&fish=maomao&brief=reef](https://lab.assembl.co.nz/ocean/?mode=reef&fish=maomao&brief=reef) | 17573 | HTML and title returned |
| 200 | [lab.assembl.co.nz/showrooms/coastal-house/specification/?panel=brief](https://lab.assembl.co.nz/showrooms/coastal-house/specification/?panel=brief) | 8653 | HTML and title returned |
| 200 | [lab.assembl.co.nz/showrooms/studies/?scene=seasons](https://lab.assembl.co.nz/showrooms/studies/?scene=seasons) | 5447 | HTML and title returned |
| 200 | [lab.assembl.co.nz/architecture/house/src/summer-linen.mjs](https://lab.assembl.co.nz/architecture/house/src/summer-linen.mjs) | 6353 | Matched release |
