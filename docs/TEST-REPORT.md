# NNRG Tech Fest 2027 verification report

## First public release · 29 December 2026

[NNRG Tech Fest 2027](https://nnlgtechfest.pages.dev/) went live on Cloudflare Pages at 20:38 UTC. The requested hostname uses NNLG. The site retains the NNRG name. The production commit was `871a6281ce591f6920b0cdf305557fc21b54dd6a`.

- HTTPS checks matched 41 HTML pages and 137 public assets byte for byte against the build, including all 31 local posters. The Humanities route returned one initial 522 and then loaded successfully in curl and Chromium.
- Direct navigation and refresh passed on `/`, `/events`, `/departments/aiml`, `/events/aiml-speak-sphere`, and `/saved`, including the Pages trailing-slash redirects. `/register` was retired and returns 404.
- Desktop Chromium and an emulated touch phone passed the registration journey through filtering, paging, search, details, saving and resuming the queue. All 31 destinations matched the inventory. No external forms were submitted. The title captures matched the approved previews and both count badges were absent.
- The local Pixel 9 Pro emulation passed the enhanced WebGL and context-loss test in 41 seconds. Cold software rendering delayed the browser automation query beyond 15 seconds. The test now allows up to 45 seconds for the glass controls to mount.

### First live Lighthouse run

| Profile | Performance | Accessibility | Best practices | SEO | LCP | TBT | CLS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Desktop | 99 | 100 | 100 | 100 | 0.8 s | 30 ms | 0.001 |
| Mobile | 75 | 100 | 100 | 100 | 2.9 s | 850 ms | 0 |

The mobile report identified the campus sky mask as the LCP resource. It attributed the longest main-thread tasks to the document (505 ms), GSAP (338 ms) and React (264 ms). Style and layout accounted for about 1.4 seconds of simulated main-thread time. Task durations include work outside the blocking interval, so their sum does not equal TBT.

The first view requested one poster, two additional Inter font files and the entrance media. No network requests for the optional glass modules appeared in this software-rendered run. The report cannot establish GPU cost on a physical phone.

## Local performance verification

The comparison used the same production build process, loopback server with Brotli quality 5, Chrome and Lighthouse 13.9.1 with simulated throttling. Each mobile pair had a fresh browser profile. All live and local results are lab measurements. Actual device performance and field INP remain unmeasured.

| Local profile and build | Performance | Accessibility | Best practices | SEO | LCP | TBT | CLS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Mobile, first release | 77 / 74 | 100 | 100 | 100 | 3.2 s | 640 / 800 ms | 0 |
| Mobile, optimized startup | 94 / 90 | 100 | 100 | 100 | 2.3 s | 240 / 360 ms | 0 |
| Desktop, optimized startup | 100 | 100 | 100 | 100 | 0.6 s | 30 ms | 0 |

Paired values show both cold runs in order. The local mobile page transferred 579 KiB during startup, down from 823 KiB. The browser delayed the first below-fold poster and two Inter font subsets until the relevant content approached the viewport. All 31 event cards remain in the server-rendered HTML. The site still uses the original responsive campus assets, the OneMoreThink controls on supported devices and the existing GSAP motion timeline.

The optimized mobile runs fell short of the 95 performance goal. Their results should be checked again on the public hostname after any subsequent release.

### Release checks

- TypeScript, ESLint and all seven unit tests passed. The build emitted 41 pages, and the parity check found zero mismatches.
- The desktop and phone interaction suite passed 15 cases, with the mouse-only hover case skipped on touch. The enhanced WebGL and badge checks both passed. A later mobile confirmation after aligning the poster loading policy on hash visits scored 89 with LCP 2.3 s, TBT 380 ms and CLS 0.
- Cold hash testing exposed a shift when a visit directly to Team preceded the hydration of the event grid. The browser now realigns that anchor once after measurement unless the visitor has already interacted. Four desktop and phone tests passed for the initial link and the campus-to-events transition.
- The screenshots covered the desktop and phone title hold with motion enabled, desktop hover, the event stack and the settled six-card grid. The tests did not exercise physical phone hardware or submit registration forms.
