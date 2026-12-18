import { fromUrl } from 'geotiff';
import proj4 from 'proj4';
import {
  makeVegetationObservation, parseHlsFeature, parseHlsFmask, parseHlsIndex,
  validateAssetHref, validateVegetationCoordinates,
} from './src/services/vegetation-core.mjs';

const CMR_SEARCH='https://cmr.earthdata.nasa.gov/stac/LPCLOUD/search';
const COLLECTIONS=['HLSL30_VI_2.0','HLSS30_VI_2.0'];
const CACHE_TTL_MS=15*60*1000;
const cache=new Map();
const locationCache=new Map();

export function buildHlsSearchUrl(latitude,longitude,{days=60,now=new Date()}={}) {
  validateVegetationCoordinates(latitude,longitude);
  if(!Number.isInteger(days)||days<1||days>365)throw new Error('NASA_HLS_SEARCH_DAYS must be an integer between 1 and 365.');
  const url=new URL(CMR_SEARCH);
  // A narrow geographic envelope gives CMR a point-scale footprint query.
  const epsilon=0.00002;
  url.searchParams.set('collections',COLLECTIONS.join(','));
  url.searchParams.set('bbox',[longitude-epsilon,latitude-epsilon,longitude+epsilon,latitude+epsilon].map(value=>Number(value.toFixed(5))).join(','));
  url.searchParams.set('datetime',`${new Date(now.getTime()-days*86400000).toISOString()}/..`);
  url.searchParams.set('limit','20');
  url.searchParams.set('sortby','-datetime');
  return url;
}

export async function readHlsPixel(assetHref,{latitude,longitude,token,fromUrlImpl=fromUrl,proj4Impl=proj4}) {
  const href=validateAssetHref(assetHref);
  if(!token)throw Object.assign(new Error('NASA_EARTHDATA_TOKEN is required to access protected HLS-VI raster assets.'),{status:503,code:'MISSING_EARTHDATA_TOKEN'});
  try {
    const tiff=await fromUrlImpl(href,{headers:{Authorization:`Bearer ${token}`}});
    const image=await tiff.getImage();
    const geoKeys=image.getGeoKeys?.()||{};
    const epsg=geoKeys.ProjectedCSTypeGeoKey;
    if(typeof epsg!=='number'||!Number.isFinite(epsg))throw new Error('HLS-VI GeoTIFF is missing its projected coordinate reference system.');
    const zone=Math.floor((longitude+180)/6)+1;
    const sourceCrs=`+proj=utm +zone=${zone} ${latitude<0?'+south':''} +datum=WGS84 +units=m +no_defs`;
    const [x,y]=proj4Impl('EPSG:4326',sourceCrs,[longitude,latitude]);
    const box=image.getBoundingBox();
    const width=image.getWidth(),height=image.getHeight();
    const col=Math.floor((x-box[0])/(box[2]-box[0])*width);
    const row=Math.floor((box[3]-y)/(box[3]-box[1])*height);
    if(col<0||row<0||col>=width||row>=height)return null;
    const raster=await image.readRasters({window:[col,row,col+1,row+1],interleave:true});
    return Number(raster[0]);
  } catch(error) {
    const status=error?.status||error?.statusCode||error?.response?.status;
    if(status===401||status===403)throw Object.assign(new Error('NASA Earthdata rejected the configured token. Verify it is valid and authorized for LP DAAC HLS data.'),{status:502,code:'EARTHDATA_AUTH_FAILED'});
    if(status===429)throw Object.assign(new Error('NASA Earthdata rate limit was reached. Please wait before refreshing.'),{status:429,code:'EARTHDATA_RATE_LIMIT'});
    if(error?.code==='MISSING_EARTHDATA_TOKEN')throw error;
    throw Object.assign(new Error(status?`NASA HLS raster request failed (HTTP ${status}).`:'NASA HLS raster request failed because of a network or raster-read error.'),{status:502,code:'HLS_RASTER_ERROR'});
  }
}

function cacheKey(latitude,longitude,productId){return `${latitude},${longitude}:${productId}`;}
function isCacheHit(latitude,longitude,productId){const hit=cache.get(cacheKey(latitude,longitude,productId));if(!hit)return null;if(Date.now()-hit.cachedAt>CACHE_TTL_MS){cache.delete(cacheKey(latitude,longitude,productId));return null;}return hit.observations.map(row=>({...row,latitude,longitude,cacheHit:true}));}
function saveCache(latitude,longitude,productId,observations){cache.set(cacheKey(latitude,longitude,productId),{observations,cachedAt:Date.now()});if(cache.size>500)cache.delete(cache.keys().next().value);}
export function clearHlsVegetationCache(){cache.clear();locationCache.clear();}

