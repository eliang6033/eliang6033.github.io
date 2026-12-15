"""Scan the portfolio's country polygons onto staggered rows on a unit sphere."""
import bisect
import collections
import json
import math
from pathlib import Path
import struct

site = Path(__file__).resolve().parents[1]
features = json.loads((site / 'public/data/countries.geojson').read_text())['features']
codes = sorted({f['properties']['isoA3'] for f in features if f['properties'].get('isoA3')})
assert len(codes) < 256 and all(len(code) == 3 and code.isascii() for code in codes)
slots = {code: i + 1 for i, code in enumerate(codes)}  # 0 = untagged land
nrows = 190
step = 180 / nrows
rows = [round((90-(i+.5)*step)*100) for i in range(nrows)]
grid = []
for i,lat in enumerate(rows):
    N = max(1,round(360*math.cos(math.radians(lat/100))/step))
    stagger = .25 if i%2 == 0 else .75
    grid.append([round(100*(360*(j+stagger)/N-180)) for j in range(N)])

# Unwind rings that cross the date line. Antarctica wraps around the
# south pole; close its winding ring via the pole, not along a parallel.
def scan_edges(poly):
    edges = []
    for ring in poly:
        assert ring[0] == ring[-1]
        unwrapped = [ring[0]]
        for x,y in ring[1:]:
            x += 360 * round((unwrapped[-1][0]-x)/360)
            unwrapped.append((x,y))
        x0, y0 = unwrapped[0]
        if abs(x0-unwrapped[-1][0])>180:
            assert max(y for x,y in ring)<-50
            unwrapped.extend([(unwrapped[-1][0],-90),(x0,-90),(x0,y0)])
        for (x1,y1),(x2,y2) in zip(unwrapped,unwrapped[1:]):
            if y1 != y2:
                edges.append((x1,y1,x2,y2))
    return edges

points = {}
counter = collections.Counter()
tiny = {}
for feature in features:
    g = feature['geometry']
    ps = g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
    code = feature['properties'].get('isoA3')
    slot = slots.get(code, 0)
    for poly in ps:
        edges = scan_edges(poly)
        if not edges: continue
        bottom,top = min(min(e[1],e[3]) for e in edges), max(max(e[1],e[3]) for e in edges)
        if slot:
            # Save an interior point in case a whole country misses the grid.
            # Find the longest filled interval at the polygon's middle latitude.
            y = (bottom + top) / 2
            xs = sorted(x1 + (y-y1)*(x2-x1)/(y2-y1) for x1,y1,x2,y2 in edges if (y1>y) != (y2>y))
            for a,b in zip(xs[::2], xs[1::2]):
                coord = (round((((a + b) / 2 + 180) % 360 - 180) * 100), round(y * 100))
                if b-a > tiny.get(slot, (0, None))[0]:
                    tiny[slot] = (b-a, coord)
        for lat,line in zip(rows,grid):
            y = lat/100
            if y < bottom or y > top: continue
            # Even-odd fill handles polygon interiors and holes in one pass.
            xs = sorted(100*(x1+(y-y1)*(x2-x1)/(y2-y1)) for x1,y1,x2,y2 in edges
                        if (y1>y) != (y2>y))
            assert len(xs)%2 == 0
            for left,right in zip(xs[::2],xs[1::2]):
                for offset in (-36000,0,36000):
                    a = bisect.bisect_left(line,left+offset)
                    b = bisect.bisect_left(line,right+offset)
                    for lon in line[a:b]:
                        coord = (lon,lat)
                        points[coord] = slot or points.get(coord, 0)

counter.update(points.values())
for slot, (_, coord) in tiny.items():
    if not counter[slot]:
        points[coord] = slot
        print("Added one representative land sample:", codes[slot - 1], coord)
records = sorted(((x,y,v) for (x,y),v in points.items()), key=lambda p:(-p[1],p[0]))
print(f"{len(records)} land points; country table: {', '.join(codes)}")
assert set(points.values()) == {0, *slots.values()}
# The table maps each dot to geography, not a color or a travel-array index.
header = bytes([len(codes)]) + ''.join(codes).encode('ascii')
raw = header + b''.join(struct.pack('<hhB',*row) for row in records)
assert list(struct.iter_unpack('<hhB',raw[len(header):])) == records
(site / 'src/assets/journey/travel-dots.bin').write_bytes(raw)
