# Asset Map — NNRG Tech Fest 2027

All originals in `/home/ubuntu/Downloads/final/` are untouched. Web derivatives live in `public/media/`.
No AI image generators were used; all cutouts, sky plates, portico transitions, and gate leaves derive strictly from the approved real campus masters via local compositing.

- The table below records the original image preparation pass. The current opening and poster derivatives are listed separately below.
- Source logo aspect ratio: `1424x1105` (white field preserved, untinted)
- Note on four-panel board `image(20261229-142513).webp`: Not found on disk; implemented strictly from the written Black Cherry token specification in the master prompt.
- Note on `NNRG-Shot-05-Desktop-Entrance-Closeup.png` (3840×2160): Verified via ORB homography (609/681 inliers) to match `NNRG-Shot-05-Desktop-Entrance-V2.png` (1672×941) framing within ~0.4%. Used as the sharper desktop portico master.

| Output File | Source Master | Transform / Dimensions | Size (KB) |
|---|---|---|---|
| `public/media/campus-d-mask.png` | NNRG-Shot-01-Desktop-Master-V3.png | 1/4-scale grayscale alpha mask | 2.5 |
| `public/media/roofline-d.json` | NNRG-Shot-01-Desktop-Master-V3.png | Per-4px-column roofline y array | 1.7 |
| `public/media/campus-m-mask.png` | NNRG-Shot-02-Mobile-Master-V3.png | 1/4-scale grayscale alpha mask | 4.2 |
| `public/media/roofline-m.json` | NNRG-Shot-02-Mobile-Master-V3.png | Per-4px-column roofline y array | 2.7 |
| `public/media/campus-d-fg-1280.avif` | NNRG-Shot-01-Desktop-Master-V3.png | 1280x720 AVIF (recompressed) | 77.2 |
| `public/media/campus-d-fg-1280.webp` | NNRG-Shot-01-Desktop-Master-V3.png | 1280x720 WebP | 167.9 |
| `public/media/campus-d-fg-1672.avif` | NNRG-Shot-01-Desktop-Master-V3.png | 1672x941 AVIF | 171.7 |
| `public/media/campus-d-fg-1672.webp` | NNRG-Shot-01-Desktop-Master-V3.png | 1672x941 WebP | 252.5 |
| `public/media/campus-m-fg-828.avif` | NNRG-Shot-02-Mobile-Master-V3.png | 828x1472 AVIF (recompressed) | 55.8 |
| `public/media/campus-m-fg-828.webp` | NNRG-Shot-02-Mobile-Master-V3.png | 828x1472 WebP | 150.9 |
| `public/media/campus-m-fg-1242.avif` | NNRG-Shot-02-Mobile-Master-V3.png | 1242x2208 AVIF | 197.7 |
| `public/media/campus-m-fg-1242.webp` | NNRG-Shot-02-Mobile-Master-V3.png | 1242x2208 WebP | 282.8 |
| `public/media/campus-m-fg-2160.avif` | NNRG-Shot-02-Mobile-Master-V3.png | 2160x3840 AVIF | 383.4 |
| `public/media/campus-m-fg-2160.webp` | NNRG-Shot-02-Mobile-Master-V3.png | 2160x3840 WebP | 548.1 |
| `public/media/sky-d-960.avif` | NNRG-Shot-01-Desktop-Master-V3.png (extrapolated sky) | 960x540 AVIF | 2.7 |
| `public/media/sky-d-960.webp` | NNRG-Shot-01-Desktop-Master-V3.png (extrapolated sky) | 960x540 WebP | 3.8 |
| `public/media/sky-m-720.avif` | NNRG-Shot-02-Mobile-Master-V3.png (extrapolated sky) | 720x1280 AVIF | 2.7 |
| `public/media/sky-m-720.webp` | NNRG-Shot-02-Mobile-Master-V3.png (extrapolated sky) | 720x1280 WebP | 4.5 |
| `public/media/trees-d-1280.avif` | NNRG-Shot-01-Desktop-Master-V3.png (foliage mask) | 1280x720 AVIF | 81.6 |
| `public/media/trees-d-1280.webp` | NNRG-Shot-01-Desktop-Master-V3.png (foliage mask) | 1280x720 WebP | 134.1 |
| `public/media/trees-m-1080.avif` | NNRG-Shot-02-Mobile-Master-V3.png (foliage mask) | 1080x1920 AVIF (recompressed) | 55.6 |
| `public/media/trees-m-1080.webp` | NNRG-Shot-02-Mobile-Master-V3.png (foliage mask) | 1080x1920 WebP | 120.5 |
| `public/media/portico-d-1920.avif` | NNRG-Shot-05-Desktop-Entrance-Closeup.png | 1920x1080 AVIF | 186.7 |
| `public/media/portico-d-1920.webp` | NNRG-Shot-05-Desktop-Entrance-Closeup.png | 1920x1080 WebP | 257.4 |
| `public/media/portico-d-2880.avif` | NNRG-Shot-05-Desktop-Entrance-Closeup.png | 2880x1620 AVIF | 304.6 |
| `public/media/portico-d-2880.webp` | NNRG-Shot-05-Desktop-Entrance-Closeup.png | 2880x1620 WebP | 401.7 |
| `public/media/portico-m-1080.avif` | NNRG-Shot-06-Mobile-Entrance-V2.png | 1080x1920 AVIF (recompressed) | 103.5 |
| `public/media/portico-m-1080.webp` | NNRG-Shot-06-Mobile-Entrance-V2.png | 1080x1920 WebP | 249.1 |
| `public/media/portico-m-1620.avif` | NNRG-Shot-06-Mobile-Entrance-V2.png | 1620x2880 AVIF | 337.0 |
| `public/media/portico-m-1620.webp` | NNRG-Shot-06-Mobile-Entrance-V2.png | 1620x2880 WebP | 418.6 |
| `public/media/gate-d-left.webp` | NNRG-Shot-05-Desktop-Entrance-Closeup.png | 508x250 WebP crop | 20.3 |
| `public/media/gate-d-right.webp` | NNRG-Shot-05-Desktop-Entrance-Closeup.png | 509x250 WebP crop | 18.3 |
| `public/media/gate-d.json` | NNRG-Shot-05-Desktop-Entrance-Closeup.png | Gate leaf crop & arch metadata | 0.3 |
| `public/media/gate-m-left.webp` | NNRG-Shot-06-Mobile-Entrance-V2.png | 384x186 WebP crop | 13.2 |
| `public/media/gate-m-right.webp` | NNRG-Shot-06-Mobile-Entrance-V2.png | 385x186 WebP crop | 12.6 |
| `public/media/gate-m.json` | NNRG-Shot-06-Mobile-Entrance-V2.png | Gate leaf crop & arch metadata | 0.3 |
| `public/media/nnrg-logo-96.webp` | logo.png | 124x96 WebP (untinted) | 5.5 |
| `public/media/nnrg-logo-96.png` | logo.png | 124x96 PNG (untinted) | 14.7 |
| `public/media/nnrg-logo-192.webp` | logo.png | 247x192 WebP (untinted) | 12.9 |
| `public/media/nnrg-logo-192.png` | logo.png | 247x192 PNG (untinted) | 38.1 |
| `public/media/nnrg-logo-384.webp` | logo.png | 495x384 WebP (untinted) | 29.2 |
| `public/media/nnrg-logo-384.png` | logo.png | 495x384 PNG (untinted) | 123.5 |
| `public/media/og-campus.jpg` | NNRG-Shot-01-Desktop-Master-V3.png | 1200x630 JPEG (no text) | 153.3 |

