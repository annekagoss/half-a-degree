#!/usr/bin/env python3
"""
Build Half a Degree's observed warming pattern from a gridded temperature dataset.

The pattern answers one question for every 1°x1° cell on the game globe:
"for each 1 °C of global warming, how many °C has this place warmed?"
The game multiplies it by the sim's global temperature to colour the warming layer.

Method: pattern scaling. For each cell, regress the local annual anomaly on the
global annual mean anomaly over a period with good coverage (default 1950 to the
last full year). The slope is the local warming per degree of global warming.
Slopes are lightly smoothed, gaps are filled from neighbours, the grid is
interpolated to the game's 1° grid, and the result is scaled so its
area-weighted global mean is exactly 1.

Recommended input: NASA GISTEMP v4, 1200 km smoothing, land and ocean combined
(2° grid, 1880 to present; ocean is NOAA ERSSTv5). Any monthly lat/lon anomaly
grid works: NOAA PSL's air.2x2.1200.mon.anom.comb.nc, NASA's
gistemp1200_GHCNv4_ERSSTv5.nc, an ERDDAP .nc download, ERSSTv5 alone, etc.

Usage:
    pip install numpy netCDF4          # or just numpy + scipy for NetCDF-3 files
    python build_pattern.py air.2x2.1200.mon.anom.comb.nc
    python build_pattern.py data.nc --var tempanomaly --start 1950 --end 2025 --out warming-pattern-obs

Outputs (next to --out):
    <out>.u8    64,800 bytes: rows from 89.5°N down to 89.5°S, columns from
                179.5°W east to 179.5°E. value = round((pattern + 1) * 40),
                so pattern = byte / 40 - 1 (range -1 to 5.375, step 0.025).
    <out>.json  metadata: source file, variable, years, method, scale, offset,
                land/ocean summary, and the global-mean check.
    <out>.b64   the same bytes as base64, ready to paste into the prototype.
    <out>-global.json   global annual mean anomaly for every full year in the file,
                re-based so the first 21 years (1880-1900 for GISTEMP) average 0,
                with the share of the globe that had data each year.
    <out>-decades.u8    decade-mean anomaly maps on the game grid (1880s, 1890s, ...),
                64,800 bytes each, same baseline. value 255 = no data that decade;
                otherwise anomaly = byte / 20 - 4 (range -4 to 8.7 °C, step 0.05).
                Used to show the real map for any past decade and to set up
                scenarios that start in the past.

Credit the data provider in the game. GISTEMP: cite the GISTEMP v4 web page
(with date of access) and Lenssen et al. 2019 / the latest GISTEMP paper.
"""
import argparse, base64, datetime as dt, json, math, os, re, sys, warnings
import numpy as np
warnings.filterwarnings("ignore", category=RuntimeWarning)

# ---------------------------------------------------------------- reading
def open_nc(path):
    """Return (get_var(name) -> (array, attrs), {name: dims}).
    NetCDF-4 via netCDF4 if installed, else via the bundled h5mini reader; NetCDF-3 via scipy."""
    with open(path, "rb") as fh:
        is_hdf5 = fh.read(8) == b"\x89HDF\r\n\x1a\n"
    if is_hdf5:
        try:
            import netCDF4  # noqa: F401
        except ImportError:
            sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
            import h5mini
            h, links, shapes, get = h5mini.open_dataset(path)
            one_d = {k: s[0] for k, s in shapes.items() if s and len(s) == 1}
            def dims_for(k, s):
                if len(s) == 1:
                    return (k,)
                names = []
                for n in s:
                    pick = next((c for c in ("time", "lat", "latitude", "lon", "longitude") if one_d.get(c) == n and c not in names), None)
                    names.append(pick or f"dim{n}")
                return tuple(names)
            return get, {k: dims_for(k, s) for k, s in shapes.items() if s}
    try:
        import netCDF4  # noqa
        ds = netCDF4.Dataset(path)
        ds.set_auto_maskandscale(False)
        def get(name):
            v = ds.variables[name]
            return np.array(v[:]), {k: v.getncattr(k) for k in v.ncattrs()}
        return get, {k: v.dimensions for k, v in ds.variables.items()}
    except ImportError:
        pass
    except OSError:
        pass
    from scipy.io import netcdf_file
    ds = netcdf_file(path, "r", mmap=False)
    def get(name):
        v = ds.variables[name]
        attrs = {k: (a.decode() if isinstance(a, bytes) else a) for k, a in v._attributes.items()}
        return np.array(v.data), attrs
    return get, {k: v.dimensions for k, v in ds.variables.items()}

