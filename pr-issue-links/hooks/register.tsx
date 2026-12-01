import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { IssueRef, PrLinks } from '../types'

const links = atom({ plugin: 'pr-issue-links', key: 'links' } as const, null)

type ClosingIssue = { number: number; url: string; repository: { name: string; owner: { login: string } } }

export type PrView = { number: number; url: string; body: string; closingIssuesReferences: ClosingIssue[] }

// Full links, owner/repo#N and bare #N. The lookbehind skips HTML entities
// (&#39;) and fragments inside URLs.
const REFERENCE =
  /https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/(?:issues|pull)\/(\d+)|(?<![\w/&#.:-])(?:([\w.-]+)\/([\w.-]+))?#(\d+)\b/g

/**
 * Works out the issues a PR closes, as GitHub reports them, and every other
 * issue or PR its description mentions, in the order they appear.
 */
export const prLinks = (pr: PrView): PrLinks => {
  const [, owner = '', repo = ''] = new URL(pr.url).pathname.split('/')
  const ref =(refOwner: string, refRepo: string, number: string, url?: string): IssueRef & { key: string } => {
    const key = `${refOwner}/${refRepo}#${number}`.toLowerCase()
    const isHere = refOwner.toLowerCase() === owner.toLowerCase() && refRepo.toLowerCase() === repo.toLowerCase()

    return {
      key,
      label: isHere ? `#${number}` : `${refOwner}/${refRepo}#${number}`,
      url: url ?? `https://github.com/${refOwner}/${refRepo}/issues/${number}`
    }
  }

  const closes = pr.closingIssuesReferences.map(issue =>
    ref(issue.repository.owner.login, issue.repository.name, String(issue.number), issue.url)
  )
  const seen = new Set([...closes.map(issue => issue.key), ref(owner, repo, String(pr.number)).key])
  const related: IssueRef[] = []

  for (const match of pr.body.matchAll(REFERENCE)) {
    const [whole, urlOwner, urlRepo, urlNumber, refOwner, refRepo, refNumber] = match
    const found = urlOwner && urlRepo && urlNumber
      ? ref(urlOwner, urlRepo, urlNumber, whole)
      : ref(refOwner ?? owner, refRepo ?? repo, refNumber ?? '')
    if (seen.has(found.key)) continue

    seen.add(found.key)
    related.push({ label: found.label, url: found.url })
  }

  return { closes: closes.map(({ label, url }) => ({ label, url })), related }
}

/** Reads the current branch's PR, if it has one, and stores its links. */
async function refresh($: EngineInterface) {
  const fields = 'number,url,body,closingIssuesReferences'
  const view = await $.process.run(['gh', 'pr', 'view', '--json', fields]).catch(() => null)
  const found = view?.exitCode === 0 ? prLinks(JSON.parse(view.stdout) as PrView) : null
  await update($, links, () => found)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    void refresh($)

    return started
  })

  on('turn.complete', async ($, e, next) => {
    const completed = await next(e)
    void refresh($)

    return completed
  })

  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    const found = await read($, links)
    if (found === null || (found.closes.length === 0 && found.related.length === 0)) return next(e)

    const { Box, Link, Text } = $.ui.resolve(e)
    const list = (refs: IssueRef[]) =>
      refs.flatMap((issue, i) => [i > 0 ? ', ' : '', <Link key={issue.url} href={issue.url} label={issue.label} />])
    const parts = [
      found.closes.length > 0 ? ['Closes ', ...list(found.closes)] : [],
      found.related.length > 0 ? ['Related ', ...list(found.related)] : []
    ].filter(part => part.length > 0)

    return (
      <Box flexDirection="column">
        {await next(e)}
        <Text dimColor>{parts.flatMap((part, i) => (i > 0 ? [' · ', ...part] : part))}</Text>
      </Box>
    )
  })
}