function safeErrorCode(error){return error?.cause?.code||error?.code||error?.cause?.name||error?.name||'unknown';}
function sanitizeBody(text){return String(text).replace(/(authorization|bearer|token|password|credential)(\s*[:=]\s*|\s+)[^\s,"'}]+/gi,'$1$2[REDACTED]').slice(0,1000);}
function logDiagnostic(logger,level,details){logger?.[level]?.('[HLS CMR-STAC diagnostic]',JSON.stringify(details));}

export function createVegetationHandler({fetchImpl=fetch,env=process.env,readPixel=readHlsPixel,now=()=>new Date(),logger=console}={}) {
  return async (req,res)=>{
    const query=new URL(req.url,'http://localhost').searchParams;
    const latitude=Number(query.get('latitude')),longitude=Number(query.get('longitude'));
    try {
      if(query.get('latitude')===null||query.get('longitude')===null)throw Object.assign(new Error('Vegetation request requires latitude and longitude.'),{status:400});
      validateVegetationCoordinates(latitude,longitude);
      const locationKey=`${latitude},${longitude}`;const locationHit=locationCache.get(locationKey);
      if(locationHit&&Date.now()-locationHit.cachedAt<CACHE_TTL_MS){const cached={...locationHit.response,observations:locationHit.response.observations.map(row=>({...row,latitude,longitude,cacheHit:true}))};res.writeHead(200);res.end(JSON.stringify(cached));return;}
      if(locationHit)locationCache.delete(locationKey);
      const catalogUrl=buildHlsSearchUrl(latitude,longitude,{days:Number(env.NASA_HLS_SEARCH_DAYS||60),now:now()});
      let catalogResponse;
      const requestStarted=Date.now();
      try{catalogResponse=await fetchImpl(catalogUrl,{headers:{Accept:'application/geo+json'},signal:AbortSignal.timeout(30000)});}catch(error){const code=safeErrorCode(error);const timeout=error?.name==='TimeoutError'||code==='UND_ERR_CONNECT_TIMEOUT'||code==='ETIMEDOUT';logDiagnostic(logger,'error',{stage:'cmr-stac',url:catalogUrl.href,httpStatus:null,contentType:null,responseBodyLength:0,responseBody:null,elapsedMs:Date.now()-requestStarted,timeout,networkErrorCode:code,errorName:error?.name||'Error'});throw Object.assign(new Error(`NASA CMR-STAC network request failed (${code}${timeout?'; timeout':''}). Check server network access and retry.`),{status:502,code:'CMR_NETWORK_ERROR'});}
      let responseText;
      try{responseText=typeof catalogResponse.text==='function'?await catalogResponse.text():JSON.stringify(await catalogResponse.json());}catch(error){logDiagnostic(logger,'error',{stage:'cmr-stac',url:catalogUrl.href,httpStatus:catalogResponse.status,contentType:catalogResponse.headers?.get?.('content-type')||null,responseBodyLength:null,responseBody:null,elapsedMs:Date.now()-requestStarted,timeout:false,networkErrorCode:safeErrorCode(error),errorName:error?.name||'Error'});throw Object.assign(new Error('NASA CMR-STAC response body could not be read.'),{status:502});}
      const contentType=catalogResponse.headers?.get?.('content-type')||null;
      if(!catalogResponse.ok){const safeBody=sanitizeBody(responseText);logDiagnostic(logger,'error',{stage:'cmr-stac',url:catalogUrl.href,httpStatus:catalogResponse.status,contentType,responseBodyLength:responseText.length,responseBody:safeBody,elapsedMs:Date.now()-requestStarted,timeout:false,networkErrorCode:null});throw Object.assign(new Error(`NASA CMR-STAC returned HTTP ${catalogResponse.status}${catalogResponse.status===429?' (rate limit)':''}.`),{status:catalogResponse.status===429?429:502});}
      let catalog;
      try{catalog=JSON.parse(responseText);}catch{logDiagnostic(logger,'error',{stage:'cmr-stac',url:catalogUrl.href,httpStatus:catalogResponse.status,contentType,responseBodyLength:responseText.length,responseBody:sanitizeBody(responseText),elapsedMs:Date.now()-requestStarted,timeout:false,networkErrorCode:null,parseError:true});throw Object.assign(new Error('NASA CMR-STAC returned invalid JSON product metadata.'),{status:502});}
      if(!catalog||catalog.type!=='FeatureCollection'||!Array.isArray(catalog.features)){logDiagnostic(logger,'error',{stage:'cmr-stac',url:catalogUrl.href,httpStatus:catalogResponse.status,contentType,responseBodyLength:responseText.length,responseBody:sanitizeBody(responseText),elapsedMs:Date.now()-requestStarted,timeout:false,networkErrorCode:null,parseError:true});throw Object.assign(new Error('NASA CMR-STAC returned malformed product metadata.'),{status:502});}
      logDiagnostic(logger,'info',{stage:'cmr-stac',url:catalogUrl.href,httpStatus:catalogResponse.status,contentType,responseBodyLength:responseText.length,responseBody:null,elapsedMs:Date.now()-requestStarted,matched:catalog.context?.matched??null,featureCount:catalog.features.length,earthdataAuthorizationSent:false});
      const items=[...catalog.features].sort((a,b)=>Date.parse(b?.properties?.datetime||'')-Date.parse(a?.properties?.datetime||''));
      if(!items.length){const empty={observations:[],retrievedAt:now().toISOString(),provider:'NASA HLS-VI via CMR-STAC',message:'No HLS-VI products were found for this location in the configured search period.'};locationCache.set(locationKey,{response:empty,cachedAt:Date.now()});res.writeHead(200);res.end(JSON.stringify(empty));return;}
      if(!env.NASA_EARTHDATA_TOKEN){const error=`NASA CMR-STAC found ${items.length} HLS-VI product(s), but NASA_EARTHDATA_TOKEN is required to read protected raster pixels.`;res.writeHead(503);res.end(JSON.stringify({error,productCount:items.length,provider:'NASA HLS-VI via CMR-STAC'}));return;}
      const output=[];const seenSensors=new Set();let rejectedQuality=0;
      const samplePixel=async(href)=>{try{return await readPixel(href,{latitude,longitude,token:env.NASA_EARTHDATA_TOKEN});}catch(error){const status=error?.status||error?.statusCode||error?.response?.status;if(error?.code==='MISSING_EARTHDATA_TOKEN')throw error;if(status===401||status===403)throw Object.assign(new Error('NASA Earthdata rejected the configured token. Verify it is valid and authorized for LP DAAC HLS data.'),{status:502});if(status===429)throw Object.assign(new Error('NASA Earthdata rate limit was reached. Please wait before refreshing.'),{status:429});throw Object.assign(new Error(error?.message||'NASA HLS raster request failed.'),{status:502});}};
      for(const feature of items.slice(0,20)){
        let product;try{product=parseHlsFeature(feature);}catch(error){throw Object.assign(error,{status:502});}
        if(seenSensors.has(product.sensor))continue;
        const cached=isCacheHit(latitude,longitude,product.id);
        if(cached){output.push(...cached);if(cached.length)seenSensors.add(product.sensor);continue;}
        const fmaskHref=validateAssetHref(product.assets.Fmask.href);
        const rawMask=await samplePixel(fmaskHref);
        const quality=parseHlsFmask(rawMask);
        if(!quality.valid){rejectedQuality++;saveCache(latitude,longitude,product.id,[]);continue;}
        const observations=[];
        for(const index of ['NDVI','NDMI']){
          const href=validateAssetHref(product.assets[index].href);
          const raw=await samplePixel(href);
          const value=parseHlsIndex(raw);
          if(value===null)continue;
          observations.push(makeVegetationObservation({feature,index,value,latitude,longitude,retrievedAt:now().toISOString(),quality}));
        }
        saveCache(latitude,longitude,product.id,observations);
        if(observations.length){output.push(...observations);seenSensors.add(product.sensor);}
      }
      const responseBody={observations:output,retrievedAt:now().toISOString(),provider:'NASA HLS-VI via CMR-STAC',message:output.length?undefined:rejectedQuality?'Recent products at this location were cloudy, adjacent to cloud/shadow, shadowed or had no valid index pixels. No values are shown.':'No valid pixels were available in the recent products.'};locationCache.set(locationKey,{response:responseBody,cachedAt:Date.now()});if(locationCache.size>500)locationCache.delete(locationCache.keys().next().value);res.writeHead(200);res.end(JSON.stringify(responseBody));
    }catch(error){const status=error.status||(/coordinates|requires latitude and longitude/i.test(error.message||'')?400:502);res.writeHead(status);res.end(JSON.stringify({error:error.message||'NASA HLS-VI request failed.'}));}
  };
}
