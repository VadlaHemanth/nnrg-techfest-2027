import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkLive, parseArgs } from './release-designs.mjs'

test('dry run by default, deploy only on an exact flag and pinned commit', () => {
  const sha = 'a'.repeat(40)
  assert.equal(parseArgs(['2', '1']).deploy, false)
  assert.equal(parseArgs(['3', '5', '--dry-run']).deploy, false)
  assert.deepEqual(parseArgs(['4', '3', '--deploy', sha]), { events: 4, team: 3, deploy: true, revision: sha })
  for (const args of [[], ['0', '1'], ['1', '6'], ['1', '2;echo'], ['1', '2', '--deploy'],
    ['2', '4', '--deploy', 'main'], ['2', '3', '--dry-run', '--deploy'], ['1', '3', '--yes']]) {
    assert.throws(() => parseArgs(args))
  }
})

test('only accepts the expected Logo Red production deployment', () => {
  const current = {
    Deployment: 'https://cd99cf3c.nnrgtechfest.pages.dev',
    Branch: 'main', Environment: 'Production', Source: '1e08037',
  }
  checkLive([current])
  assert.throws(() => checkLive([]))
  for (const key of Object.keys(current)) {
    assert.throws(() => checkLive([{ ...current, [key]: 'other' }, current]))
  }
})

// Nothing in the harness PATH can reach a remote or open a real desktop dialog.
function simulate(t, scenario, args = []) {
  const bin = mkdtempSync(join(tmpdir(), 'nnrg-owner-test-'))
  t.after(() => rmSync(bin, { recursive: true, force: true }))
  symlinkSync(process.execPath, join(bin, 'node'))
  symlinkSync('/usr/bin/dirname', join(bin, 'dirname'))
  const mock = (name, body) => writeFileSync(join(bin, name),
    '#!/bin/sh\nset -eu\necho "' + name + ' $*" >> "$PATH/log"\n' + body, { mode: 0o700 })
  mock('zenity', `
    case "$*" in
      *--forms*) echo '3|2' ;;
      *--question*) [ "$CASE" != cancel ] ;;
    esac
  `)
  mock('git', `
    base=1e08037b3ddba56316e8ddb64687e5d7303c9a54
    case "$1" in
      rev-parse) echo aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa ;;
      remote) echo https://github.com/VadlaHemanth/nnrg-techfest-2027.git ;;
      config) echo false ;;
      status) if [ "$CASE" = dirty ]; then echo ' M designs.json'; fi ;;
      merge-base|commit) ;;
      diff) echo designs.json ;;
      worktree) if [ "$2" = add ]; then /bin/mkdir "$4"; fi ;;
      ls-remote)
        case "$4" in
          refs/heads/main)
            if [ -f "$PATH/main" ]; then base=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa; fi
            if [ "$CASE" = moved ]; then base=wrong; fi
            printf '%s\\t%s\\n' "$base" "$4" ;;
          refs/heads/backup/*)
            if [ -f "$PATH/backup" ]; then printf '%s\\t%s\\n' "$base" "$4"; fi ;;
          *) exit 91 ;;
        esac ;;
      push)
        case "$6" in
          *:refs/heads/backup/*) [ "$CASE" != no-backup ] && : > "$PATH/backup" ;;
          *:refs/heads/main) [ -f "$PATH/backup" ] && : > "$PATH/main" ;;
          *) exit 92 ;;
        esac ;;
      *) exit 93 ;;
    esac
  `)
  mock('npm', `
    [ "$NNRG_DESIGN_PREVIEW" = 0 ]
    [ "$*" = 'run build' ]
    /bin/mkdir -p dist/events
    echo 'data-team-design="2" data-event-design="3"' > dist/index.html
    /bin/cp dist/index.html dist/events/
    : > dist/_headers
    i=0
    while [ "$i" -lt 39 ]; do : > "dist/$i-index.html"; i=$((i+1)); done
    if [ "$CASE" = picker ]; then echo 'DesignPreview' > dist/leak.js; fi
  `)
  mock('wrangler', `
    case "$*" in
      'pages deployment list --project-name nnrgtechfest --environment production --json')
        if [ "$CASE" = pages ]; then echo '[]'; else
          echo '[{"Deployment":"https://cd99cf3c.nnrgtechfest.pages.dev","Branch":"main","Environment":"Production","Source":"1e08037"}]'
        fi ;;
      'pages deploy dist --project-name nnrgtechfest --branch main --commit-hash '*) ;;
      *) exit 94 ;;
    esac
  `)
  const result = spawnSync('./deploy-designs', args, {
    encoding: 'utf8', env: { PATH: bin, CASE: scenario, TMPDIR: bin },
  })
  return { ...result, log: readFileSync(join(bin, 'log'), 'utf8') }
}

test('local owner confirms once, backup is verified before updating main and the locked Pages project', t => {
  const { status, log, stderr } = simulate(t, 'approved')
  assert.equal(status, 0, stderr)
  assert.match(log, /--question --default-cancel --ok-label=Deploy.*Events 3 and Team 2/)
  assert.match(log, /--no-force .*1e08037\w+:refs\/heads\/backup\/pre-designs-.*\ngit remote/)
  assert.match(log, /git push .*:refs\/heads\/backup\/.*\n[^]*git ls-remote .*backup\/[^]*git push .*:refs\/heads\/main\n[^]*wrangler pages deploy dist --project-name nnrgtechfest --branch main --commit-hash a{40}\n/)
})

test('cancelling the native confirmation exits before provider contact', t => {
  const { status, log } = simulate(t, 'cancel')
  assert.equal(status, 0)
  assert.doesNotMatch(log, /ls-remote|wrangler|git push|npm run/)
})

const prefilled = ['3', '2', 'a'.repeat(40)]

test('the picker command skips entry but still needs one native approval', t => {
  const { status, log, stderr } = simulate(t, 'approved', prefilled)
  assert.equal(status, 0, stderr)
  assert.doesNotMatch(log, /--forms/)
  assert.equal(log.match(/--question/g)?.length, 1)
  assert.match(log, /--default-cancel --ok-label=Deploy.*Events 3 and Team 2[^]*Preview a{12}\.[^]*git ls-remote/)
  assert.match(log, /wrangler pages deploy dist/)
})

test('cancelling a prefilled release stays offline', t => {
  const { status, log } = simulate(t, 'cancel', prefilled)
  assert.equal(status, 0)
  assert.match(log, /--question/)
  assert.doesNotMatch(log, /--forms|ls-remote|wrangler|git push|npm run/)
})

test('rejects a dirty checkout, stale preview or malformed desktop command before approval', t => {
  for (const [scenario, args] of [
    ['dirty', prefilled], ['stale', ['3', '2', 'b'.repeat(40)]],
    ['invalid', ['3', '2']], ['invalid', ['6', '2', prefilled[2]]],
    ['invalid', ['3', '2', 'main']], ['invalid', [...prefilled, '--yes']],
  ]) {
    const { status, log } = simulate(t, scenario, args)
    assert.equal(status, 1)
    assert.doesNotMatch(log, /--forms|--question|ls-remote|wrangler|git push|^npm run/m)
  }
})

for (const scenario of ['moved', 'pages', 'picker', 'no-backup']) {
  test('owner guard stops before updating main on ' + scenario, t => {
    const { status, log } = simulate(t, scenario)
    assert.equal(status, 1)
    assert.doesNotMatch(log, /git push .*:refs\/heads\/main|wrangler pages deploy dist/)
  })
}
