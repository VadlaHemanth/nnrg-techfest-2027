// Owner terminal only. No web server, shell evaluation or provider credentials here.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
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

function checkSource(head) {
  requireMatch(git('rev-parse', 'HEAD') === head && !git('status', '--porcelain'),
    'Use the clean checkout that produced this preview.')
  git('merge-base', '--is-ancestor', base, head)
  checkRef(main, base)
}

function checkBuild(cwd) {
  const dist = join(cwd, 'dist')
  const files = readdirSync(dist, { recursive: true })
  requireMatch(files.filter((f) => f.endsWith('index.html')).length === 41 &&
    existsSync(join(dist, '_headers')), 'Incomplete site build.')
  for (const file of files.filter((f) => /\.(js|css|html)$/.test(f))) {
    requireMatch(!/DesignPreview|design-controls|release:designs|eventsDesign|teamDesign/.test(
      readFileSync(join(dist, file), 'utf8')), 'Preview files in production output.')
  }
}

async function approve() {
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

async function release({ events, team, deploy, revision }) {
  if (deploy) requireMatch(process.stdin.isTTY && process.stdout.isTTY && !process.env.CI,
    'Release approval requires a local interactive terminal.')
  const head = revision ?? git('rev-parse', 'HEAD')
  checkSource(head)
  const temp = mkdtempSync(join(tmpdir(), 'nnrg-release-'))
  const cwd = join(temp, 'site')
  try {
    // Isolate the production build from the running preview and ignored local .env files.
    git('worktree', 'add', '--detach', cwd, head)
    symlinkSync(join(root, 'node_modules'), join(cwd, 'node_modules'), 'dir')
    checkPages(cwd)
    writeFileSync(join(cwd, 'designs.json'), `{ "events": ${events}, "team": ${team} }\n`)
    run(cwd, 'npm', ['run', 'build'], true)
    checkBuild(cwd)
    console.log(`\nEvents ${events} · Team ${team} · preview ${head}\n` +
      `Back up origin/main at ${base}, fast-forward main, then publish dist to ${project}.pages.dev.\n` +
      `Current Pages deployment: ${live}`)
    if (!deploy) return console.log('Dry run complete. No commits, pushes or deployments.')

    await approve()
    checkSource(head)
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
  try {
    await release(parseArgs(process.argv.slice(2)))
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
