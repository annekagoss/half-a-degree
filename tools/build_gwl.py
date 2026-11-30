#!/usr/bin/env python3
"""
Build Half a Degree's future warming maps from the IPCC AR6 global-warming-level data.

Input: NetCDF maps of CMIP6 multi-model mean annual temperature change relative to
1850-1900 at fixed global warming levels, as published on CEDA for IPCC AR6 WGI:
  - Figure 4.31 (chapter 4): +1.5, +2, +3, +4 °C
  - Figure SPM.5: +1.0 °C (panel a2), and +1.5, +2, +4 °C
Each file's warming level is found from its own area-weighted global mean, not from
its labels (some files carry the wrong panel name). When two files give the same
level, the one averaging more model simulations wins.

Usage:
    python tools/build_gwl.py data/IPCC_figure_4.31_chapter_4_2023 data/IPCC_summary_for_policymakers_figure_SPM.5 --out data/derived/ipcc-gwl

Outputs:
    <out>.u8    one 360x180 map per level, in level order, on the game grid (rows from
                89.5°N down, columns from 179.5°W east). value = round((°C + 1) * 16),
                so °C = byte / 16 - 1 (range -1 to 14.9, step 0.0625).
    <out>.json  levels, global means, model counts, source files and the citation.

The game uses them for warming beyond today: local(T) = observed 2020s map
+ [map(T) - map(2020s global mean)], interpolating linearly between levels.

Licence: CC BY 4.0. Cite each CEDA record (see 00README_catalogue_and_licence.txt
in each folder) and the IPCC report component.
"""
import argparse, glob, json, os, sys
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import h5mini

def reader(path):
    with open(path, "rb") as fh:
        head = fh.read(8)
    if head[:3] == b"CDF":
        try:
            from scipy.io import netcdf_file
            ds = netcdf_file(path, "r", mmap=False)
            def get(k):
                v = ds.variables[k]
                return np.array(v.data), {a: (b.decode() if isinstance(b, bytes) else b) for a, b in v._attributes.items()}
            return get, {k: v.dimensions for k, v in ds.variables.items()}
        except ImportError:
            return h5mini.open_classic(path)
    h, links, shapes, get = h5mini.open_dataset(path)
    return get, {k: tuple(f"d{i}" for i in range(len(s))) for k, s in shapes.items() if s}

def to_game(t, lat, lon):
    t = np.asarray(t, float)
    if lat[0] < lat[-1]:
        t = t[::-1]; lat = lat[::-1]
    lon = np.mod(np.asarray(lon, float) + 180, 360) - 180
    o = np.argsort(lon); t = t[:, o]; lon = lon[o]
    if t.shape == (180, 360) and np.allclose(lat, 89.5 - np.arange(180)) and np.allclose(lon, -179.5 + np.arange(360)):
        return t
    from build_pattern import to_game_grid
    g, _ = to_game_grid(t[::-1], lat[::-1], lon)
    return g

def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("inputs", nargs="+", help="NetCDF files or folders of them")
    ap.add_argument("--var", default="tas")
    ap.add_argument("--out", default="ipcc-gwl")
    a = ap.parse_args()
    files = []
    for x in a.inputs:
        files += sorted(glob.glob(os.path.join(x, "*.nc"))) if os.path.isdir(x) else [x]
    w = np.cos(np.deg2rad(89.5 - np.arange(180)))[:, None] * np.ones((180, 360))
    found = {}
    for f in files:
        try:
            get, dims = reader(f)
            if a.var not in dims:
                continue
            t, attrs = get(a.var)
        except Exception as e:
            print(f"skip {os.path.basename(f)}: can't read it ({e})"); continue
        t = np.squeeze(np.asarray(t, float))
        t[np.abs(t) > 1e10] = np.nan
        if t.ndim != 2:
            print(f"skip {os.path.basename(f)}: {a.var} is not a single map"); continue
        lat = np.asarray(get(next(k for k in ("lat", "latitude") if k in dims))[0], float)
        lon = np.asarray(get(next(k for k in ("lon", "longitude") if k in dims))[0], float)
        g = to_game(t, lat, lon)
        ok = ~np.isnan(g)
        gm = float(np.sum(g[ok] * w[ok]) / np.sum(w[ok]))
        level = round(gm * 2) / 2
        n = int(np.squeeze(get("model_nr")[0])) if "model_nr" in dims else 0
        print(f"{os.path.basename(f)}: global mean {gm:.3f} °C -> +{level} °C level ({n} simulations)")
        if level not in found or n > found[level]["models"]:
            found[level] = {"map": g, "global_mean": round(gm, 3), "models": n, "file": os.path.relpath(f)}
    if not found:
        sys.exit("No temperature maps found")
    levels = sorted(found)
    q = np.concatenate([np.clip(np.round((np.nan_to_num(found[l]["map"], nan=0) + 1) * 16), 0, 255).astype(np.uint8).ravel() for l in levels])
    q.tofile(a.out + ".u8")
    meta = {
        "what": "CMIP6 multi-model mean annual near-surface temperature change vs 1850-1900 at global warming levels, game grid 360x180",
        "grid": "rows 89.5N..89.5S, cols 179.5W..179.5E, 1 degree; one map per level in 'levels' order",
        "encoding": "uint8; °C = byte / 16 - 1",
        "levels": levels,
        "maps": {str(l): {k: v for k, v in found[l].items() if k != "map"} for l in levels},
        "licence": "CC BY 4.0",
        "citation": "IPCC AR6 WGI data for Figure 4.31 (Fischer, E., 2023, CEDA, doi:10.5285/8fa708d0474d4a3caa5c9f645a89d282) and Figure SPM.5 (Fischer, E.; Hauser, M., CEDA, catalogue 2787230b963942009e452255a3880609)",
    }
    with open(a.out + ".json", "w") as f:
        json.dump(meta, f, indent=1, ensure_ascii=False)
    print(f"\nWrote {a.out}.u8 ({len(levels)} levels: {', '.join('+%g' % l for l in levels)} °C) and {a.out}.json")

if __name__ == "__main__":
    main()
