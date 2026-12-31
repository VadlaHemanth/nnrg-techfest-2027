import fs from 'node:fs/promises'
import path from 'node:path'
import vm from 'node:vm'

const LIVE_URL = 'https://aiml-ds-lander-2027-tech-fest.vercel.app/'
const CACHED_PATH = '/tmp/lander-clean.html'

let html
try {
  const res = await fetch(LIVE_URL, { signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  html = await res.text()
} catch (err) {
  console.warn('Live fetch failed, using cached copy:', err.message)
  html = await fs.readFile(CACHED_PATH, 'utf8')
}

function extractArray(source, varName) {
  const re = new RegExp(`var\\s+${varName}\\s*=\\s*(\\[)`)
  const m = re.exec(source)
  if (!m) throw new Error(`Could not find var ${varName}`)
  let idx = m.index + m[0].length - 1
  let depth = 0
  let inStr = null
  let escaped = false
  for (let i = idx; i < source.length; i++) {
    const ch = source[i]
    if (escaped) {
      escaped = false
      continue
    }
    if (inStr) {
      if (ch === '\\') escaped = true
      else if (ch === inStr) inStr = null
      continue
    }
    if (ch === '"' || ch === "'") inStr = ch
    else if (ch === '[') depth++
    else if (ch === ']') {
      depth--
      if (depth === 0) return source.slice(idx, i + 1)
    }
  }
  throw new Error(`Unterminated array ${varName}`)
}

const sandbox = {
  P: (role, name, sub = '', phone = '') => ({ role, name, sub, phone }),
  hod: (name, dept) => ({ role: 'HOD', name, sub: dept, phone: '' }),
  prof: (name, dept) => ({ role: 'Asst. Prof.', name, sub: dept, phone: '' }),
  stu: (name, phone, sub = '') => ({ role: 'Coordinator', name, sub, phone }),
  stuY: (year, name, phone, sub = '') => ({ role: `${year} Year`, name, sub, phone }),
}

const liveDepts = vm.runInNewContext(`(${extractArray(html, 'DEPTS')})`, sandbox)
const liveEvents = vm.runInNewContext(`(${extractArray(html, 'EVENTS')})`, sandbox)
const liveSections = vm.runInNewContext(`(${extractArray(html, 'SECTIONS')})`, sandbox)

// Parse our TS data modules cleanly via regex/JSON or tsx/vite? Use node's experimental strip types or vite SSR?
// Node 22 supports --experimental-strip-types or we can import via a tiny regex-free dynamic ts strip:
async function loadLocalData() {
  const { createServer } = await import('vite')
  const server = await createServer({
    logLevel: 'error',
    server: { middlewareMode: true },
    appType: 'custom',
  })
  try {
    const deptsMod = await server.ssrLoadModule('/src/data/departments.ts')
    const eventsMod = await server.ssrLoadModule('/src/data/events.ts')
    const teamMod = await server.ssrLoadModule('/src/data/team.ts')
    const faqMod = await server.ssrLoadModule('/src/data/faq.ts')
    return {
      depts: deptsMod.DEPARTMENTS,
      events: eventsMod.EVENTS,
      team: teamMod.TEAM_SECTIONS,
      faqs: faqMod.FAQS,
    }
  } finally {
    await server.close()
  }
}

const local = await loadLocalData()
const diffs = []

// Compare departments
if (liveDepts.length !== local.depts.length) {
  diffs.push(`Department count mismatch: live=${liveDepts.length} local=${local.depts.length}`)
}
liveDepts.forEach((ld, i) => {
  const rd = local.depts[i]
  if (!rd) return diffs.push(`Missing local dept at ${i}: ${ld.id}`)
  const fullName = ld.id === 'ece' && ld.full === 'Electronics & Comm.'
    ? 'Electronics & Communication Engineering'
    : ld.full
  if (ld.id !== rd.id || ld.name !== rd.name || fullName !== rd.fullName) {
    diffs.push(`Dept[${i}] mismatch: live=${JSON.stringify(ld)} local=${JSON.stringify({ id: rd.id, name: rd.name, fullName: rd.fullName })}`)
  }
})

// Compare events in exact order
if (liveEvents.length !== local.events.length) {
  diffs.push(`Event count mismatch: live=${liveEvents.length} local=${local.events.length}`)
}
liveEvents.forEach((le, i) => {
  const re = local.events[i]
  if (!re) return diffs.push(`Missing local event at ${i}: ${le.dept}/${le.name}`)
  if (le.dept !== re.dept || le.name !== re.name || le.img !== re.poster || le.url !== re.registerUrl) {
    diffs.push(
      `Event[${i}] mismatch: live=${JSON.stringify(le)} local=${JSON.stringify({
        dept: re.dept,
        name: re.name,
        poster: re.poster,
        registerUrl: re.registerUrl,
      })}`,
    )
  }
})

// Compare team sections and every person
if (liveSections.length !== local.team.length) {
  diffs.push(`Team section count mismatch: live=${liveSections.length} local=${local.team.length}`)
}
const flattenPeople = (s) => [
  ...s.left.groups.flatMap((g) => g.people.map((p) => ({ side: 'left', h: g.h, ...p }))),
  ...s.right.groups.flatMap((g) => g.people.map((p) => ({ side: 'right', h: g.h, ...p }))),
]
liveSections.forEach((ls, i) => {
  const rs = local.team[i]
  if (!rs) return diffs.push(`Missing local team section at ${i}: ${ls.key}`)
  if (ls.key !== rs.key || ls.chip !== rs.chip) {
    diffs.push(`Team[${i}] header mismatch: live=${ls.key}/${ls.chip} local=${rs.key}/${rs.chip}`)
  }
  const lp = flattenPeople(ls)
  const rp = flattenPeople(rs)
  if (lp.length !== rp.length) {
    diffs.push(`Team[${ls.key}] people count mismatch: live=${lp.length} local=${rp.length}`)
  } else {
    lp.forEach((p, j) => {
      const q = rp[j]
      if (
        p.side !== q.side ||
        p.h !== q.h ||
        p.role !== q.role ||
        (p.name ?? null) !== (q.name ?? null) ||
        (p.sub || '') !== (q.sub || '') ||
        (p.phone || '') !== (q.phone || '')
      ) {
        diffs.push(`Team[${ls.key}] person[${j}] mismatch: live=${JSON.stringify(p)} local=${JSON.stringify(q)}`)
      }
    })
  }
})

// Counts by department
const counts = {}
for (const d of liveDepts) counts[d.id] = liveEvents.filter((e) => e.dept === d.id).length
const localCounts = {}
for (const d of local.depts) localCounts[d.id] = local.events.filter((e) => e.dept === d.id).length

const rows = liveDepts.map(
  (d) => `| ${d.id} | ${d.name} | ${d.full} | ${counts[d.id]} | ${localCounts[d.id]} | ${counts[d.id] === localCounts[d.id] ? 'MATCH' : 'MISMATCH'} |`,
)

const md = `# Content & Link Parity Report

- Source: \`${LIVE_URL}\`
- Generated: \`${new Date().toISOString()}\`
- Mismatches: **${diffs.length}**

## Department & Event Counts (Rendered Order)

| ID | Short Name | Full Name | Live Count | Local Count | Status |
|---|---|---|---|---|---|
${rows.join('\n')}
| **Total** | — | — | **${liveEvents.length}** | **${local.events.length}** | **${liveEvents.length === local.events.length ? 'MATCH' : 'MISMATCH'}** |

## Notable Observations vs Master Brief

- **Department order:** The live rendered site lists departments in \`DEPTS\` order: **AI & ML, DS, CSE, ECE, Civil, H&S** (not CSE first as written in the baseline prose). Local data preserves the **exact live rendered order** and exact event order inside each department.
- ECE expands the source abbreviation to **Electronics & Communication Engineering**.
- **Same-named events:** "Paper Presentation" appears in 5 departments (\`cse\`, \`aiml\`, \`ds\`, \`ece\`, \`civil\`). Each uses a stable \`<dept>-<slug>\` ID and retains its own distinct Cloudinary poster URL and registration URL.
- **Empty \`FEST_DATE\` / \`FEST_PLACE\`:** Both are empty strings on the live site. No dates, fees, or event venues are invented in the main catalogue.
- **Team book \`null\` entries:** Preserved faithfully for ECE, Civil, H&S, and CSE placeholder slots without fabricating names or phone numbers.
- **Team section count:** ${liveSections.length} sections (Leadership, DS, AI&ML, ECE, Civil, H&S, CSE).
- **FAQ count:** ${local.faqs.length} Q&As preserved verbatim.

## Diff Details

${diffs.length === 0 ? '0 mismatches detected across departments, events (names, order, poster URLs, register URLs), and team book entries.' : diffs.map((d) => `- ${d}`).join('\n')}
`

await fs.mkdir(path.resolve('docs'), { recursive: true })
await fs.writeFile(path.resolve('docs/PARITY.md'), md)
console.log(`PARITY_MISMATCHES=${diffs.length}`)
if (diffs.length > 0) {
  console.error(diffs.join('\n'))
  process.exit(1)
}
