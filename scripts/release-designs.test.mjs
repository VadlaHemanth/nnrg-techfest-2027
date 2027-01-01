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