def unpack(a, attrs):
    a = a.astype("float64")
    for key in ("_FillValue", "missing_value"):
        if key in attrs:
            fv = np.atleast_1d(attrs[key]).astype("float64")
            for f in fv:
                a[np.isclose(a, f)] = np.nan
    a *= float(attrs.get("scale_factor", 1.0))
    a += float(attrs.get("add_offset", 0.0))
    a[np.abs(a) > 100] = np.nan  # anomalies beyond ±100 °C are fill values
    return a

def years_from_time(t, units):
    m = re.match(r"\s*(days|hours|minutes|seconds|months)\s+since\s+(\d{1,4})-(\d{1,2})-(\d{1,2})", units)
    if not m:
        sys.exit(f"Can't read time units: {units!r}")
    unit, y, mo, d = m.group(1), int(m.group(2)), int(m.group(3)), int(m.group(4))
    if unit == "months":
        return np.array([y + (mo - 1 + int(v)) // 12 for v in t])
    base = dt.datetime(max(y, 1), mo, d)
    per = {"days": 86400, "hours": 3600, "minutes": 60, "seconds": 1}[unit]
    return np.array([(base + dt.timedelta(seconds=float(v) * per)).year for v in t])

def find(names, options):
    for o in options:
        if o in names:
            return o
    return None

# ---------------------------------------------------------------- maths
def area_weights(lat):
    return np.cos(np.deg2rad(lat))

def fill_gaps(a, lat):
    """Fill NaNs from neighbours (lon wraps), repeating until none are left."""
    a = a.copy()
    for _ in range(400):
        nan = np.isnan(a)
        if not nan.any():
            break
        s = np.zeros_like(a); n = np.zeros_like(a)
        for dj in (-1, 0, 1):
            for di in (-1, 0, 1):
                if dj == di == 0:
                    continue
                sh = np.roll(a, di, axis=1)
                if dj:
                    sh = np.roll(sh, dj, axis=0)
                    if dj == 1: sh[0, :] = np.nan
                    else: sh[-1, :] = np.nan
                ok = ~np.isnan(sh)
                s[ok] += sh[ok]; n[ok] += 1
        upd = nan & (n > 0)
        a[upd] = s[upd] / n[upd]
    return a

def smooth(a, passes=1):
    for _ in range(passes):
        acc = np.zeros_like(a); cnt = np.zeros_like(a)
        for dj in (-1, 0, 1):
            for di in (-1, 0, 1):
                sh = np.roll(np.roll(a, di, axis=1), dj, axis=0)
                if dj == 1: sh[0, :] = np.nan
                if dj == -1: sh[-1, :] = np.nan
                ok = ~np.isnan(sh)
                acc[ok] += sh[ok]; cnt[ok] += 1
        a = np.where(np.isnan(a), np.nan, acc / np.maximum(cnt, 1))
    return a

def to_game_grid(p, lat, lon):
    """Bilinear interpolation from the source grid to the game's 360x180 grid."""
    order = np.argsort(lat); lat = lat[order]; p = p[order]
    lon = np.mod(lon + 180, 360) - 180
    o2 = np.argsort(lon); lon = lon[o2]; p = p[:, o2]
    lon_ext = np.concatenate([lon[-1:] - 360, lon, lon[:1] + 360])
    p_ext = np.concatenate([p[:, -1:], p, p[:, :1]], axis=1)
    glat = 90 - (np.arange(180) + 0.5)
    glon = -180 + np.arange(360) + 0.5
    gl = np.clip(glat, lat[0], lat[-1])
    j = np.clip(np.searchsorted(lat, gl) - 1, 0, len(lat) - 2)
    fy = (gl - lat[j]) / (lat[j + 1] - lat[j])
    i = np.clip(np.searchsorted(lon_ext, glon) - 1, 0, len(lon_ext) - 2)
    fx = (glon - lon_ext[i]) / (lon_ext[i + 1] - lon_ext[i])
    J, I = np.meshgrid(j, i, indexing="ij"); FY, FX = np.meshgrid(fy, fx, indexing="ij")
    out = (p_ext[J, I] * (1 - FY) * (1 - FX) + p_ext[J + 1, I] * FY * (1 - FX)
           + p_ext[J, I + 1] * (1 - FY) * FX + p_ext[J + 1, I + 1] * FY * FX)
    return out, glat

# ---------------------------------------------------------------- main
def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    ap.add_argument("file")
    ap.add_argument("--var", help="anomaly variable (default: first lat/lon/time variable found)")
    ap.add_argument("--start", type=int, default=1950, help="first year of the regression (default 1950)")
    ap.add_argument("--end", type=int, help="last year (default: last year with 12 months)")
    ap.add_argument("--min-years", type=int, default=30, help="years of data a cell needs (default 30)")
    ap.add_argument("--out", default="warming-pattern-obs")
    ap.add_argument("--no-history", action="store_true", help="skip the global series and decade maps")
    a = ap.parse_args()

    get, dims = open_nc(a.file)
    names = set(dims)
    vlat = find(names, ["lat", "latitude", "y"]); vlon = find(names, ["lon", "longitude", "x"]); vt = find(names, ["time", "t"])
    if not (vlat and vlon and vt):
        sys.exit(f"Need lat, lon and time variables; found {sorted(names)}")
    var = a.var or next((k for k, d in dims.items() if vt in d and vlat in d and vlon in d), None)
    if not var:
        sys.exit("No variable with time, lat and lon dimensions; pass --var")
    lat = get(vlat)[0].astype(float); lon = get(vlon)[0].astype(float)
    t, tattr = get(vt)
    units = tattr.get("units", "")
    if not units:
        units = "days since 1800-01-01"  # NOAA PSL convention; h5mini can't read densely stored attributes
        print(f"note: no time units found, assuming '{units}' (first step = {years_from_time(t[:1], units)[0]})")
    years = years_from_time(t, units)
    raw, vattr = get(var)
    d = list(dims[var])
    x = unpack(raw, vattr)
    x = np.moveaxis(x, [d.index(vt), d.index(vlat), d.index(vlon)], [0, 1, 2])
    x = x.reshape(x.shape[0], x.shape[1], x.shape[2], -1)[..., 0] if x.ndim > 3 else x

    # monthly -> annual (a year needs 9+ months in a cell)
    last_full = max(y for y in set(years) if (years == y).sum() >= 12)
    end = a.end or last_full
    yrs = np.arange(a.start, end + 1)
    ann = np.full((len(yrs), x.shape[1], x.shape[2]), np.nan)
    for k, y in enumerate(yrs):
        sel = x[years == y]
        if len(sel) == 0:
            continue
        cnt = np.sum(~np.isnan(sel), axis=0)
        with np.errstate(invalid="ignore"):
            m = np.nanmean(sel, axis=0)
        ann[k] = np.where(cnt >= 9, m, np.nan)

    # global annual mean from the same grid (area-weighted over available cells)
    w = area_weights(lat)[None, :, None] * np.ones_like(ann)
    ok = ~np.isnan(ann)
    g = np.array([np.sum(ann[k][ok[k]] * w[k][ok[k]]) / np.sum(w[k][ok[k]]) if ok[k].any() else np.nan for k in range(len(yrs))])

    # per-cell regression slope on the global series
    gm = ~np.isnan(g)
    slope = np.full(ann.shape[1:], np.nan)
    n = np.sum(ok & gm[:, None, None], axis=0)
    for jj in range(ann.shape[1]):
        for ii in range(ann.shape[2]):
            if n[jj, ii] < a.min_years:
                continue
            m = ok[:, jj, ii] & gm
            gx = g[m]; ly = ann[m, jj, ii]
            gx = gx - gx.mean()
            den = np.sum(gx * gx)
            if den > 0:
                slope[jj, ii] = np.sum(gx * (ly - ly.mean())) / den
    coverage = float(np.mean(~np.isnan(slope)))
    slope = smooth(fill_gaps(slope, lat), passes=1)
    patt, glat = to_game_grid(slope, lat, lon)
    gw = area_weights(glat)[:, None] * np.ones_like(patt)
    patt /= np.sum(patt * gw) / np.sum(gw)

    q = np.clip(np.round((patt + 1) * 40), 0, 255).astype(np.uint8)
    back = q / 40 - 1
    q.tofile(a.out + ".u8")
    with open(a.out + ".b64", "w") as f:
        f.write(base64.b64encode(q.tobytes()).decode())
    meta = {
        "what": "Local warming per 1 °C of global warming (pattern scaling), game grid 360x180",
        "grid": "rows 89.5N..89.5S, cols 179.5W..179.5E, 1 degree",
        "encoding": "uint8; pattern = byte / 40 - 1",
        "source_file": os.path.basename(a.file), "variable": var,
        "years": [int(yrs[0]), int(yrs[-1])], "min_years_per_cell": a.min_years,
        "source_cells_with_data": round(coverage, 3),
        "global_mean_after_quantising": round(float(np.sum(back * gw) / np.sum(gw)), 4),
        "range": [round(float(back.min()), 3), round(float(back.max()), 3)],
        "global_series_trend_per_decade": round(float(np.polyfit(yrs[gm], g[gm], 1)[0] * 10), 3),
        "built": dt.date.today().isoformat(),
    }
    with open(a.out + ".json", "w") as f:
        json.dump(meta, f, indent=2, ensure_ascii=False)
    print(json.dumps(meta, indent=2, ensure_ascii=False))
    print(f"\nWrote {a.out}.u8, {a.out}.b64 and {a.out}.json")
    if not a.no_history:
        history(x, years, lat, lon, last_full, a.out, os.path.basename(a.file), var)

def annual_all(x, years, y0, y1):
    yrs = np.arange(y0, y1 + 1)
    ann = np.full((len(yrs), x.shape[1], x.shape[2]), np.nan)
    for k, y in enumerate(yrs):
        sel = x[years == y]
        if len(sel):
            cnt = np.sum(~np.isnan(sel), axis=0)
            ann[k] = np.where(cnt >= 9, np.nanmean(sel, axis=0), np.nan)
    return yrs, ann

def history(x, years, lat, lon, last_full, out, src, var):
    first_full = min(y for y in set(years) if (years == y).sum() >= 12)
    yrs, ann = annual_all(x, years, first_full, last_full)
    w = area_weights(lat)[:, None] * np.ones(ann.shape[1:])
    g, cov = [], []
    for k in range(len(yrs)):
        ok = ~np.isnan(ann[k])
        g.append(float(np.sum(ann[k][ok] * w[ok]) / np.sum(w[ok])) if ok.any() else None)
        cov.append(round(float(np.sum(w[ok]) / np.sum(w)), 3))
    base = [v for v in g[:21] if v is not None]
    off = float(np.mean(base)) if base else 0.0
    series = [{"year": int(y), "anomaly": None if v is None else round(v - off, 3), "coverage": c} for y, v, c in zip(yrs, g, cov)]
    with open(out + "-global.json", "w") as f:
        json.dump({"source_file": src, "variable": var,
                   "baseline": f"re-based so {yrs[0]}-{yrs[min(20, len(yrs)-1)]} averages 0 (close to 1850-1900; see notes)",
                   "notes": "Area-weighted mean over cells with data. Early years cover less of the globe (see coverage).",
                   "series": series}, f, indent=1)
    maps, labels = [], []
    for d0 in range((yrs[0] // 10) * 10, yrs[-1] + 1, 10):
        sel = (yrs >= d0) & (yrs <= d0 + 9)
        if sel.sum() < 5:
            continue
        cnt = np.sum(~np.isnan(ann[sel]), axis=0)
        m = np.where(cnt >= 5, np.nanmean(ann[sel], axis=0), np.nan) - off
        hole = np.isnan(m)
        filled, glat = to_game_grid(np.where(hole, 0, m), lat, lon)
        holes, _ = to_game_grid(hole.astype(float), lat, lon)
        q = np.where(holes > 0.5, 255, np.clip(np.round((filled + 4) * 20), 0, 254)).astype(np.uint8)
        maps.append(q); labels.append(f"{d0}s")
    np.concatenate([m.ravel() for m in maps]).tofile(out + "-decades.u8")
    with open(out + "-decades.json", "w") as f:
        json.dump({"source_file": src, "decades": labels, "bytes_per_map": 64800,
                   "encoding": "uint8; 255 = no data; anomaly = byte / 20 - 4", "baseline_offset_removed": round(off, 3)}, f, indent=1)
    print(f"Wrote {out}-global.json ({len(series)} years, {series[0]['year']}-{series[-1]['year']}) and {out}-decades.u8 ({len(maps)} decades: {labels[0]}-{labels[-1]})")

if __name__ == "__main__":
    main()
