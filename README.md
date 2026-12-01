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

## License

[MIT](LICENSE)
