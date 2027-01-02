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
- Local adaptation in `glass-lens.tsx` holds the lens on the option a drag was released on (`chosen`) until the selection prop catches up, with a 1.6 s release if it never does. A host that commits the choice in a router transition otherwise saw the lens spring back to the old option and then forward again. The lens never reads the selected colour or a red theme: selection colours come from the kit's classes. Preserve this when updating the registry copy.
