import type { On } from 'claude-code'
import { expect, test } from 'claude-code/testing'

import { nextLevel } from '../hooks/register'

const command = (args: string) =>
  ({
    command: 'snow',
    args,
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 100 },
  }) as const

const BAND = {
  plugin: 'let-it-snow',
  surface: 'terminal',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 4,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 4 },
    view: {},
  },
} as const

function engine(on: On, sets: unknown[]) {
  // Nothing sits beneath the mod: each hook here stands for the engine.
  on('command.register', () => ({ value: { command: 'snow' } }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('theme.set', (_, e) => {
    sets.push(e)

    return { value: { isDrawn: true, requestId: 'backdrop' } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.run', () => ({ text: '' }))
}

test('/snow picks a level, steps it, and toggles back to the last one', () => {
  expect(nextLevel('', 'normal', 'normal')).toBe('off')
  expect(nextLevel('', 'off', 'heavy')).toBe('heavy')
  expect(nextLevel('blizzard', 'light', 'light')).toBe('blizzard')
  expect(nextLevel('more', 'heavy', 'heavy')).toBe('blizzard')
  expect(nextLevel('more', 'blizzard', 'blizzard')).toBe('blizzard')
  expect(nextLevel('less', 'light', 'light')).toBe('off')
  expect(nextLevel('on', 'off', 'light')).toBe('light')
  expect(nextLevel('sideways', 'normal', 'normal')).toBe(undefined)
})

test('the session starts with the snowy look and its scene draws', async ($, on) => {
  const sets: unknown[] = []
  engine(on, sets)

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(sets.length).toBe(1)
  expect(JSON.stringify(sets[0])).toContain('snowy-night')

  for (const surface of ['desktop', 'mobile'] as const) {
    const ui = await $.ui.mount({
      plugin: 'let-it-snow',
      surface,
      component: 'Backdrop',
      requestId: 'backdrop',
      props: { scene: 'snowy-night', plugin: 'let-it-snow', glass: false },
    })
    expect(await ui.find({ type: 'Svg' })).toBeTruthy()
    await ui.unmount()
  }
})

test('the terminal gets falling snow, and /snow off stops it', async ($, on) => {
  engine(on, [])
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const snow = await $.ui.mount({
    plugin: 'let-it-snow',
    surface: 'terminal',
    component: 'Underlay',
    props: { columns: 100, rows: 30, isWorking: false, view: {} },
  })
  expect(await snow.find({ type: 'Client', key: 'snow' })).toBeTruthy()
  await snow.unmount()

  let band = await $.ui.mount(BAND)
  expect(await band.find({ type: 'Client', key: 'band-snow' })).toBeTruthy()
  await band.unmount()

  await $.command.run(command('off'))
  band = await $.ui.mount(BAND)
  expect(await band.find({ type: 'Client', key: 'band-snow' })).toBeFalsy()
  await band.unmount()

  await $.command.run(command('heavy'))
  band = await $.ui.mount(BAND)
  expect(await band.find({ type: 'Client', key: 'band-snow' })).toBeTruthy()
  await band.unmount()
})

test('more snow at each level up', async ($, on) => {
  engine(on, [])
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  const counts: number[] = []

  for (const level of ['light', 'normal', 'heavy', 'blizzard']) {
    await $.command.run(command(level))
    const ui = await $.ui.mount({
      plugin: 'let-it-snow',
      surface: 'terminal',
      component: 'Underlay',
      props: { columns: 80, rows: 24, isWorking: false, view: {} },
    })
    await ui.resize({ columns: 80, rows: 24, in: 'snow' })
    await ui.advance(300)
    const rows = await ui.findAll({ type: 'Text', in: 'snow' })
    counts.push(rows.map(row => row.text.replace(/\s/g, '').length).reduce((a, b) => a + b, 0))
    await ui.unmount()
  }
  expect(counts[0]! < counts[1]! && counts[1]! < counts[2]! && counts[2]! < counts[3]!).toBe(true)
})
