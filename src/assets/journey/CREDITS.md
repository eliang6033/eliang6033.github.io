# Earth surface

`earth-day.webp` is a locally compressed, slightly desaturated derivative of
NASA's [Blue Marble land, shallow water and shaded topography mosaic](https://eoimages.gsfc.nasa.gov/images/imagerecords/57000/57752/land_shallow_topo_2048.jpg).

Credit: Reto Stöckli, NASA Goddard Space Flight Center (land surface and shallow
water); USGS EROS Data Center (topography). See the
[Blue Marble project](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/)
and [NASA's imagery guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/).

## China and United States regional maps

The three `terrain-*.webp` crops use the July 2004 composite from NASA Earth
Observatory's [Blue Marble: Next Generation, with shaded topography](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography/).
They are historical land imagery, not a live map. Only the requested regional
view loads its crop(s); the website does not contact a map service.

To reproduce, download the [July 5400 × 2700 JPEG](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography/july/world.topo.200407.3x5400x2700.jpg)
and run `python3 scripts/generate-regional-terrain.py /path/to/world.topo.200407.3x5400x2700.jpg`
with Pillow installed. The cropper and both boundary generators share the geographic
extents in `scripts/terrain-extents.json`; the Alaska inset wraps across 180°.

## Travel · Hainan to orbit

The Travel chapter opens on `haikou-sunrise.jpg`, a photograph from the family
archive taken in Haikou on July 21, 2018. Its original pixels and color profile
are preserved. The coastal shot in the earlier cut, `hainan-shore.webp`, is a copy of
[Bells Mayer's Hainan beach photograph](https://unsplash.com/photos/green-coconut-palm-tree-on-beach-shore-during-daytime-YHUcRiTNGPw)
([Unsplash License](https://unsplash.com/license)). The dot map uses Haikou
as the departure point. The flights are illustrative, not recorded itineraries.

Archived satellite imagery (not loaded by the dot-map sequence):

- `clouds.webp` — Reto Stöckli, NASA Goddard,
  [Blue Marble](https://science.nasa.gov/earth/earth-observatory/the-blue-marble-true-color-global-imagery-at-1km-resolution/),
  [cloud_combined_2048.jpg](https://eoimages.gsfc.nasa.gov/images/imagerecords/57000/57747/cloud_combined_2048.jpg)
  ([archived copy](https://raw.githubusercontent.com/Depal-Jakub/orbital-bloom/main/public/assets/earth-clouds-2048.jpg)).

The regional imagery below comes from [NASA EOSDIS GIBS](https://nasa-gibs.github.io/gibs-api-docs/access-basics/)
WMS, EPSG:4326, in west, south, east, north order:

| File | Product | Bounds | Pixels |
| --- | --- | --- | --- |
| haikou.webp | [NASA/USGS Global Landsat WELD](https://data.nasa.gov/dataset/nasa-global-web-enabled-landsat-data-annual-global-30-m-v031-37b9c) annual true color, 1998-12-01 | 110.03, 19.83, 110.63, 20.23 | 2160 × 1440 → 1920 × 1280 |
| qiongzhou.webp | NASA/USGS Global Landsat WELD annual true color, 1998-12-01 | 109.13, 19.13, 111.53, 20.93 | 2304 × 1728 → 1536 × 1152 |
| hainan-viirs.webp | NASA/NOAA Suomi NPP VIIRS corrected reflectance true color, 2026-01-11 | 106, 15.6, 113.6, 23.2 | 2304 × 2304 → 1920 × 1920 |
| south-china-sea.webp | NASA Blue Marble shaded relief and bathymetry | 68, -12, 152, 48 | 2688 × 1920 |
