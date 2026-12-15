# Half a Degree

Work in progress. A climate strategy game for people who like serious simulations. Each year you set a few rules, fund technologies and build projects around the world, then watch the Earth respond. You're scored on the doughnut of social and planetary boundaries, not just on temperature. The warming, the carbon budgets and the regional patterns come from real data (NASA GISTEMP v4 and IPCC AR6).

Status: **M0 playable prototype**. It's one self-contained HTML page and needs no build step.

## Play the prototype

Open `prototype/index.html` in a browser. It runs offline.

The yearly turn has three steps:

1. **Budget and rules.** Turn on a carbon tax, coal phase-out, efficiency standards, methane rules, clean-air standards, fertiliser rules or a chemical safety law. Each rule uses up some public support every year it's in force. Your budget comes from government contributions that rise and fall with public support, part of the carbon tax revenue (which shrinks as emissions fall), and climate finance agreed at five-yearly summits.
2. **Research and build.** Fund technologies through the IEA readiness stages and place projects in regions. Every project has physical trade-offs.
3. **Earth responds.** The climate and the doughnut update, events may ask you to choose, and the next turn opens with a review of what changed compared with doing nothing. The doughnut's rings are linked: freshwater, biosphere, acidification, nitrogen and phosphorus, and novel entities feed the food and health shortfalls, energy access lifts incomes, a food or health crisis makes them fall fast, and incomes set how much governments pay into your budget.

## What's in this repo

| Path | What it is |
|---|---|
| `prototype/index.html` | The playable prototype: simulation, pixel globe, doughnut dashboard and generative synth music, all in one file. |
| `tools/build_pattern.py` | Builds the observed warming series, decade maps and regional pattern from NASA GISTEMP v4. |
| `tools/build_gwl.py` | Builds the future warming maps from the IPCC AR6 global-warming-level data. |
| `tools/h5mini.py` | A small pure-Python reader for NetCDF-4/HDF5 and NetCDF-3, so the tools run without netCDF4 installed. |
| `data/derived/` | The compact data files the game uses. See `data/derived/README.md`. |
| `data/README.md` | Where the raw source data comes from and how to rebuild `data/derived/`. |
| `tests/headless-sim.js` | Plays the simulation headlessly and syntax-checks the page. |

## Test

```
node tests/headless-sim.js prototype/index.html
```

Expected: with no action, warming ends near 2.06 °C in 2050; with a strong build-out, about 1.75–1.76 °C.

## Data and credits

- **Observed warming:** NASA GISTEMP v4 (GISS Surface Temperature Analysis), via NOAA PSL. https://data.giss.nasa.gov/gistemp/
- **Future warming patterns:** IPCC AR6 WGI data for Figure 4.31 (Fischer, E., 2023, CEDA, doi:10.5285/8fa708d0474d4a3caa5c9f645a89d282) and Figure SPM.5 (Fischer, E. and Hauser, M., CEDA). Licensed CC BY 4.0.
- **Carbon budgets:** Indicators of Global Climate Change 2025 (Forster et al.).
- **Doughnut of social and planetary boundaries:** Kate Raworth and Christian Guthier, CC BY-SA 4.0. The game's pixel version is an adaptation under the same licence.
- **Inspiration:** SimEarth (Maxis, 1990). This game is not affiliated with Maxis or EA, and nothing from SimEarth is used.

## Licence

- **Code:** MIT. See [LICENSE](LICENSE).
- **Doughnut graphic:** the pixel doughnut in the prototype is adapted from Kate Raworth and Christian Guthier's Doughnut of social and planetary boundaries, so it is licensed CC BY-SA 4.0, not MIT.
- **Data:** the source data and the files derived from it keep their own licences, listed under Data and credits above.
