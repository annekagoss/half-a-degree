# Data

The game only needs the small files in `derived/`. The raw source files aren't in the repo because they're large (the GISTEMP files are 110–340 MB each) and can be downloaded again. Put them in this folder to rebuild `derived/`.

## Raw sources

### NASA GISTEMP v4, via NOAA PSL

Download from https://psl.noaa.gov/data/gridded/data.gistemp.html. The build uses:

- `air.2x2.1200.mon.anom.comb.nc`: 1200 km smoothing, land and ocean combined, 2° grid, monthly anomalies from January 1880.

Credit: cite the GISTEMP v4 web page (https://data.giss.nasa.gov/gistemp/, with the date of access) and the latest GISTEMP paper.

### IPCC AR6 global-warming-level maps, via CEDA

CMIP6 multi-model mean temperature change at +1, +1.5, +2, +3 and +4 °C of global warming. Keep the CEDA folder names:

- `IPCC_figure_4.31_chapter_4_2023/`: Figure 4.31, panels a to d (+1.5, +2, +3, +4 °C). The panel labels inside these files are wrong; the build tool works out each level from the map's global mean.
- `IPCC_summary_for_policymakers_figure_SPM.5/`: Figure SPM.5, panel a2 (+1 °C) and the other panels.

Licence: CC BY 4.0. Cite each CEDA record (see `00README_catalogue_and_licence.txt` in each folder) and the IPCC report component.

## Rebuild `derived/`

From the repo root:

```
python3 tools/build_pattern.py data/air.2x2.1200.mon.anom.comb.nc --out data/derived/gistemp
python3 tools/build_gwl.py data/IPCC_figure_4.31_chapter_4_2023 data/IPCC_summary_for_policymakers_figure_SPM.5 --out data/derived/ipcc-gwl
```

Both tools use `netCDF4` if it's installed, and otherwise the bundled `tools/h5mini.py`. They need `numpy`.

`derived/ipcc-gwl.u8` holds five 360×180 maps (one per warming level, on the game's 1° grid, rows from 89.5°N, columns from 179.5°W), with °C = byte / 16 − 1. `derived/ipcc-gwl.json` lists the levels, each map's global mean, model count, source file and citation. The GISTEMP files are described in `derived/README.md`.
