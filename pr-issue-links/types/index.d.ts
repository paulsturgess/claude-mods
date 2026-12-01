export type IssueRef = { label: string; url: string }

export type PrLinks = { closes: IssueRef[]; related: IssueRef[] }

declare module 'claude-code' {
  interface PluginState {
    'pr-issue-links': { links: PrLinks | null }
  }
}