## Current opening

Run `NNRG_MASTERS=/path/to/approved/masters node scripts/prepare-campus.mjs` with the original 01 and 02 PNGs. The script reads the existing full-resolution foreground WebP alpha planes for the roof profile. It writes the following files in `public/media`.

| Files | Source | Use |
| --- | --- | --- |
| `campus-d-{1280,1672}.{avif,webp}` | Shot 01 | Complete photograph, desktop |
| `campus-m-{828,1242,2160}.{avif,webp}` | Shot 02 | Complete photograph, portrait |
| `campus-{d,m}-sky-mask.png` | Inverted silhouette alpha | Occludes the live title, clips the ink hit map |

The earlier split foreground, sky and tree files remain as preparation inputs and lab assets. Production uses the complete photographs to avoid mismatched edges near Pharmacy. The existing portico, gate geometry, logo and social preview stay in use.

## Event posters

`node scripts/prepare-posters.mjs` checks every source poster against the event name and registration destination in `docs/source/live-inventory.json`. It downloads the 800 px Cloudinary derivative, checks for 800 × 450 dimensions, and writes `public/media/posters/<stable-event-id>.webp`. The 31 images ship in the repository. The original URLs stay in `src/data/events.ts` for parity and fallback. No generation step or external connection is needed to build.
