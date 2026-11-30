# Derived data

Built from `../air.2x2.1200.mon.anom.comb.nc` (NASA GISTEMP v4, 1200 km smoothing, land and ocean combined, 2° grid, monthly from Jan 1880, via NOAA PSL) with:

```
python3 tools/build_pattern.py data/air.2x2.1200.mon.anom.comb.nc --out data/derived/gistemp
```

The tool reads NetCDF-4 with `netCDF4` if it's installed, otherwise with the bundled `tools/h5mini.py`. Re-run it when NOAA PSL updates the file.

| File | What it is |
|---|---|
| `gistemp.u8` | Regional warming pattern on the game's 1° grid (360×180, rows from 89.5°N, columns from 179.5°W): local warming per 1 °C of global warming, from each cell's 1950–2025 trend. `pattern = byte / 40 − 1`. Area-weighted mean is 1; land averages 1.45, ocean 0.81. |
| `gistemp.b64` | The same bytes as base64 (the prototype embeds this). |
| `gistemp.json` | Pattern metadata. |
| `gistemp-global.json` | Global annual mean anomaly 1880–2025, re-based so 1880–1900 averages 0, with data coverage per year. 2024 = 1.52 °C. |
| `gistemp-decades.u8` | Observed decade-mean maps, 1880s to 2020s (15 maps × 64,800 bytes, 1° grid). `255` = no data; otherwise `anomaly = byte / 20 − 4`, re-based to 1880–1900. |
| `gistemp-decades.json` | Decade labels and encoding. |

Notes
- GISTEMP starts in 1880, so 1880–1900 stands in for the IPCC's 1850–1900 baseline. A scenario starting in 1850 begins at zero warming by definition.
- Decade maps keep GISTEMP's own 1951–1980 anomalies per cell and shift them by one global offset, so early-decade maps are approximate where data are sparse (shown as no data).
- Credit in the game: cite the GISTEMP v4 web page (https://data.giss.nasa.gov/gistemp/, with date of access) and the latest GISTEMP paper.
