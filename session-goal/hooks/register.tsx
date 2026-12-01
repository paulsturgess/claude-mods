import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Goal } from '../types'
import { cut, goalFrom, goalPrompt, issueLinkIn, transcriptOf } from './goal'

// Bounds what a session that never settles on a goal spends on Haiku.
const MAX_ATTEMPTS = 5
const RECENT_MESSAGES = 40

const goal = atom({ plugin: 'session-goal', key: 'goal' } as const, { text: null, attempts: 0 } as Goal)

let isAsking = false

/** Asks Haiku for the goal; resolves to whether Haiku could tell. */
async function askHaiku($: EngineInterface, keep: 'start' | 'end', maxLength: number) {
  if (isAsking) return false
  isAsking = true

  try {
    const messages = await (keep === 'end' ? $.session.messages({ last: RECENT_MESSAGES }) : $.session.messages())
    if (!Array.isArray(messages)) return false

    const prompt = goalPrompt(transcriptOf(messages, keep), maxLength)
    const reply = await $.model.complete({ model: 'haiku', prompt, maxTokens: 200, effort: 'low' }).catch(() => null)
    const text = reply?.isAnswered ? goalFrom(reply.text, maxLength) : null
    await update($, goal, current =>
      current.text !== null ? current : { text, attempts: text === null ? current.attempts + 1 : current.attempts }
    )

    return text !== null
  } finally {
    isAsking = false
  }
}

/** Uses a linked issue's title as the goal, which costs no tokens. */
async function useIssueTitle($: EngineInterface, prompt: string, maxLength: number) {
  const link = issueLinkIn(prompt)
  if (link === null || (await read($, goal)).text !== null) return

  const view = await $.process.run(['gh', 'issue', 'view', link, '--json', 'number,title']).catch(() => null)
  if (view?.exitCode !== 0) return

  const issue = JSON.parse(view.stdout) as { number: number; title: string }
  await update($, goal, current =>
    current.text !== null ? current : { ...current, text: cut(`${issue.title} (#${issue.number})`, maxLength) }
  )
}

export const register: Register = (on, options) => {
  const maxLength = Number(options.max_length ?? 200)

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'session-goal',
      description: 'Set the session goal shown in the footer, or with no text, ask Haiku for it again'
    })

    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    if (!e.command && !e.isMeta) void useIssueTitle($, e.text, maxLength).catch(() => undefined)

    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const completed = await next(e)
    const current = await read($, goal)
    if (e.agentId === undefined && current.text === null && current.attempts < MAX_ATTEMPTS) {
      void askHaiku($, 'start', maxLength)
    }

    return completed
  })

  on('command.run', { command: 'session-goal' }, async ($, e) => {
    const typed = e.args.trim()
    if (typed !== '') {
      await update($, goal, () => ({ text: cut(typed, maxLength), attempts: MAX_ATTEMPTS }))

      return { text: `Goal set: ${cut(typed, maxLength)}` }
    }
    if (isAsking) return { text: 'Haiku is already working out the goal. Try again in a moment.' }

    await update($, goal, () => ({ text: null, attempts: 0 }))
    const isFound = await askHaiku($, 'end', maxLength)

    return {
      text: isFound
        ? `Goal: ${(await read($, goal)).text}`
        : 'Haiku couldn\'t tell the goal from the recent messages. Set the goal with /session-goal <text>.'
    }
  })

  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    const { text } = await read($, goal)
    if (text === null) return next(e)

    const { Box, Text } = $.ui.resolve(e)

    return (
      <Box flexDirection="column">
        <Text dimColor wrap="truncate-end">
          Goal: {text}
        </Text>
        {await next(e)}
      </Box>
    )
  })
}
