export const HLS_SCALE_FACTOR = 0.0001;
export const HLS_OFFSET = 0;
export const HLS_FILL_VALUE = -19999;
export const HLS_VALID_RAW_MIN = -10000;
export const HLS_VALID_RAW_MAX = 10000;
export const HLS_CLOUD_MASK = (1 << 1) | (1 << 2) | (1 << 3);
const CATALOG_COLLECTIONS = new Set(['HLSL30_VI_2.0', 'HLSS30_VI_2.0']);

export function validateVegetationCoordinates(latitude, longitude) {
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
      !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new Error('Vegetation coordinates must be valid WGS84 latitude and longitude.');
  }
}

export function parseHlsFeature(feature) {
  if (!feature || feature.type !== 'Feature' || typeof feature.id !== 'string' ||
      !/^HLS-VI\.(L30|S30)\.T[0-9]{2}[A-Z]{3}\.[0-9]{7}T[0-9]{6}\.v2\.0$/.test(feature.id)) {
    throw new Error('CMR-STAC returned malformed HLS-VI product metadata.');
  }
  const collectionIdentifier = feature.collection;
  if (!CATALOG_COLLECTIONS.has(collectionIdentifier)) throw new Error('Unexpected HLS-VI collection identifier.');
  const acquisitionTimestamp = feature.properties?.datetime;
  if (typeof acquisitionTimestamp !== 'string' || !Number.isFinite(Date.parse(acquisitionTimestamp))) {
    throw new Error('HLS-VI product is missing a valid acquisition datetime.');
  }
  const assets = feature.assets;
  if (!assets || typeof assets.NDVI?.href !== 'string' || typeof assets.NDMI?.href !== 'string' || typeof assets.Fmask?.href !== 'string') {
    throw new Error('HLS-VI product is missing NDVI, NDMI or Fmask data assets.');
  }
  const sensor = feature.id.includes('.L30.') ? 'Landsat OLI' : 'Sentinel-2 MSI';
  return { id: feature.id, collectionIdentifier, acquisitionTimestamp,
    acquisitionDate: acquisitionTimestamp.slice(0, 10), sensor, assets };
}

export function parseHlsIndex(rawValue, {scaleFactor=HLS_SCALE_FACTOR, offset=HLS_OFFSET}={}) {
  if (!Number.isFinite(rawValue) || rawValue === HLS_FILL_VALUE || rawValue < HLS_VALID_RAW_MIN || rawValue > HLS_VALID_RAW_MAX) return null;
  return Number((rawValue * scaleFactor + offset).toFixed(4));
}

export function parseHlsFmask(rawValue) {
  if (!Number.isInteger(rawValue) || rawValue < 0 || rawValue > 255 || rawValue === 255) return {valid:false,status:'invalid',details:'Fmask quality value is missing or invalid.'};
  if (rawValue & (1 << 1)) return {valid:false,status:'cloud',details:'HLS Fmask marks this pixel as cloud.'};
  if (rawValue & (1 << 2)) return {valid:false,status:'adjacent-to-cloud-or-shadow',details:'HLS Fmask marks this pixel adjacent to cloud or shadow.'};
  if (rawValue & (1 << 3)) return {valid:false,status:'cloud-shadow',details:'HLS Fmask marks this pixel as cloud shadow.'};
  return {valid:true,status:'clear',details:'HLS Fmask cloud, adjacent-cloud and cloud-shadow flags are clear.'};
}

export function validateAssetHref(href) {
  let url;
  try { url = new URL(href); } catch { throw new Error('NASA STAC item contains an invalid asset link.'); }
  if (url.protocol !== 'https:' || url.hostname !== 'data.lpdaac.earthdatacloud.nasa.gov') throw new Error('NASA STAC item contains an untrusted asset host.');
  return url.toString();
}

export function makeVegetationObservation({feature,index,value,latitude,longitude,retrievedAt,quality}) {
  const product=parseHlsFeature(feature);
  if (!['NDVI','NDMI','EVI','NBR'].includes(index)) throw new Error('Unsupported HLS-VI index.');
  if (!Number.isFinite(value) || value < -1 || value > 1) throw new Error('Scaled HLS-VI value is outside its documented range.');
  return {id:`${product.id}:${index}`,latitude,longitude,index,value,acquisitionDate:product.acquisitionDate,
    acquisitionTimestamp:product.acquisitionTimestamp,productIdentifier:product.id,collectionIdentifier:product.collectionIdentifier,
    sensor:product.sensor,dataset:'NASA HLS-VI',datasetVersion:'2.0',resolutionMeters:30,retrievedAt,
    qualityStatus:quality.status,qualityDetails:quality.details,sourceAttribution:'NASA HLS-VI v2.0 (LP DAAC; CMR-STAC)',
    provenance:'satellite-derived',scaleFactor:HLS_SCALE_FACTOR,offset:HLS_OFFSET};
}
