"""Regenerate src/terrain-data.js with Python 3, NumPy and GDAL. See docs/terrain.md."""
from hashlib import sha256
from pathlib import Path
import json
import sys
from urllib.request import urlopen

import numpy as np
from osgeo import gdal, ogr, osr

gdal.UseExceptions()
ogr.UseExceptions()
CENSUS = 'https://www2.census.gov/geo/tiger/TIGER2024/ROADS/tl_2024_09190_roads.zip'
USGS = ('https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/'
        'CT_Statewide_C16/TIFF/USGS_1M_18_{}_CT_Statewide_C16.tif')
TILES = {
    'x63y456': '2d788acbf1cedf31dc4d6fcc838e3407a0cd3bf55ea084bbdf7253475851168b',
}
IDS = (11030538666653,)
FIRST, LAST, STEP, STRIDE = -120, 6680, 4, 20
DECK_SIGMA, BANK_SIGMA, VERTICAL_SCALE = 45, 14, 1
OFFSETS = [-195, -135, -90, -58, -38, -26, -20, 11, 17, 29, 49, 81, 126, 185]
# Includes the first rail and river structures and the approaches to each span.
SPANS = [(56, 190), (242, 305), (3248, 3308), (3426, 3510), (5178, 5254), (5860, 6004)]


def fetch(cache, name, url, digest):
    path = cache / name
    if not path.exists():
        print(f'Downloading {name}…')
        tmp = path.with_suffix('.part')
        with urlopen(url, timeout=180) as src, tmp.open('wb') as dst:
            while chunk := src.read(1024 * 1024):
                dst.write(chunk)
        tmp.replace(path)
    check = sha256()
    with path.open('rb') as src:
        while chunk := src.read(1024 * 1024):
            check.update(chunk)
    if check.hexdigest() != digest:
        raise ValueError(f'Unexpected source file {path}. Check download and source version.')
    return path


def alignment(cache, stations):
    roads = fetch(cache, 'all.zip', CENSUS, '626280f6125d3b4e88e262968dfa42875bacc1ab0ae654334eceafa970d32bfb')
    data = ogr.Open('/vsizip/' + roads.resolve().as_posix())
    layer = data.GetLayer(0)
    utm = osr.SpatialReference()
    utm.ImportFromEPSG(26918)  # NAD83, UTM zone 18N, metres
    transform = osr.CoordinateTransformation(layer.GetSpatialRef(), utm)
    layer.SetAttributeFilter("LINEARID IN (" + ','.join(f"'{i}'" for i in IDS) + ")")
    segments = {}
    for feature in layer:
        line = feature.GetGeometryRef()
        line.Transform(transform)
        segments[int(feature['LINEARID'])] = np.array(line.GetPoints())[:, :2]
    xy = segments[IDS[0]]
    along = np.r_[0, np.cumsum(np.linalg.norm(np.diff(xy, axis=0), axis=1))]

    def at(distance):
        return np.column_stack([np.interp(distance, along, axis) for axis in xy.T])

    # Tie CTDOT milepoints to TIGER road intersections in UTM, in order
    # from Main Ave through the five arches to Clinton Ave.
    ties = np.array([
        [17.58, 632116, 4555785], [18.08, 632805, 4556117],
        [18.48, 633313, 4556516], [18.97, 633923, 4556999],
        [19.57, 634689, 4557598], [20.24, 635618, 4558148],
        [20.65, 636259, 4558218], [21.30, 637313, 4558183],
    ])
    metres = at(np.arange(along[-1]))
    anchors = [np.argmin(np.linalg.norm(metres - pt, axis=1)) for pt in ties[:, 1:]]
    game = (ties[:, 0] - 17.41) * 1609.344
    distance = stations + np.interp(stations, game, anchors - game)
    if distance.min() < 0 or distance.max() > along[-1]:
        raise ValueError('Road alignment does not cover the course')
    tangent = at(distance + 15) - at(distance - 15)
    right = tangent[:, ::-1] * [1, -1] / np.linalg.norm(tangent, axis=1)[:, None]
    return at(distance), right


def sample(cache, xy):
    # Read only the rectangle covering the corridor. Select the inner 10 km
    # of each 1 m tile to avoid double-counting its six-pixel overlap.
    result = np.full(xy.shape[:-1], np.nan)
    for tile, digest in TILES.items():
        path = fetch(cache, tile + '.tif', USGS.format(tile), digest)
        ds = gdal.Open(str(path))
        ox, dx, _, oy, _, dy = ds.GetGeoTransform()
        x = np.floor((xy[..., 0] - ox) / dx).astype(int)
        y = np.floor((xy[..., 1] - oy) / dy).astype(int)
        hit = (x >= 6) & (x < 10006) & (y >= 6) & (y < 10006)
        if not hit.any():
            raise ValueError(f'No samples in {tile}')
        x, y = x[hit], y[hit]
        band = ds.GetRasterBand(1)
        window = band.ReadAsArray(int(x.min()), int(y.min()), int(np.ptp(x)) + 1, int(np.ptp(y)) + 1)
        values = window[y - y.min(), x - x.min()]
        if np.any(values == band.GetNoDataValue()):
            raise ValueError(f'Missing elevation in {tile}')
        result[hit] = values
    if not np.isfinite(result).all():
        raise ValueError('Incomplete DEM coverage')
    return result


def smooth(values, sigma):
    radius = int(np.ceil(3 * sigma / STEP))
    weight = np.exp(-0.5 * (np.arange(-radius, radius + 1) * STEP / sigma) ** 2)
    return np.convolve(np.pad(values, radius, mode='edge'), weight / weight.sum(), mode='valid')


def bake(cache):
    cache.mkdir(parents=True, exist_ok=True)
    stations = np.arange(FIRST, LAST + STEP, STEP)
    center, right = alignment(cache, stations)
    # Median across a 5 m swath rejects isolated spikes and shoulder noise.
    across = np.array([0, *OFFSETS])[:, None] + np.arange(-2, 3)
    points = center[:, None, None, :] + right[:, None, None, :] * across[None, :, :, None]
    heights = np.median(sample(cache, points), axis=2)
    # A bare-earth raster sees the street or water underneath a bridge.
    # Only interpolate the deck. Keep the lower banks in the side samples.
    keep = np.ones(len(stations), dtype=bool)
    for lo, hi in SPANS:
        keep &= (stations < lo) | (stations > hi)
    surface = np.interp(stations, stations[keep], heights[keep, 0])
    deck = smooth(surface, DECK_SIGMA) * VERTICAL_SCALE
    sides = [smooth(side - surface, BANK_SIGMA) for side in heights[:, 1:].T]
    rows = np.column_stack([deck * 100, *[h * 10 for h in sides]])[::STRIDE // STEP]
    lines = [
        '// Generated by scripts/build-terrain.py using USGS 3DEP and Census TIGER/Line.',
        '// Each row holds deck height in cm, then ground relative to the deck in dm.',
        f'export const first = {FIRST}, spacing = {STRIDE};',
        f'export const offsets = {json.dumps(OFFSETS)};',
        'export const sections = [',
        *['  ' + json.dumps(row) + ',' for row in np.rint(rows).astype(int).tolist()],
        '];', '',
    ]
    output = Path(__file__).resolve().parents[1] / 'src' / 'terrain-data.js'
    output.write_text('\n'.join(lines), encoding='utf-8')
    print(f'{output.name}: {len(rows)} stations, road {deck.min():.1f}–{deck.max():.1f} m')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit('Usage: python3 scripts/build-terrain.py CACHE_DIRECTORY')
    bake(Path(sys.argv[1]))
