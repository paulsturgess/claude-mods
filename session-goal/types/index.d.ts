export type Goal = { text: string | null; attempts: number }

declare module 'claude-code' {
  interface PluginState {
    'session-goal': { goal: Goal }
  }
}
