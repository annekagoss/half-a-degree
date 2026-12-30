# Grey-box

The hex grey-box of Half a Degree: M0's sim with the hex rules, on the final game's screens in plain shapes. The built page is `prototype/greybox.html`, with its pictures in `prototype/greybox-assets/`. It is also published as an artifact for playtests.

## Build

```
python3 greybox/make_greybox_ui.py
```

This runs `make_greybox.py` to add the hexes (`hexdata.json`) and the board to M0's page (`prototype/index.html`, left as it is). It then patches the sim with the modules below and wraps it in the new screens (`ui.html`, `ui.css`, `ui.js`, `board_geo.json`).

Sim modules, added in this order:

- `coop_sim.js`: co-op mode and the AI regions
- `support_sim.js`: workers, jobs and public support
- `world_sim.js`: local power grids and whole-world mode
- `plan_sim.js`: tipping points, labs and the research tree, playing to 2100
- `momentum_sim.js`: chapters, milestones, summits, windows of opportunity and standing orders

`make_assets.py` rebuilds `prototype/greybox-assets/` from the painted board and tiles. Those art files are kept outside this repo.

## Checks

- `node greybox/headless-plan.js prototype/greybox.html 12`: no action and a strong plan to 2100 (warming, emissions, tips).
- `node tests/headless-sim.js prototype/greybox.html`, `greybox/headless-hex.js`, `headless-coop.js` and `headless-support.js`: the older checks to 2050.
- `node greybox/headless-store.js prototype/greybox.html`: CO₂ stores that fall short, the worldwide storage limit, and what a capture-only plan reaches.
- `shoot_*.py`: Playwright walkthroughs that take screenshots of the screens (they expect the page at a fixed path).
