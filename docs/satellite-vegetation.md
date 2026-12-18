# Satellite vegetation data (NASA HLS-VI)

Fireline discovers HLS-VI v2.0 items through NASA CMR-STAC and reads one NDVI, NDMI and Fmask pixel from the relevant Cloud Optimized GeoTIFFs on the Node server. The browser only calls `/api/vegetation`; NASA credentials and raster links remain server-side.

The queried collections are `HLSL30_VI_2.0` (Landsat OLI) and `HLSS30_VI_2.0` (Sentinel-2 MSI). The raster samples use the product's documented 0.0001 scale factor, zero offset and 30 m grid. The original HLS Fmask pixel is checked first. Pixels marked cloud (bit 1), adjacent to cloud/shadow (bit 2), cloud shadow (bit 3), invalid QA or index fill are rejected. Only valid NDVI and NDMI are currently displayed; EVI and NBR are not requested yet.

## Configuration

1. Create a NASA Earthdata Login account and create an Earthdata bearer token at <https://urs.earthdata.nasa.gov/profile>.
2. Put it in the server-only `.env` file as `NASA_EARTHDATA_TOKEN=...`. Never use a `VITE_` variable for this credential. `.env` is ignored by Git.
3. Optionally set `NASA_HLS_SEARCH_DAYS` (1–365; default 60). HLS products commonly arrive with about 2–3 days of latency.
4. Start both processes from the project root in separate PowerShell windows:

   ```powershell
   npm run server
   npm run dev
   ```

The vegetation service caches pixel observations for 15 minutes by rounded location and HLS product identifier. A cache hit retains the original retrieval timestamp and is identified in the UI; a catalog refresh never relabels cached measurements as newly acquired.

## Interpretation limits

NDVI is a spectral greenness indicator. NDMI is a spectral moisture-related index, not direct measured vegetation or fuel moisture. Neither index is real-time, a dryness percentage, nor a fire-risk score. HLS uses 30 m gridded data and nominal granule acquisition timestamps; the timestamp may not be the exact instant the selected pixel was sensed. Only a returned, valid pixel is shown.

NASA data references: [HLS data access](https://hls.gsfc.nasa.gov/data-access-and-tools/), [HLS-VI v2.0 User Guide](https://lpdaac.usgs.gov/documents/2088/HLS_VI_User_Guide_V2.pdf), and [HLS v2.0 User Guide](https://lpdaac.usgs.gov/documents/1698/HLS_User_Guide_V2.pdf).
