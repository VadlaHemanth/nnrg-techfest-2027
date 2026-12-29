# Liquid Glass UI — Source Record

- Upstream repository: `https://github.com/bilalgursen/liquid-glass`
- Upstream main SHA inspected: `64e81488d06060c6e5d3a4625a25d8fcf31afc0b`
- Installed via official shadcn registry CLI pin:
  ```bash
  npx shadcn@4.24.1 add https://liquidglass.onemorethink.dev/r/liquid-glass.json --yes --overwrite
  ```
- Installed dependencies: `@ui-sdk/core@0.1.0-beta.13`, `@ui-sdk/react@0.1.0-beta.13` (plus `three` for `controls/Switch`).
- License: MIT (Copyright (c) 2026 Bilal Abdullah Gürşen).
- Policy: Every component file in `src/components/liquid-glass/` is preserved verbatim from the official registry. Custom wrappers, fallbacks, and Black Cherry styling live strictly in `src/components/ui/` and `src/styles.css`.
