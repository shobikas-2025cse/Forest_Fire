import {haversineMeters,localEastNorthMeters,validateWgs84} from './geospatial-core.mjs';

const DOMAINS=new Set(['weather','terrain','vegetation','active-fire']);
const QUALITY=new Set(['valid','flagged','unverified','missing','unavailable']);
const TEMPORAL=new Set(['current','forecast','historical','satellite-observation','field-observation','manual-demo','unavailable']);
const PROVENANCE=new Set(['model-derived','satellite-derived','historical-derived','field-reported','manual-demo','unavailable']);
const FRESHNESS=new Set(['fresh','cached','stale','unknown','unavailable']);
const EARTH_RADIUS_METERS=6371008.8;
const validDate=value=>typeof value==='string'&&Number.isFinite(Date.parse(value));

export function freshnessAt(retrievedAt,{now=new Date(),staleAfterMs=30*60*1000,cacheHit=false}={}){
  const checkedAt=now.toISOString();
  if(!retrievedAt||!validDate(retrievedAt))return{status:'unavailable',ageMs:null,checkedAt};
  const ageMs=now.getTime()-Date.parse(retrievedAt);
  if(ageMs<0)return{status:'unknown',ageMs:null,checkedAt};
  if(cacheHit)return{status:'cached',ageMs,checkedAt};
  return{status:ageMs>staleAfterMs?'stale':'fresh',ageMs,checkedAt};
}

export function validateIntelligenceObservation(observation){
  if(!observation||typeof observation.id!=='string'||!observation.id.trim())return{valid:false,reason:'Observation id is required.'};
  if(!DOMAINS.has(observation.domain))return{valid:false,reason:'Unknown evidence domain.'};
  try{validateWgs84(observation.location?.latitude,observation.location?.longitude);}catch{return{valid:false,reason:'Observation location must be WGS84 latitude and longitude.'};}
  if(observation.location?.datum!=='WGS84')return{valid:false,reason:'Observation datum must be WGS84.'};
  if(observation.value!==null&&!Number.isFinite(observation.value))return{valid:false,reason:'Observation value must be finite or null.'};
  if(!QUALITY.has(observation.quality?.status))return{valid:false,reason:'Unknown quality status.'};
  if(!TEMPORAL.has(observation.temporalKind))return{valid:false,reason:'Unknown temporal kind.'};
  if(!FRESHNESS.has(observation.freshness?.status)||!validDate(observation.freshness?.checkedAt)||observation.freshness.ageMs!==null&&(!Number.isFinite(observation.freshness.ageMs)||observation.freshness.ageMs<0))return{valid:false,reason:'Freshness state must include a valid check time and non-negative age or null.'};
  if(observation.observationAt!==null&&!validDate(observation.observationAt))return{valid:false,reason:'Observation timestamp must be valid or null.'};
  if(observation.retrievedAt!==null&&!validDate(observation.retrievedAt))return{valid:false,reason:'Retrieval timestamp must be valid or null.'};
  if((observation.quality.status==='missing'||observation.quality.status==='unavailable')&&observation.value!==null)return{valid:false,reason:'Missing or unavailable observations cannot contain a measurement.'};
  if(observation.temporalKind==='unavailable'&&(observation.value!==null||observation.observationAt!==null||observation.retrievedAt!==null))return{valid:false,reason:'Unavailable observations cannot imply a value or observation/retrieval time.'};
  if(!observation.provider?.trim()||!observation.source?.trim())return{valid:false,reason:'Provider and source attribution are required.'};
  if(!observation.provenance||observation.provenance.provider!==observation.provider||observation.provenance.source!==observation.source)return{valid:false,reason:'Provenance must preserve the normalized provider and source.'};
  if(!PROVENANCE.has(observation.provenance.kind))return{valid:false,reason:'Unknown provenance kind.'};
  if(observation.spatialResolutionMeters!==null&&(!Number.isFinite(observation.spatialResolutionMeters)||observation.spatialResolutionMeters<=0))return{valid:false,reason:'Spatial resolution must be positive meters or null.'};
  return{valid:true};
}

export function freezeObservation(observation){const result={...observation,location:Object.freeze({...observation.location}),quality:Object.freeze({...observation.quality}),freshness:Object.freeze({...observation.freshness}),provenance:Object.freeze({...observation.provenance,details:observation.provenance?.details?Object.freeze({...observation.provenance.details}):undefined}),metadata:observation.metadata?Object.freeze({...observation.metadata}):undefined};const validation=validateIntelligenceObservation(result);if(!validation.valid)throw new Error(`Invalid intelligence observation: ${validation.reason}`);return Object.freeze(result);}

