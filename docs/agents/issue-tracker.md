# Issue tracker: GitHub

Issues and specs for this repo live as GitHub issues in the LiftLog GitHub Project: owner `BraveHeart-tex`, number `4`, configured as `PROJECT` in [`scripts/project-status.mjs`](../../scripts/project-status.mjs). The Project is the source for issue discovery and also holds issues from other repositories, so scope every Project query with `repo:BraveHeart-tex/Liftlog`. Use the `gh` CLI for all operations. Ticket shape, sizing, labels and closing follow [tickets](../tickets.md).

## Conventions

- **Create an issue**: `node scripts/create-issue.mjs ...` per [tickets creating](../tickets.md#creating).
- **Publish a breakdown** (a parent with sub-issues): `node scripts/publish-tickets.mjs <manifest>` per [publishing a breakdown](../tickets.md#publishing-a-breakdown).
- **Start an issue**: `node scripts/start-issue.mjs <n>` per [selecting work](../tickets.md#selecting-work).
- **Select work**: the Project's **Next up** view, per [selecting work](../tickets.md#selecting-work).
- **Find issues**, including related issues and legacy IDs: query the Project with its [filter syntax](https://docs.github.com/en/issues/planning-and-tracking-with-projects/customizing-views-in-your-project/filtering-projects), then read each hit directly:

  ```sh
  gh project item-list 4 --owner BraveHeart-tex --limit 500 --format json \
    --query 'repo:BraveHeart-tex/Liftlog <keywords, legacy ID or filters>' \
    --jq '[.items[] | {number: .content.number, title, status, priority, labels}]'
  ```

  Filters: `is:open`, `label:<name>`, `status:<name>`, `priority:<name>`, `parent-issue:BraveHeart-tex/Liftlog#<n>`; free text matches titles and numbers.

- **Read an issue** whose number or URL is known, without a Project query: `gh issue view <number|url> --json number,title,body,labels,comments --jq '{number,title,body,labels:[.labels[].name],comments:[.comments[].body]}'`.
- **Comment on an issue**: `gh issue comment <number> --body "..."`
- **Apply / remove labels**: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`, with labels from [triage labels](../triage-labels.md).
- **Set Priority / Status**: `gh project item-edit 4 --owner BraveHeart-tex --url <issue-url> --field Priority --value High`, with values from [tickets](../tickets.md); one field per call.
- **Close**: `gh issue close <number> --comment "..."`

Infer the repo from `git remote -v`; `gh` does this automatically when run inside a clone.

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Set to `yes` if this repo treats external PRs as feature requests; `/triage` reads this flag.)_

When set to `yes`, PRs run through the same labels and states as issues, using the `gh pr` equivalents:

- **Read a PR**: `gh pr view <number> --comments` and `gh pr diff <number>` for the diff.
- **List external PRs for triage**: `gh pr list --state open --json number,title,body,labels,author,authorAssociation,comments` then keep only `authorAssociation` of `CONTRIBUTOR`, `FIRST_TIME_CONTRIBUTOR`, or `NONE` (drop `OWNER`/`MEMBER`/`COLLABORATOR`).
- **Comment / label / close**: `gh pr comment`, `gh pr edit --add-label`/`--remove-label`, `gh pr close`.

GitHub shares one number space across issues and PRs, so a bare `#42` may be either: resolve with `gh pr view 42` and fall back to `gh issue view 42`.

## When a skill says "publish to the issue tracker"

One ticket: `scripts/create-issue.mjs` per [tickets creating](../tickets.md#creating). A parent with sub-issues: `scripts/publish-tickets.mjs` per [publishing a breakdown](../tickets.md#publishing-a-breakdown).

## When a skill says "fetch the relevant ticket"

Use the structured `gh issue view` command under Conventions. Do not combine
`--comments` with `--json`; the installed CLI treats them as mutually exclusive.

## Wayfinding operations

Used only by `/wayfinder`: see [wayfinding](wayfinding.md).
