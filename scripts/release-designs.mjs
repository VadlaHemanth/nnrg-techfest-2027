// Owner desktop or terminal only. No web server, shell evaluation or provider credentials here.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const origin = 'https://github.com/VadlaHemanth/nnrg-techfest-2027.git'
const base = '1e08037b3ddba56316e8ddb64687e5d7303c9a54'
const main = 'refs/heads/main'
const project = 'nnrgtechfest'
const live = 'https://cd99cf3c.nnrgtechfest.pages.dev'

function requireMatch(ok, message) {
  if (!ok) throw new Error(message)
}

export function parseArgs(args) {
  const [events, team, mode, revision] = args
  const deploy = mode === '--deploy'
  requireMatch(/^[1-5]$/.test(events) && /^[1-5]$/.test(team) &&
    (args.length === 2 || (mode === '--dry-run' && args.length === 3) ||
      (deploy && args.length === 4 && /^[a-f0-9]{40}$/.test(revision))),
  'Usage: npm run release:designs -- <events 1-5> <team 1-5> [--dry-run | --deploy <preview commit>]')
  return { events: Number(events), team: Number(team), deploy, revision }
}

export function checkLive([latest]) {
  requireMatch(latest?.Deployment === live && latest.Environment === 'Production' &&
    latest.Branch === 'main' && latest.Source === base.slice(0, 7),
  'Unexpected Pages production release. Review the current deployment before proceeding.')
}

function run(cwd, file, args, output = false) {
  return execFileSync(file, args, {
    cwd,
    env: {
      ...process.env, NNRG_DESIGN_PREVIEW: '0', NNRG_DIST: 'dist',
      RAYON_NUM_THREADS: '2', GOMAXPROCS: '2', UV_THREADPOOL_SIZE: '2',
      GIT_TERMINAL_PROMPT: '0', CI: 'true', WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true',
    },
    encoding: 'utf8',
    stdio: ['ignore', output ? 'inherit' : 'pipe', 'inherit'],
  })?.trim()
}

const git = (...args) => run(root, 'git', args)
function checkOrigin() {
  requireMatch(git('remote', 'get-url', '--all', 'origin') === origin &&
    git('remote', 'get-url', '--push', '--all', 'origin') === origin &&
    git('config', '--type=bool', '--default', 'false', '--get', 'remote.origin.mirror') === 'false',
  'Expected a single, non-mirroring origin for VadlaHemanth/nnrg-techfest-2027.')
}

function checkRef(ref, expected) {
  checkOrigin()
  const row = git('ls-remote', '--refs', 'origin', ref)
  requireMatch(row === (expected ? `${expected}\t${ref}` : ''), `Unexpected origin ref ${ref}. Stopping.`)
}

function checkPages(cwd) {
  checkLive(JSON.parse(run(cwd, 'wrangler', [
    'pages', 'deployment', 'list', '--project-name', project, '--environment', 'production', '--json',
  ])))
}

function checkSource(head, deploy) {
  requireMatch(git('rev-parse', 'HEAD') === head && !git('status', '--porcelain'),
    'Use the clean checkout that produced this preview.')
  git('merge-base', '--is-ancestor', base, head)
  if (deploy) checkRef(main, base)
}

function checkBuild(cwd, events, team) {
  const dist = join(cwd, 'dist')
  const files = readdirSync(dist, { recursive: true })
  requireMatch(files.filter((f) => f.endsWith('index.html')).length === 41 &&
    existsSync(join(dist, '_headers')), 'Incomplete site build.')
  const home = readFileSync(join(dist, 'index.html'), 'utf8')
  const standalone = readFileSync(join(dist, 'events/index.html'), 'utf8')
  requireMatch([home, standalone].every(html => html.includes(`data-event-design="${events}"`)) &&
    home.includes(`data-team-design="${team}"`), 'The build does not match the selected pair.')
  for (const file of files.filter((f) => /\.(js|css|html)$/.test(f))) {
    requireMatch(!/DesignPreview|design-controls|release:designs|eventsDesign|teamDesign/.test(
      readFileSync(join(dist, file), 'utf8')), 'Preview files in production output.')
  }
}

