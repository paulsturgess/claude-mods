import { expect, test } from 'claude-code/testing'

import { prLinks } from './register'

const pr = (body: string, closing: number[] = []) => ({
  number: 427,
  url: 'https://github.com/acme/app/pull/427',
  body,
  closingIssuesReferences: closing.map(number => ({
    number,
    url: `https://github.com/acme/app/issues/${number}`,
    repository: { name: 'app', owner: { login: 'acme' } }
  }))
})

test('closing issues come from GitHub and every other reference is related', async () => {
  const links = prLinks(pr('Closes #426\n\nRelates to #420. Found on #418 and #420 again, see #427.', [426]))

  expect(links.closes).toEqual([{ label: '#426', url: 'https://github.com/acme/app/issues/426' }])
  expect(links.related.map(ref => ref.label)).toEqual(['#420', '#418'])
})

test('full links and other repositories are kept as written', async () => {
  const links = prLinks(pr('See acme/other#1990 and https://github.com/acme/app/pull/422.'))

  expect(links.related).toEqual([
    { label: 'acme/other#1990', url: 'https://github.com/acme/other/issues/1990' },
    { label: '#422', url: 'https://github.com/acme/app/pull/422' }
  ])
})

test('HTML entities and URL fragments are not references', async () => {
  const links = prLinks(pr("It&#39;s at https://example.com/page#3 and colour #fff."))

  expect(links.related).toEqual([])
})
