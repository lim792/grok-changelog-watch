# Grok Changelog Watch

> A daily, source-linked digest of what changed in Grok Build, Grok Bot and Grok, collected by a Grok Bot routine and published as a web app built with Grok Build.

**Status: live, building in public.** The web app is published and the Grok Bot routine runs daily. The sections below will be updated as the project grows.

**Live app:** [lim792.github.io/grok-changelog-watch](https://lim792.github.io/grok-changelog-watch/)
**Demo video:** coming soon

The site is a static HTML, CSS and JavaScript page with no build step. It uses the shared light-mode design system in [docs/DESIGN.md](docs/DESIGN.md).

## Why

Grok ships changes across several products, and the updates are spread over release notes, docs and posts on X. The plan is for this app to put each day's changes on one page, with a link to the source for every item, so a builder can catch up quickly.

## How Grok was used (planned split)

| Part | Made with | Planned job |
| --- | --- | --- |
| Daily collection | Grok Bot routine on its own computer | Read public posts from official Grok accounts and the public changelog, keep only real changes, and write `data/changes.json` |
| Publishing the data | Grok Bot | Commit the day's `data/changes.json` to this repo |
| The web app | Grok Build cloud agent | Build the timeline, filters and "new since" view, then publish the app |
| The repo | Grok Build (Export to GitHub) | Push the app's code to this repository |
| Demo video edit and README draft | Grok Bot | Trim the recording and draft this README, which I then edit |

No Grok API keys are planned for this project. The paste-ready briefs for the routine and the app are in the [prompts](prompts/) folder.

## Architecture (planned)

```mermaid
flowchart LR
  X[Public X posts from official Grok accounts] --> BOT[Grok Bot daily routine]
  CL[Public Grok changelog] --> BOT
  BOT --> DATA[data/changes.json in this repo]
  DATA --> APP[Web app built with Grok Build]
  APP --> LIVE[Published app on grok.me]
```

## Prompts

The main prompts are kept in the [prompts](prompts/) folder:
1. [The Grok Bot routine brief](prompts/grok-bot-routine.md)
2. [The Grok Build app brief](prompts/grok-build-app.md)

Follow-up prompts will be added as the build goes on, including any first attempts that did not work.

## Data

`data/changes.json` currently holds an empty list (`[]`). The planned item format is described in [data/README.md](data/README.md).

## Try it

- Live app: [lim792.github.io/grok-changelog-watch](https://lim792.github.io/grok-changelog-watch/)
- Running it locally:
  1. Clone this repository and open a terminal in the repository root.
  2. Start a local server, for example `python3 -m http.server 8000`.
  3. Open [http://localhost:8000](http://localhost:8000) in a browser.
  4. To preview sample data, open [http://localhost:8000/?demo=1](http://localhost:8000/?demo=1). Sample items live in `data/demo-changes.json` and are used only in demo mode.

## Limitations

- It will only cover public sources, so changes announced only in-app may be missing.
- Summaries will be written by Grok and can be imperfect; every item will link to its source so you can check it.
- The routine is planned to run on my Grok Bot, so forks would show the data as of the last commit unless they run their own.

## Roadmap

- Daily Grok Bot routine collecting changes with sources
- Timeline web app built with Grok Build, with product filters and search
- Public app link and demo video
- Weekly "top 5 changes" view
- RSS feed

## Credits

Built by [lim792](https://github.com/lim792) as a hobby project, using Grok Bot and Grok Build on Grok Premium. Sources are linked per item.

## Licence

MIT. See [LICENSE](LICENSE).
