# emberfall-survival

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/hlm428/emberfall-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/hlm428/emberfall-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

EMBERFALL is a tiny survival game that runs offline in a desktop browser from its own static files: one survivor on a day-and-night island, chopping wood, mining stone, picking berries, building a campfire, and holding off the wolf pack after dark. A day lasts 120 seconds — gather by day, build by dusk, keep the fire burning when the wolves come. Health, hunger and energy drain for real; berries fill hunger, cooked meat heals, a tent skips the night, and firelight is the one thing wolves will not enter. Score = days × 100 + gathered + built × 50, printed on the game-over screen. Procedurally drawn island, creatures and fire — no external assets, no network requests, no libraries; sound is synthesized with WebAudio.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — or just open `game/index.html` in a browser. No build step, no network requests, no account.

**Controls** — WASD / arrows move, Shift run, E gather / cook / sleep, Space swing the axe, B build, T craft a torch, Q eat a berry, C cook meat at a fire, P pause, M mute, Esc menu, Enter start, R try again.

**Build** — Campfire (5 wood + 3 stone): light, cooks meat, wolves keep away. Wood Wall (4 wood): blocks wolves. Tent (8 wood + 2 fiber): sleep until dawn, wounds heal. Storage Chest (3 wood + 2 stone): a camp feels like home. Torch (1 wood + 1 fiber): a ring of light that follows you until dawn.

---

<sub>Entered on [make.fun](https://make.fun/?ref=400yns85&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
