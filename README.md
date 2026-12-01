# claude-mods

A Claude Code plugin marketplace of personal mods.

## pr-issue-links

Adds a dim row to the terminal footer, just above the PR hint line, listing
the issues the current branch's pull request closes and the other issues or
pull requests its description mentions. Each number is a clickable link.

```
Closes #426 · Related #422, acme/other#1990
```

- **Closes** lists the issues GitHub reports as closed by the pull request.
- **Related** lists every other `#N`, `owner/repo#N` or full GitHub issue or
  pull request link in the description, in the order they appear. Closing
  issues, the pull request's own number and duplicates are left out.

The data comes from `gh pr view --json number,url,body,closingIssuesReferences`,
run when a session starts and after each turn. A branch with no pull request
shows nothing.

The mod needs the [GitHub CLI](https://cli.github.com) installed and signed in
(`gh auth login`).

### Install

```
/plugin marketplace add paulsturgess/claude-mods
/plugin install pr-issue-links@claude-mods
```

## session-goal

Adds a dim line to the terminal footer, above the PR row, saying what the
session is trying to achieve.

```
Goal: Stop invoices double-counting credit notes when a refund crosses a billing period (#431)
```

- When your prompt links exactly one GitHub issue, the goal is that issue's
  title, read with `gh issue view`. No tokens are spent.
- Otherwise, after each turn, the mod asks Haiku for the goal, sending your
  prompts, Claude's replies and the tool results Claude read. Haiku answers
  `UNKNOWN` until the session's purpose is clear. The mod stops
  asking once Haiku gives a goal, or after 5 turns without one.
- `/session-goal <text>` sets the goal yourself. `/session-goal` on its own
  asks Haiku again from the last 40 messages, for when the session has
  changed direction.

Each Haiku call is a few thousand tokens at most, billed to the session like
any other request. The `max_length` option (default 200 characters) sets how
long the goal can be. The line is cut to the terminal's width.

### Install

```
/plugin marketplace add paulsturgess/claude-mods
/plugin install session-goal@claude-mods
```

## License

[MIT](LICENSE)
