# Liquid Glass UI — Source Record

- Upstream repository: `https://github.com/bilalgursen/liquid-glass`
- Upstream main SHA inspected: `64e81488d06060c6e5d3a4625a25d8fcf31afc0b`
- Installed via official shadcn registry CLI pin:
  ```bash
  npx shadcn@4.24.1 add https://liquidglass.onemorethink.dev/r/liquid-glass.json --yes --overwrite
  ```
- Installed dependencies: `@ui-sdk/core@0.1.0-beta.13`, `@ui-sdk/react@0.1.0-beta.13` (plus `three` for `controls/Switch`).
- License: MIT (Copyright (c) 2026 Bilal Abdullah Gürşen).
- Local engine adaptation in `engine.ts` keeps the first draw behind GPU fences during startup, allows the app to opt out of speculative shader compilation, and releases the detached context on cancellation. The frost loops take the same 32 samples using a uniform bound to avoid driver unrolling. Preserve these changes when updating the registry copy.
