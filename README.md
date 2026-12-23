# Weglot Translate Action

GitHub Action to translate localization files using your [Weglot](https://weglot.com) project.

The action requires a **Weglot 2.0** project. See the [Translate Action page](https://developers.weglot.com/frameworks-and-ai/translate-action) on the Weglot developer documentation for an overview.

## Usage

### Minimal (write files to disk)

```yaml
- uses: actions/checkout@v4
- uses: weglot/translate-action@v2
  with:
    api-key: ${{ secrets.WEGLOT_API_KEY }}
    source-path: locales/en.json
  # Translated files appear in the same directory (e.g. locales/fr.json, locales/de.json)
```

### With output directory and target languages

```yaml
- uses: weglot/translate-action@v2
  with:
    api-key: ${{ secrets.WEGLOT_API_KEY }}
    source-path: "locales/**/*.json"
    output-dir: dist/locales
    languages: fr,de,es
```

### Scheduled sync (keep repo in sync with Dashboard edits automatically)

If you edit translations directly in the Weglot Dashboard, you can have the action pull those changes into the repo on a schedule — no manual comment or source-file push required. Add a `schedule:` trigger (and optionally `workflow_dispatch:` for on-demand runs):

```yaml
name: Sync translations from Weglot

on:
  schedule:
    - cron: '0 3 * * *'   # nightly at 03:00 UTC
  workflow_dispatch:        # allow manual trigger from the Actions tab

jobs:
  sync:
    runs-on: ubuntu-latest
    permissions:
      contents: write
      issues: write
      pull-requests: write
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0   # full history needed for git rebase in pr mode
      - uses: weglot/translate-action@v2
        with:
          api-key: ${{ secrets.WEGLOT_API_KEY }}
          source-path: locales/en.json
          output-mode: pr
          github-token: ${{ secrets.GITHUB_TOKEN }}
```

The action fetches the latest translations from Weglot (including any Dashboard edits) and opens or updates a `translations/<hash>` PR if anything changed. If the repo is already in sync, it exits cleanly with no commit or PR.

### Refresh translations on demand (comment trigger)

If you update translations directly in the Weglot dashboard and want to pull those changes into the open PR without pushing new source-file commits, you can comment `/update` on the PR. The action re-fetches translations from Weglot and pushes a new commit if anything changed, then replies with the result.

Add `issue_comment` as a second trigger — the action handles the `/update` check itself:

```yaml
name: Translate

on:
  push:
    branches: [main]
    paths:
      - locales/en.json
  issue_comment:
    types: [created]

jobs:
  translate:
    runs-on: ubuntu-latest
    permissions:
      contents: write
      issues: write
      pull-requests: write
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0   # full history needed for git rebase in pr mode
      - uses: weglot/translate-action@v2
        with:
          api-key: ${{ secrets.WEGLOT_API_KEY }}
          source-path: locales/en.json
          output-mode: pr
          github-token: ${{ secrets.GITHUB_TOKEN }}
```

### Create a PR with translations

In **`output-mode: pr`**, the action uses a deterministic branch name `translations/<16-char-hex>` derived from your **`source-path`**, **`output-dir`**, and **API key** (hashed; the key is never placed in the branch name). **Target languages are not part of the hash**, so adding a language in Weglot or changing the `languages` input updates the same branch and the same open PR. Use different `source-path` and/or `output-dir` (or a different Weglot project key) for a second job in the same repository.

```yaml
jobs:
  translate:
    runs-on: ubuntu-latest
    permissions:
      contents: write   # required for creating a branch and PR
      pull-requests: write
    steps:
      - uses: actions/checkout@v4
      - uses: weglot/translate-action@v2
        with:
          api-key: ${{ secrets.WEGLOT_API_KEY }}
          source-path: locales/en.json
          output-mode: pr
          github-token: ${{ secrets.GITHUB_TOKEN }}
```

> **Note — repo-level permission required:** PR mode also needs **"Allow GitHub Actions to create and approve pull requests"** enabled in your repository (Settings → Actions → General → Workflow permissions). This setting is **off by default** on new repositories. Without it, the action pushes the branch and exits with success, but no PR is opened.
>
> Enable it via the GitHub UI, or with the GitHub CLI:
> ```bash
> gh api -X PUT /repos/OWNER/REPO/actions/permissions/workflow \
>   -F can_approve_pull_request_reviews=true
> ```

## Inputs

| Input | Required | Default | Description |
|-------|----------|---------|-------------|
| `api-key` | Yes | - | API key of your Weglot 2.0 project. |
| `source-path` | Yes | - | Path or glob to source file(s), e.g. `locales/en.json` or `locales/**/*.json`. |
| `output-dir` | No | (same as source) | Directory for translated files. The path below where the `source-path` glob starts is kept, including the language folder, so `locales/**/*.json` with `output-dir: dist/locales` writes `locales/en/common.json` as `dist/locales/fr/common.json`. The action fails before translating if two files would be written to the same path. |
| `output-mode` | No | `files` | `files` = write to disk; `pr` = push to deterministic branch `translations/<hash>` and open or update one PR per stream (see above). |
| `languages` | No | (from project) | Comma-separated target language codes (e.g. `fr,de`). If empty, uses all **enabled** languages from your Weglot project. |
| `translation-timeout` | No | `300` | Max seconds to wait for queued LLM translations before failing. Weglot v2 translates via LLM, which is queued, so first runs may wait a little. Already-translated strings are cached, so a re-run (or the scheduled sync) resumes any leftover work. |
| `github-token` | When `output-mode: pr` | - | Token for the GitHub API and `git push`. Use `${{ secrets.GITHUB_TOKEN }}`. Job needs `contents: write`, `issues: write`, and `pull-requests: write`. The repo must also have "Allow GitHub Actions to create and approve pull requests" enabled (see note above). |

> **First-run translation latency:** Weglot v2 uses LLM translation, which is processed
> in a queue. The first time a string is translated for a given language the action may
> wait a few seconds (up to `translation-timeout`) for the queue to resolve. Translated
> strings are cached, so subsequent runs are immediate and a re-run resumes any work that
> timed out.

## Outputs

- `output-path`: Directory where translated files were written (`files` mode).
- `pr-branch`: Branch name used in `pr` mode (`translations/<hex>`).
- `pr-url`: URL of the pull request (`pr` mode) when a PR exists or was created; may be omitted when there was nothing new to push.

In workflow expressions, use bracket notation for hyphenated outputs, e.g. `${{ steps.<id>.outputs['output-path'] }}`.
