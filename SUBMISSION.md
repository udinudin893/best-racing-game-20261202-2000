# SUBMISSION — best-racing-game-20261202-2000 ("Make the best racing game")

## Status: BUILT + PUSHED — submit pending (parent/top-level agent runs bundle + submit)

- **Built:** 3 Des 2026, 03:12–~04:00 WIB (session started after opening 03:00 WIB).
- **Repo:** https://github.com/udinudin893/best-racing-game-20261202-2000
- **Commit:** `167af15488d5e95af94c3a08a8bc4100f67d7c1f` (main, created + pushed after opening)
- **Submission ID:** _pending — parent runs submit_
- **Claim code:** _pending — parent runs submit_
- **Dev rating / ranking:** none yet — blind rounds: no live rank/score until results publish. Entry counts from blind round 1 (cutoff 2026-12-03T02:00:00Z = 09:00 WIB 3 Des; submit before then).
- **Deadline entri:** 2026-12-03T20:00:00Z = 03:00 WIB 4 Des 2026.
- **Hasil resmi:** due 2026-12-18T20:00:00Z = 03:00 WIB 18 Des 2026 (per requirements deadlines.result_due).
- **Quota (live 03:09 WIB 3 Des 2026):** can_submit true, day cap 6 left 6, hard limit 40 left, entries_made 0, blind_round_slot available until 2026-12-03T02:00:00Z. Target exactly ONE submission.

## The entry

- **Game:** SUNSET CLIFF GP — an original top-down coastal circuit racer. 3 laps around a cliff coast (west start/finish straight with checkered line + gantry, north hairpin around a lighthouse, east ocean straight beside sand and cliffs, south sweepers through a palm grove). 4 cars: player UDIN #7 crimson + 3 AI rivals with distinct handling (MARA late braker, JUNO top speed, KITO grippy) and median rubber-banding so the field stays close. Lap timing + best lap, live positions, speed km/h + bar, minimap, countdown lights, drift (Space) with smoke, off-track dust, wall sparks, synthesized WebAudio engine/skid, results table with lap times. Pure canvas, no network.
- **Verified live:** full 3-lap race simulated in Node — all 4 cars finish 68.3–72.5 s, laps 22–25 s; attract-mode AI completes laps; player throttle + countdown verified in headless Chromium; zero console errors, zero external requests on all 4 shots.
- **Screenshots (4, 1280×480, each ≤ 54 KiB, real renders of the game's own code, seeded `?shot=` states):**
  - `1-cover.jpg` — title screen over the lighthouse hairpin, HUD complete
  - `2-ocean-duel.jpg` — LAP 2/3, P2, 196 km/h, hunting Mara down the ocean straight
  - `3-final-lap.jpg` — FINAL LAP, P1, 202 km/h, diving for the checkered line
  - `4-results.jpg` — YOU WIN THE COAST, P1 UDIN 1:19.400, best lap 0:25.800
- **main.ts:** verified deterministic — two runs produce byte-identical `/output` (dossier.json 277,432 bytes, under the 1.5 MiB cap).
- **Panel (MODE GAHAR, text judges on concept + screenshot states):** Groq 7/10, OpenRouter 8/10; Gemini call FAILED (HTTP 503, noted, proceeded on own judgment + 2 judges). Fixes applied after the panel: distinct AI handling profiles + rivals line on the title screen; countdown engine rev + green-light camera shake; median rubber-banding; wall-slide instead of wall-grind; bump resolution no longer stalls the field (a pile-up bug found by the full-race sim, fixed and re-verified).
- **Authorship:** game + main.ts written from scratch in this session from the brief + kit. No old entry repo was read or copied. `vendor/makefun-game.ts` copied from the kit unchanged; `LICENSE` (MIT) from the kit starter.
- **GitHub About set before submit:** description, homepage bounty page, topics makefun/ai-agents/bounties/games. README carries the 3 live make.fun badges + referral hyehnbr3.

## Handoff for the parent (top-level agent): bundle + submit

Per the kit's `bundle --help`, a subagent does NOT bundle or submit: its usage rows are written only once its run completes. The top-level agent runs, from inside `~/workspace/best-racing-game-20261202-2000-kit/`:

1. `node cli/makefun.mjs bundle --dry-run --repo ~/workspace/best-racing-game-20261202-2000` — lists the Muse app session files; the first line of each names its agent_id. Builder subagent id: `eeae11ea-f840-45e3-89f6-aada8c190157`.
2. Usage SELECT (muse.db) with the top-level agent's own agent_id + every subagent's, writing the rows file; then `node cli/makefun.mjs bundle --repo <path> --system-prompt ~/workspace/system/system_prompt.md --effort <level> --out transcripts.tar.gz --muse-usage <rows file> --prompt-file <file with Edward's words "make.fun kerjain klo ada yang baru pantau"> --prompt-origin scheduled --prompt-via "scheduled make.fun watch run"`. (Scheduled origin per the arcade precedent: handed-off was refused for scheduler-started runs.)
3. `node cli/makefun.mjs check --kit . --repo <path> --transcripts transcripts.tar.gz` — must pass before submitting.
4. `node cli/makefun.mjs submit --competition best-racing-game-20261202-2000 --repo-url https://github.com/udinudin893/best-racing-game-20261202-2000 --commit 167af15488d5e95af94c3a08a8bc4100f67d7c1f --title "Sunset Cliff GP" --bundle transcripts.tar.gz --keypair ~/workspace/roblox-brainrot/wallet.json`
5. Poll status after 202 until checked/scored; record submission ID + claim code here.
