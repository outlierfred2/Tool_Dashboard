# Tool Dashboard

A static, dependency-free hub for public repositories owned by `outlierfred2`.

## Run locally

Open `index.html` in a browser, or run `python3 -m http.server 8000` in this directory and open http://localhost:8000.

## How discovery works

- The browser reads the public GitHub REST API, including all pages of results. No token or sign-in is used. GitHub Pages-enabled projects link directly to their deployed Pages URL (a configured GitHub Pages homepage is preferred).
- Repositories identified as skills, templates, starters or boilerplate by name, topic or GitHub's template flag link to their source repository.
- Other repositories are shown without a launch link rather than assuming they have a deployment.
- The dashboard itself is excluded by normalized name (Tool_Dashboard, Tool-Dashboard, GitHub-Dashboard).
- The catalog is cached locally for 30 minutes. The refresh button requests a new list. If GitHub is unreachable or rate-limited, the dashboard shows the last successful catalog, or a starter list on first visit.
- The starter list includes the supplied JSON Viewer URL and locally identified repos. The two other starter tool links follow GitHub Pages conventions and aren't independently verified. GitHub's `has_pages` flag indicates Pages is enabled, not that a deployment has successfully completed.
- If a repository needs custom categorization or wording, add an entry to `overrides` in `catalog.js` using its lowercase name.

## Personal preferences

- Use **+ Add quick link** in the Quicklinks section to save a link with a name, URL, and optional description. Edit or remove personal links using the controls on their cards. Built-in quick links remain available to everyone.
- Personal quick links and the last selected filter (All, Tools, Quicklinks, or Skills & templates) are stored in browser local storage. They survive reloads and catalog refreshes but are not synced between browsers or devices.
- Clearing this site's browser storage resets these preferences.

## Deploy to GitHub Pages

Push the files to a repository named `Tool_Dashboard`. Enable Pages in repository Settings > Pages, choose Deploy from a branch, and select the default branch and root folder. No build step is needed. The expected Pages address is https://outlierfred2.github.io/Tool_Dashboard/.

## Tests

Run `node --test` to test catalog classification, URL generation, self-exclusion, pagination, external search, and local preferences.
