# Content & Link Parity Report

- Source: `https://aiml-ds-lander-2027-tech-fest.vercel.app/`
- Generated: `2026-12-29T15:49:45.892Z`
- Mismatches: **0**

## Department & Event Counts (Rendered Order)

| ID | Short Name | Full Name | Live Count | Local Count | Status |
|---|---|---|---|---|---|
| aiml | AI & ML | CSE (AI & ML) | 6 | 6 | MATCH |
| ds | DS | CSE (Data Science) | 6 | 6 | MATCH |
| cse | CSE | Computer Science | 8 | 8 | MATCH |
| ece | ECE | Electronics & Comm. | 6 | 6 | MATCH |
| civil | Civil | Civil Engineering | 3 | 3 | MATCH |
| hs | H&S | Humanities & Sciences | 2 | 2 | MATCH |
| **Total** | — | — | **31** | **31** | **MATCH** |

## Notable Observations vs Master Brief

- **Department order:** The live rendered site lists departments in `DEPTS` order: **AI & ML, DS, CSE, ECE, Civil, H&S** (not CSE first as written in the baseline prose). Local data preserves the **exact live rendered order** and exact event order inside each department.
- **Same-named events:** "Paper Presentation" appears in 5 departments (`cse`, `aiml`, `ds`, `ece`, `civil`). Each uses a stable `<dept>-<slug>` ID and retains its own distinct Cloudinary poster URL and registration URL.
- **Empty `FEST_DATE` / `FEST_PLACE`:** Both are empty strings on the live site. No dates, fees, or event venues are invented in the main catalogue.
- **Team book `null` entries:** Preserved faithfully for ECE, Civil, H&S, and CSE placeholder slots without fabricating names or phone numbers.
- **Team section count:** 7 sections (Leadership, DS, AI&ML, ECE, Civil, H&S, CSE).
- **FAQ count:** 4 Q&As preserved verbatim.

## Diff Details

0 mismatches detected across departments, events (names, order, poster URLs, register URLs), and team book entries.
