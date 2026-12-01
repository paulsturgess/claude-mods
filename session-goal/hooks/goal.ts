import type { SessionMessage } from 'claude-code'

const TRANSCRIPT_LIMIT = 16_000
const TOOL_INPUT_LIMIT = 300
const TOOL_RESULT_LIMIT = 1_500

const ISSUE_LINK = /https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/issues\/\d+/g

export const cut = (text: string, limit: number) =>
  text.length <= limit ? text : `${text.slice(0, limit - 1).trimEnd()}…`

/** The GitHub issue a prompt is about, when it links exactly one. */
export const issueLinkIn = (prompt: string): string | null => {
  const links = new Set(prompt.match(ISSUE_LINK) ?? [])

  return links.size === 1 ? ([...links][0] ?? null) : null
}

/**
 * The session as text for Haiku. Tool results are included because Claude's
 * reply is often short ("please run treeboot") while the issue it read is in
 * a tool result.
 */
export const transcriptOf = (messages: readonly SessionMessage[], keep: 'start' | 'end') => {
  const lines = messages.flatMap(message => {
    if (message.role === 'user') return message.text ? [`Person: ${message.text}`] : []

    const tools = message.toolUses.map(use =>
      [
        `Tool ${use.tool} ${cut(JSON.stringify(use.input), TOOL_INPUT_LIMIT)}`,
        use.text ? cut(use.text, TOOL_RESULT_LIMIT) : ''
      ].join('\n')
    )

    return [...(message.text ? [`Claude: ${message.text}`] : []), ...tools]
  })
  const text = lines.join('\n\n')
  if (text.length <= TRANSCRIPT_LIMIT) return text

  return keep === 'start' ? text.slice(0, TRANSCRIPT_LIMIT) : text.slice(-TRANSCRIPT_LIMIT)
}

export const goalPrompt = (transcript: string, maxLength: number) =>
  [
    'Below is part of a Claude Code session: the person\'s prompts, Claude\'s replies and the tool results Claude read.',
    `In one plain sentence of at most ${maxLength} characters, say what the session is trying to achieve, as a task.`,
    'Name the issue number when there is one, for example: Stop invoices double-counting credit notes when a refund crosses a billing period (#431)',
    'Reply with the sentence alone: no "Goal:" prefix, no quotes and no full stop.',
    'If the session has not yet shown what it is for, reply UNKNOWN.',
    '',
    '<session>',
    transcript,
    '</session>'
  ].join('\n')

/** Haiku's reply as a goal line, or null when Haiku couldn't tell. */
export const goalFrom = (reply: string, maxLength: number): string | null => {
  const line = reply.split('\n').map(part => part.trim()).find(part => part.length > 0) ?? ''
  const goal = line
    .replace(/^["'`]+|["'`]+$/g, '')
    .replace(/^goal:\s*/i, '')
    .replace(/\.$/, '')
    .trim()
  if (goal === '' || /^unknown$/i.test(goal)) return null

  return cut(goal, maxLength)
}
