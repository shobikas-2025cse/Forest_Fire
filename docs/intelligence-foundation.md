# Fireline intelligence foundation

`src/types/intelligence.ts` defines a shared, read-only evidence contract and typed extension points for future prediction, simulation, resource optimisation, and decision support engines. It contains no fire algorithm or recommendation implementation.

`createFirelineIntelligenceReader()` in `src/services/intelligence.ts` adapts the existing Open-Meteo, Open Topo Data, NASA HLS-VI, and NASA FIRMS providers. It does not add providers or fetch data until its `read()` method is called. Results preserve each source's acquisition/observation time, retrieval time, quality, temporal class, freshness, resolution, and provenance. Missing measurements stay `null`; NASA FIRMS records remain explicitly unverified satellite observations.

Example usage:

```ts
const intelligence = createFirelineIntelligenceReader();
const context = await intelligence.read({
  location: { latitude: 11.41308, longitude: 76.70657, datum: 'WGS84' },
  radiusMeters: 5_000,
  firmsDays: 1,
});
```

The existing Environmental Intelligence page and map selection remain unchanged. A new dashboard or engine panel should be added only after kickoff identifies the required workflow and real inputs.

## Integration limits to resolve against the official problem statement

- Open-Meteo does not currently expose historical weather retrieval through its connected provider interface.
- HLS-VI returns recent valid satellite pixels; an actual acquisition timestamp is historical imagery, never a live condition.
- NASA FIRMS retrieval currently covers its configured bounding box and a 1–5 day range. A caller can optionally spatially filter those detections by a meter radius.
- Terrain is a cached SRTM neighborhood result. Its source does not provide a pixel acquisition date in the current provider response.
- Resource and engine contracts exist, but no operational resource inventory or engine implementation is supplied.
- Geographic grid cells are local metric cells relative to an explicit anchor; they are not official response zones or a substitute for a projected GIS grid.