function desktop(...args) {
  try {
    return execFileSync('zenity', ['--title=NNRG Tech Fest 2027', '--width=450', ...args], {
      encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
  } catch (error) {
    if (error.status === 1) throw new Error('Cancelled.')
    throw new Error('Could not open Zenity. Use the owner terminal command from the picker.')
  }
}

function pickDesigns(args) {
  if (args.length) {
    requireMatch(args.length === 3, 'Usage: ./deploy-designs [<events 1-5> <team 1-5> <preview commit>]')
    const [events, team, revision] = args
    return parseArgs([events, team, '--deploy', revision])
  }
  const head = git('rev-parse', 'HEAD')
  const pair = desktop('--forms', '--text=Enter the two numbers from the local design picker.',
    '--add-entry=Events (1–5)', '--add-entry=Team (1–5)', '--separator=|', '--ok-label=Review')
  return parseArgs([...pair.split('|'), '--deploy', head])
}

async function approve(gui, events, team, head) {
  if (gui) {
    desktop('--question', '--default-cancel', '--ok-label=Deploy', '--cancel-label=Cancel',
      `--text=Deploy Events ${events} and Team ${team} to nnrgtechfest.pages.dev?\n\n` +
      `Preview ${head.slice(0, 12)}. Verify and back up main at ${base.slice(0, 7)}, then update main and publish the selected build.`)
    return
  }
  const prompt = createInterface({ input: process.stdin, output: process.stdout })
  try {
    requireMatch(await prompt.question('Type DEPLOY to approve these changes, or Enter to cancel: ') === 'DEPLOY',
      'Cancelled.')
  } finally {
    prompt.close()
  }
}

function push(commit, ref) {
  checkOrigin()
  git('push', '--no-force', '--no-follow-tags', '--recurse-submodules=no', 'origin', `${commit}:${ref}`)
  checkRef(ref, commit)
}

async function release({ events, team, deploy, revision }, gui) {
  if (deploy) {
    requireMatch(!process.env.CI && (gui || (process.stdin.isTTY && process.stdout.isTTY)),
      'Use the local desktop launcher or an interactive owner terminal.')
    requireMatch(process.getuid?.() === statSync(root).uid, 'Only the checkout owner can release.')
  }
  const head = revision ?? git('rev-parse', 'HEAD')
  checkSource(head, false)
  // No provider contact before deliberate approval. Dry runs stay offline.
  if (deploy) {
    console.log(`Events ${events} · Team ${team} · preview ${head}\n` +
      `Back up origin/main at ${base}, fast-forward main, then publish dist to ${project}.pages.dev.\n` +
      `Expected previous Pages release: ${live}`)
    await approve(gui, events, team, head)
    checkSource(head, true)
  }
  const temp = mkdtempSync(join(tmpdir(), 'nnrg-release-'))
  const cwd = join(temp, 'site')
  try {
    // Isolate the production build from the running preview and ignored local .env files.
    git('worktree', 'add', '--detach', cwd, head)
    symlinkSync(join(root, 'node_modules'), join(cwd, 'node_modules'), 'dir')
    if (deploy) checkPages(cwd)
    writeFileSync(join(cwd, 'designs.json'), `{ "events": ${events}, "team": ${team} }\n`)
    run(cwd, 'npm', ['run', 'build'], true)
    checkBuild(cwd, events, team)
    if (!deploy) return console.log(`Dry run complete for E${events}/T${team}. No provider contact, commits, pushes or deployments.`)

    checkSource(head, true)
    checkPages(cwd)
    const candidate = (...args) => run(cwd, 'git', args)
    if (candidate('diff', '--name-only', '--', 'designs.json')) {
      candidate('commit', '-m', `feat: select Events ${events} and Team ${team}`, '--only', '--', 'designs.json')
    }
    const commit = candidate('rev-parse', 'HEAD')
    candidate('merge-base', '--is-ancestor', base, commit)
    requireMatch(!candidate('status', '--porcelain'), 'Unexpected changes to release files.')
    const backup = `refs/heads/backup/pre-designs-${Date.now()}-${base.slice(0, 7)}`
    checkRef(main, base)
    checkRef(backup, null)
    push(base, backup)
    console.log('Verified backup', backup)
    checkRef(main, base)
    push(commit, main)
    console.log('Verified origin/main', commit)
    checkPages(cwd)
    checkRef(main, commit)
    run(cwd, 'wrangler', [
      'pages', 'deploy', 'dist', '--project-name', project, '--branch', 'main', '--commit-hash', commit,
    ], true)
  } finally {
    if (existsSync(join(cwd, '.git'))) git('worktree', 'remove', '--force', cwd)
    rmSync(temp, { recursive: true, force: true })
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  const gui = args[0] === '--gui'
  try {
    const selection = gui ? pickDesigns(args.slice(1)) : parseArgs(args)
    await release(selection, gui)
    if (gui) desktop('--info', `--text=Published Events ${selection.events} and Team ${selection.team} to nnrgtechfest.pages.dev.`)
  } catch (error) {
    if (gui && error.message === 'Cancelled.') process.exitCode = 0
    else {
      console.error(error.message)
      if (gui) {
        try {
          desktop('--error', '--no-markup', '--text=Release stopped. Check the terminal output and current main and Pages state before retrying.\n\n' + error.message)
        } catch { /* Terminal message already printed. */ }
      }
      process.exitCode = 1
    }
  }
}
