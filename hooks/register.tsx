import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { SnowLevel } from '../types'
import { LOOK, SCENE, SOUND, STYLE, problems } from './look'
import { buildScene } from './scene'

const PLUGIN = 'let-it-snow'
const STORE_LEVEL = 'level'
const STORE_LAST = 'lastLevel'
const STORE_HINT = 'fullscreenHintShown'

// How hard it snows in the terminal; the person's choice is kept in $.store.
const level = atom({ plugin: 'let-it-snow', key: 'level' } as const, 'normal' as SnowLevel)
// The level `/snow` with no word brings back after `off`.
const lastLevel = atom({ plugin: 'let-it-snow', key: 'lastLevel' } as const, 'normal' as SnowLevel)

type Profile = { density: number; speed: number; wind: number; label: string }

export const PROFILES: Record<Exclude<SnowLevel, 'off'>, Profile> = {
  light: { density: 90, speed: 0.75, wind: 0.6, label: 'a few flakes' },
  normal: { density: 38, speed: 1, wind: 1, label: 'steady snow' },
  heavy: { density: 16, speed: 1.25, wind: 1.4, label: 'heavy snow' },
  blizzard: { density: 7, speed: 1.8, wind: 3.5, label: 'a blizzard' },
}

const LEVELS: readonly SnowLevel[] = ['off', 'light', 'normal', 'heavy', 'blizzard']

const SCENE_SVG = buildScene()

// What `/snow <word>` asks for: a level, `on`, or nothing (toggle).
export function nextLevel(word: string, now: SnowLevel, last: SnowLevel): SnowLevel | undefined {
  const asked = word.trim().toLowerCase()

  if (asked === '') {
    return now === 'off' ? last : 'off'
  }
  if (asked === 'on') {
    return now === 'off' ? last : now
  }
  if (asked === 'more' || asked === 'less') {
    const at = LEVELS.indexOf(now)
    const to = asked === 'more' ? Math.min(LEVELS.length - 1, at + 1) : Math.max(0, at - 1)

    return LEVELS[to]
  }

  return LEVELS.find(one => one === asked)
}

function isLevel(value: unknown): value is SnowLevel {
  return typeof value === 'string' && LEVELS.some(one => one === value)
}

export const register: Register = on => {
  // Whether this load has already weighed the fullscreen hint.
  let isHintChecked = false

  on('session.start', async ($, e, next) => {
    const stored = await $.store.get(STORE_LEVEL)
    const storedLast = await $.store.get(STORE_LAST)

    if (isLevel(stored)) {
      await update($, level, () => stored)
    }
    if (isLevel(storedLast) && storedLast !== 'off') {
      await update($, lastLevel, () => storedLast)
    }

    await $.command.register({
      name: 'snow',
      description: 'Control the falling snow in the terminal: off, light, normal, heavy, blizzard, more, less',
      argumentHint: '[off|light|normal|heavy|blizzard|more|less]',
    })

    // While building: the line that would stop Desktop painting the look.
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))

    if (unpainted !== undefined) {
      $.ui.log(unpainted)
    }

    // Sound and style are newer than colors and scenes: an older build refuses
    // the whole set, so fall back to the look without them.
    try {
      await $.theme.set({ ...LOOK, sound: SOUND, style: STYLE })
    } catch (error) {
      $.ui.log(`let-it-snow: ${String(error)}`)
      await $.theme.set(LOOK)
    }

    return next(e)
  })

  on('command.run', { command: 'snow' }, async ($, e) => {
    const now = await read($, level)
    const last = await read($, lastLevel)
    const to = nextLevel(e.args, now, last)

    if (to === undefined) {
      return { text: `Unknown level "${e.args.trim()}". Try: /snow off, light, normal, heavy, blizzard, more, less` }
    }
    await update($, level, () => to)
    await $.store.set(STORE_LEVEL, to)

    if (to !== 'off') {
      await update($, lastLevel, () => to)
      await $.store.set(STORE_LAST, to)
    }

    return {
      text: to === 'off' ? 'Snow stopped. Type /snow to bring it back.' : `❄ Snow: ${to} (${PROFILES[to].label}).`,
    }
  })

  // Desktop and mobile: the snowy night behind the conversation.
  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || e.props.scene !== SCENE) {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)

    return <Svg source={SCENE_SVG} alt="Snow falling on a night of pine trees and Christmas lights" />
  })

  // Terminal fullscreen: snow drifting down behind the interface.
  on('ui.render', { component: 'Underlay' }, async ($, e, next) => {
    const now = await read($, level)

    if (e.surface !== 'terminal' || e.plugin !== PLUGIN || now === 'off') {
      return next(e)
    }
    const { Box, Client } = $.ui.resolve(e)
    const { density, speed, wind } = PROFILES[now]

    return (
      <Box width={e.props.columns} height={e.props.rows}>
        <Client key="snow" module="./snow.tsx" props={{ density, speed, wind }} width="100%" height="100%" />
      </Box>
    )
  })

  // The main screen has no snow underneath: a few rows of it fall above the prompt.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const now = await read($, level)

    if (e.surface !== 'terminal' || e.props.hasSurvey || now === 'off') {
      return next(e)
    }
    const isFullscreen = e.viewport?.isFullscreen === true
    const snowRows = Math.max(0, Math.min(3, e.props.maxRows))

    // On the main screen, say once (ever) how to get snow across the whole window.
    if (e.viewport?.isFullscreen === false && !isHintChecked) {
      isHintChecked = true

      if ((await $.store.get(STORE_HINT)) !== true) {
        await $.store.set(STORE_HINT, true)
        $.ui.toast('❄ For snow across the whole window, run /tui fullscreen (/tui default switches back).')
      }
    }
    if (isFullscreen || snowRows === 0) {
      return next(e)
    }
    const { Client } = $.ui.resolve(e)
    const { density, speed, wind } = PROFILES[now]

    return (
      <Client
        key="band-snow"
        module="./snow.tsx"
        props={{ density: Math.max(4, density / 3), speed, wind }}
        width={e.props.bodyColumns}
        height={snowRows}
      />
    )
  })
}
