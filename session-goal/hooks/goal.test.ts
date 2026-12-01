import { expect, test } from 'claude-code/testing'

import { goalFrom, issueLinkIn, transcriptOf } from './goal'

test('a prompt linking one issue names that issue', async () => {
  expect(issueLinkIn('Fix https://github.com/acme/app/issues/431 please')).toEqual(
    'https://github.com/acme/app/issues/431'
  )
  expect(issueLinkIn('See https://github.com/acme/app/issues/431 and again https://github.com/acme/app/issues/431')).toEqual(
    'https://github.com/acme/app/issues/431'
  )
})

test('a prompt linking no issue, a PR or two issues names none', async () => {
  expect(issueLinkIn('Tidy the README')).toEqual(null)
  expect(issueLinkIn('Review https://github.com/acme/app/pull/12')).toEqual(null)
  expect(issueLinkIn('https://github.com/acme/app/issues/1 and https://github.com/acme/app/issues/2')).toEqual(null)
})

test("Haiku's reply loses its prefix, quotes and full stop", async () => {
  expect(goalFrom('Goal: "Stop invoices double-counting credit notes (#431)".\n', 120)).toEqual(
    'Stop invoices double-counting credit notes (#431)'
  )
})

test('UNKNOWN and an empty reply give no goal', async () => {
  expect(goalFrom('UNKNOWN', 120)).toEqual(null)
  expect(goalFrom('\n  \n', 120)).toEqual(null)
})

test('a long goal is cut to the limit with an ellipsis', async () => {
  const goal = goalFrom('Stop invoices double-counting credit notes when a refund crosses a billing period', 40)

  expect((goal ?? '').length <= 40).toEqual(true)
  expect(goal?.endsWith('…')).toEqual(true)
})

test('the transcript keeps tool results, where the linked issue usually is', async () => {
  const transcript = transcriptOf(
    [
      { role: 'user', text: 'Fix https://github.com/acme/app/issues/431', toolUses: [] },
      {
        role: 'assistant',
        text: 'Please run treeboot first.',
        toolUses: [
          {
            tool_use_id: 'toolu_1',
            tool: 'Bash',
            input: { command: 'gh issue view 431' },
            text: 'Invoices double-count credit notes'
          }
        ]
      }
    ],
    'start'
  )

  expect(transcript.includes('Person: Fix https://github.com/acme/app/issues/431')).toEqual(true)
  expect(transcript.includes('Claude: Please run treeboot first.')).toEqual(true)
  expect(transcript.includes('Invoices double-count credit notes')).toEqual(true)
})