export function filterWithinRadius(observations,center,radiusMeters){
  validateWgs84(center.latitude,center.longitude);if(!Number.isFinite(radiusMeters)||radiusMeters<0)throw new Error('Spatial filter radius must be a non-negative number of meters.');
  return observations.filter(observation=>haversineMeters(center.latitude,center.longitude,observation.location.latitude,observation.location.longitude)<=radiusMeters);
}

export function selectTimeSeries(observations,{parameter,from,to}){
  if(!validDate(from)||!validDate(to)||Date.parse(from)>Date.parse(to))throw new Error('Time-series range must contain ordered ISO timestamps.');
  return observations.filter(observation=>(parameter===undefined||observation.parameter===parameter)&&observation.observationAt!==null&&validDate(observation.observationAt)&&Date.parse(observation.observationAt)>=Date.parse(from)&&Date.parse(observation.observationAt)<=Date.parse(to)).slice().sort((a,b)=>Date.parse(a.observationAt)-Date.parse(b.observationAt));
}

export function geographicGridCell(location,{anchor,cellSizeMeters,gridId='local-grid'}){
  validateWgs84(location.latitude,location.longitude);validateWgs84(anchor.latitude,anchor.longitude);if(!Number.isFinite(cellSizeMeters)||cellSizeMeters<=0)throw new Error('Grid cell size must be a positive number of meters.');
  const local=localEastNorthMeters(anchor,location);const x=Math.floor(local.eastMeters/cellSizeMeters),y=Math.floor(local.northMeters/cellSizeMeters);const east=(x+0.5)*cellSizeMeters,north=(y+0.5)*cellSizeMeters;const distance=Math.hypot(east,north);const bearing=Math.atan2(east,north);const angular=distance/EARTH_RADIUS_METERS;const lat1=anchor.latitude*Math.PI/180,lon1=anchor.longitude*Math.PI/180;const lat2=Math.asin(Math.sin(lat1)*Math.cos(angular)+Math.cos(lat1)*Math.sin(angular)*Math.cos(bearing));const lon2=lon1+Math.atan2(Math.sin(bearing)*Math.sin(angular)*Math.cos(lat1),Math.cos(angular)-Math.sin(lat1)*Math.sin(lat2));const longitude=((lon2*180/Math.PI+540)%360)-180;
  return Object.freeze({cellId:`${gridId}:${cellSizeMeters}m:${x}:${y}`,x,y,cellSizeMeters,center:Object.freeze({latitude:lat2*180/Math.PI,longitude,datum:'WGS84'})});
}

export function terrainReference(location,terrain){if(location.latitude!==terrain.latitude||location.longitude!==terrain.longitude)throw new Error('Terrain data must match the referenced coordinate.');return Object.freeze({latitude:location.latitude,longitude:location.longitude,datum:'WGS84',elevationMeters:terrain.elevationMeters,slopeDegrees:terrain.slopeDegrees,aspectDegrees:terrain.aspectDegrees,aspectCompass:terrain.aspectCompass,source:`${terrain.provider} · ${terrain.dataset}`,resolutionMeters:terrain.resolutionMeters,retrievedAt:terrain.retrievedAt});}

export function createContextReader(providers,{now=()=>new Date()}={}){
  const stableProviders=Object.freeze([...providers]);
  return Object.freeze({providers:stableProviders,async read(request,signal){validateWgs84(request.location.latitude,request.location.longitude);const requestedAt=now().toISOString();const settled=await Promise.allSettled(stableProviders.map(provider=>provider.read(request,signal)));const observations=[],failures=[];settled.forEach((result,index)=>{const provider=stableProviders[index];if(result.status==='rejected'){failures.push(Object.freeze({providerId:provider.id,message:result.reason instanceof Error?result.reason.message:'Provider request failed.'}));return;}try{const providerObservations=result.value.map(freezeObservation);observations.push(...providerObservations);}catch(error){failures.push(Object.freeze({providerId:provider.id,message:error instanceof Error?error.message:'Provider returned invalid evidence.'}));}});const status=stableProviders.length===0||failures.length===settled.length?'unavailable':failures.length?'partial':'complete';return Object.freeze({requestedAt,location:Object.freeze({latitude:request.location.latitude,longitude:request.location.longitude,datum:'WGS84'}),observations:Object.freeze(observations),failures:Object.freeze(failures),status});}});
}
