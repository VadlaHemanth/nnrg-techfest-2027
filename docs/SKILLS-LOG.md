# Implementation references

- **OneMoreThink Liquid Glass** — Read the supplied bilalgursen skill, its layout reference and the official component documentation. Kept the installed source and MIT license intact. The app sets the hybrid surface, uses a single GlassTabs group for each choice, and gives neighboring controls at least 8 px of separation. The event search uses a controlled GlassInput because the single results view and shareable query need to stay in sync. GlassSearch owns a separate list and an uncontrolled query, so it remains in the development optics lab only.
- **Anti-UI-slop and interface polish** — Compared the actual campus, catalogue, Team and About screens on desktop and mobile. Removed badge text, duplicate department panels, glass wrappers, a second catalogue and redundant instructions. Retained the approved type, photos and Black Cherry palette.
- **Animate and GSAP** — Kept the scoped GSAP camera and native scroll. Cards move by transforms measured from their final grid. Scrolling, dragging and hover each have a separate owner. No WebGL surfaces are mounted in the event grid.
- **Skipped** — No external AI, generated imagery, paid references or additional design agents. The four-panel board was unavailable. The approved brief, supplied photography and incumbent site provided the visual reference. No deployment was attempted in this worktree.

The original registry provenance is in [SOURCE.md](../src/components/liquid-glass/SOURCE.md).
