# NNRG Tech Fest 2027

React 19, TypeScript, Vite and the OneMoreThink Liquid Glass kit. Use Node 22.23 or newer.

## Local setup

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5187
```

## Verify the release

```sh
npm run typecheck
npm run lint
npm test
npm run parity
npm run build
npm run preview
```

The preview serves the prerendered site from `dist/` on [port 4187](http://127.0.0.1:4187/). Keep the preview running while testing in a second shell.

```sh
npx playwright install chromium firefox webkit
npm run e2e -- --project=chromium-desktop
npm run e2e -- --project=iphone-16-pro-max --project=galaxy-s25-ultra --project=pixel-9-pro --project=iphone-13-mini
```

Use `PLAYWRIGHT_BASE_URL` to direct tests to another local preview. Playwright selects its own browser revisions unless `PW_CHROMIUM_PATH` or `PW_FIREFOX_PATH` is set. The phone projects emulate touch, DPR, viewport and user agent in Chromium.

## Structure

The build writes 41 routes. Home, `/events` and the six `/departments/:deptId` pages share one Events view. Both `/#departments` and `/#events` reach it. Use `dept`, `q` and `view=saved` for a filtered link. The 31 detail pages use stable event IDs. Saved items and queue progress stay in this browser profile. Each Register link leads to the event's external form.

See [design](DESIGN.md), [asset preparation](docs/ASSET-MAP.md), [inventory parity](docs/PARITY.md), [implementation references](docs/SKILLS-LOG.md) and [validation](docs/TEST-REPORT.md). The original Liquid Glass source and license are under `src/components/liquid-glass/`.
