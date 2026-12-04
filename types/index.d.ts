export type SnowLevel = 'off' | 'light' | 'normal' | 'heavy' | 'blizzard'

declare module 'claude-code' {
  interface PluginState {
    'let-it-snow': { level: SnowLevel; lastLevel: SnowLevel }
  }
}
