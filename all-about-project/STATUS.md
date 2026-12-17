# Interview Documentation — Status

Last verified against the codebase: **2026-09-24** (updated same day to add the
`dashboard/` frontend, which was built after the initial doc pass)
Built by: orchestrator (Sonnet) + parallel content-writing subagents (Haiku), per the
docs master-prompt workflow. Orchestrator did Phases 1–3 and 6–7 directly; subagents
wrote Phase 4 content (5 subagents/pairs for the initial 10 pages, 1 more subagent
for the later `frontend-dashboard.html` addition).

## Page inventory

| Page | Q&A items | Covers |
|---|---|---|
| index.html | 5 | Overview, general FAQs, page index |
| architecture.html | 10 | Entry point, module map, per-turn data flow |
| websocket-protocol.html | 10 | 13 message types, MatchState, turn detection, team auto-mapping |
| debate-engine.html | 11 | DebateEngine's 4 generation methods, retries, trimming, fallbacks, cost tracking |
| strategy-prompting.html | 10 | SYSTEM_BASE's 11 rules, 5 phase instruction templates, build_prompt() |
| reliability.html | 9 | 5-zone call_mode, reconnect backoff, turn-guard race fix, 85s cutoff |
| testing.html | 10 | tests/test_server.py (interactive) and tests/full_test.py (scripted) |
| walkthrough.html | 1 numbered sequence (16 steps) | End-to-end trace of one full turn |
| decisions.html | 11 | Engineering decisions, each cited to a real commit hash |
| bugs-lessons.html | 8 | Real bugs fixed + mock-debate tone lesson + 6 prompt improvements |
| limitations.html | 8 | Removed/missing components, stale-doc flags, dependency gap, cost model |
| frontend-dashboard.html | 10 | `dashboard/` frontend: parsing pipeline, design system, real mobile bug found in QA |

Total: 103 Q&A items + 1 numbered walkthrough across 12 pages.

## Corrections made during the Phase 6 consistency sweep

- **Broken active-nav state (4 pages):** `bugs-lessons.html`, `decisions.html`,
  `limitations.html`, and `walkthrough.html` were written with a duplicate `class`
  attribute (`class="nav-link" href="..." class="active"`), which is invalid HTML —
  browsers keep only the last `class`, so those pages' own sidebar entries lost the
  base `.nav-link` styling entirely and no page showed a highlighted current-page link.
  Fixed to `class="nav-link active"` on all four.
- **Invented CSS classes (2 pages):** `decisions.html` added `.commit-hash` and
  `.inferred`; `walkthrough.html` added `.step-list` — all outside the locked
  template contract. Replaced with existing template elements (`<code>` inside
  `.qa-answer`, `<em>`, plain `<ol>`) and removed the extra CSS rules. All 11 pages'
  `<style>` blocks are now identical.
- **Factual error — closing-phase threshold:** `decisions.html` stated the live
  closing-phase trigger is `< 200` seconds, quoting commit `37620cb`'s message
  literally. The actual current code (`src/state_machine.py`) uses `< 150`. Corrected
  to state both: what the cited commit's message says, and what the code currently
  does, since no single later commit names the exact change.
- **Factual error — `research_done` flag location:** `decisions.html` referred to
  `state.research_done`. The actual attribute is `self._research_done` on `WSClient`
  (`src/ws_client.py`), not a field on `MatchState`. Corrected.

## `frontend-dashboard.html` addition (same day, after `dashboard/` was built)

- Nav link propagated to all 11 existing pages via a scripted insert-after-match
  edit. One real mistake caught during the sweep: the same insert pattern also
  matched inline prose links to `limitations.html` inside `index.html`'s Q&A
  answers (identical link text), inserting two bogus `<a class="nav-link">` lines
  mid-paragraph, and a third bogus insertion landed inside the "Page Index"
  `<table>` (same link text again), breaking its row structure. All three found
  and fixed by grep-auditing occurrence counts per file rather than assuming the
  scripted edit worked everywhere it touched.
- One cosmetic fix in the new page: a markdown-style `` `.rail`, `.main` `` backtick
  pair (this site is raw HTML, not markdown — backticks render literally) was
  replaced with proper `<code>` tags.
- Verified: file exists and is well-formed HTML, 39/39 balanced `<div>` tags, exactly
  one `active` nav link (on its own entry), all 12 nav links present on all 12 pages,
  `<style>` block byte-identical to the rest of the site, `<script>` block logically
  identical (only whitespace formatting differs — harmless, same as a pre-existing
  variance in `index.html`), no placeholder text, only pre-existing `qa-difficulty`
  classes used, screenshotted in a headless browser to confirm it renders correctly
  and the code/table/callout content displays as intended.

## Known limitations / stale documentation (flagged on the pages themselves)

- `monitor/dashboard.html` and the `monitor/` folder do not exist in the current repo
  (removed by commit `b71386b`, 2026-03-29) — flagged wherever it's mentioned.
- `00_Project Guide/improvements.md` (dated 2026-03-28) contains three stale claims:
  references to `monitor/dashboard.html` as current, a reference to
  `src/debate_engine_demo.py` (never verified to exist in this repo), and calling the
  model "Claude Sonnet 4.6" when the actual code uses `"claude-sonnet-4-5"`. All three
  are flagged explicitly on `limitations.html` and `bugs-lessons.html`.
- The repo's own `CLAUDE.md` is malformed — it contains a meta-instruction ("create a
  file called CLAUDE.md with exactly this content...") as its literal body instead of
  clean project notes, and its status checklist doesn't match the real repo state.
  Flagged as unreliable on `limitations.html`; not used as a source anywhere else.
- `requests` is imported and used in `src/debate_engine.py` (`fetch_opponent_url`) but
  is not listed in `requirements.txt` (only `anthropic`, `websockets`, `python-dotenv`)
  — a real, current dependency gap, flagged on `limitations.html`.
- The competition (Agent SLAM 2026) concluded 2026-03-28–29. This documentation is
  retrospective, built 2026-09-24 for interview preparation — not a live match
  checklist.

## Verification method

Ground truth (line counts, commit list, config constants, dependency list, env vars)
was computed once by the orchestrator directly from the repo (`wc -l`, `git log`,
direct file reads of every `src/*.py`, `agent.py`, `tests/*.py`,
`00_Project Guide/*.md`) and handed identically to every subagent — no subagent
recomputed its own numbers. After all 5 subagents finished, the orchestrator ran a
sweep across all files for: broken internal links, unbalanced `<div>` tags, duplicate/
missing `active` nav state, placeholder text, CSS-class drift from the locked
template, and cross-page numeric consistency (model name, closing threshold, file
existence claims) — corrections above were found and fixed during that sweep.
