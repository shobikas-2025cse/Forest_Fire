import test from 'node:test';
import assert from 'node:assert/strict';
import {buildHlsSearchUrl,clearHlsVegetationCache,createVegetationHandler,readHlsPixel} from './vegetation-server.mjs';
import {createHandler} from './server.mjs';
import {HLS_FILL_VALUE,HLS_SCALE_FACTOR,HLS_OFFSET,makeVegetationObservation,parseHlsFeature,parseHlsFmask,parseHlsIndex,validateAssetHref,validateVegetationCoordinates} from './src/services/vegetation-core.mjs';

const stamp='2026-12-15T05:25:51.462Z';
function feature(sensor='S30', {idDate='2026349T051221',datetime=stamp,collection=sensor==='S30'?'HLSS30_VI_2.0':'HLSL30_VI_2.0'}={}) {
  const tag=`${sensor==='S30'?'S30':'L30'}.T43PFN.${idDate}.v2.0`;
  const product=`HLS-VI.${tag}`;
  const base=`https://data.lpdaac.earthdatacloud.nasa.gov/lp-prod-protected/HLS-VI.${sensor==='S30'?'S30':'L30'}.020/${product}/${product}`;
  return {type:'Feature',id:product,collection,properties:{datetime,updated:'2026-12-17T00:00:00Z'},assets:{NDVI:{href:`${base}.NDVI.tif`},NDMI:{href:`${base}.NDMI.tif`},Fmask:{href:`https://data.lpdaac.earthdatacloud.nasa.gov/lp-prod-protected/HLS.${sensor==='S30'?'S30':'L30'}.020/${product.replace('HLS-VI.','HLS.')}/${product.replace('HLS-VI.','HLS.')}.Fmask.tif`}}};
}
function mockResponse() {const headers={};return{headers,setHeader(name,value){headers[name]=value;},writeHead(status){this.status=status;},end(body){this.body=body;}};}
function createReq(url){return{method:'GET',url};}

test('validates HLS-VI metadata, acquisition timestamp, product, version and sensor',()=>{
  const parsed=parseHlsFeature(feature('L30'));
  assert.equal(parsed.sensor,'Landsat OLI');assert.equal(parsed.collectionIdentifier,'HLSL30_VI_2.0');assert.equal(parsed.acquisitionDate,'2026-12-15');assert.equal(parsed.acquisitionTimestamp,stamp);
  assert.throws(()=>parseHlsFeature({...feature(),properties:{datetime:'not a date'}}),/acquisition datetime/);
  assert.throws(()=>parseHlsFeature({...feature(),collection:'other'}),/collection/);
  assert.throws(()=>parseHlsFeature({...feature(),assets:{}}),/missing NDVI/);
});

test('HLS-VI scaled integer values use scale 0.0001 and zero offset, rejecting fill and out-of-range values',()=>{
  assert.equal(HLS_SCALE_FACTOR,0.0001);assert.equal(HLS_OFFSET,0);assert.equal(parseHlsIndex(4321),0.4321);assert.equal(parseHlsIndex(-4321),-0.4321);assert.equal(parseHlsIndex(HLS_FILL_VALUE),null);assert.equal(parseHlsIndex(10001),null);assert.equal(parseHlsIndex(NaN),null);
});

test('HLS Fmask rejects cloud, adjacency, cloud shadow and invalid QA while accepting clear pixels',()=>{
  assert.equal(parseHlsFmask(0).valid,true);assert.equal(parseHlsFmask(1<<1).status,'cloud');assert.equal(parseHlsFmask(1<<2).status,'adjacent-to-cloud-or-shadow');assert.equal(parseHlsFmask(1<<3).status,'cloud-shadow');assert.equal(parseHlsFmask(255).valid,false);assert.equal(parseHlsFmask(NaN).valid,false);
});

test('validates WGS84 coordinates and restricts COG asset access to NASA LP DAAC HTTPS',()=>{
  assert.doesNotThrow(()=>validateVegetationCoordinates(11.38,76.68));assert.throws(()=>validateVegetationCoordinates(91,0),/valid WGS84/);assert.throws(()=>validateVegetationCoordinates(0,181),/valid WGS84/);
  assert.throws(()=>buildHlsSearchUrl(91,0),/valid WGS84/);assert.throws(()=>validateAssetHref('https://example.com/secret.tif'),/untrusted/);
});

test('CMR query uses official HLS-VI collection ids, point bbox in lon/lat order and a date window',()=>{
  const url=buildHlsSearchUrl(11.38,76.68,{days:60,now:new Date('2026-12-18T00:00:00Z')});
  assert.equal(url.searchParams.get('collections'),'HLSL30_VI_2.0,HLSS30_VI_2.0');assert.deepEqual(url.searchParams.get('bbox').split(',').map(Number).map(x=>Number(x.toFixed(5))),[76.67998,11.37998,76.68002,11.38002]);assert.match(url.searchParams.get('datetime'),/^2026-10-19T00:00:00.000Z\/\.\.$/);assert.equal(url.searchParams.get('sortby'),'-datetime');
  assert.throws(()=>buildHlsSearchUrl(11.38,76.68,{days:0}),/between 1 and 365/);
});

test('observation attribution includes NASA, 30 m, scale and acquisition rather than catalog update time',()=>{
  const obs=makeVegetationObservation({feature:feature(),index:'NDVI',value:0.41,latitude:11.38,longitude:76.68,retrievedAt:'2026-12-18T02:00:00Z',quality:parseHlsFmask(0)});
  assert.equal(obs.acquisitionTimestamp,stamp);assert.equal(obs.retrievedAt,'2026-12-18T02:00:00Z');assert.equal(obs.sourceAttribution,'NASA HLS-VI v2.0 (LP DAAC; CMR-STAC)');assert.equal(obs.datasetVersion,'2.0');assert.equal(obs.resolutionMeters,30);assert.equal(obs.provenance,'satellite-derived');assert.equal(obs.qualityStatus,'clear');assert.equal(obs.scaleFactor,0.0001);
});

test('CMR discovery works without Earthdata credentials; token is required only for raster access',async()=>{
  clearHlsVegetationCache();let called=false,rasterCalled=false,headersSeen;const logs=[];const featureItem=feature();const handler=createVegetationHandler({env:{},logger:{info:(_label,line)=>logs.push(JSON.parse(line)),error:(_label,line)=>logs.push(JSON.parse(line))},fetchImpl:async(_url,options)=>{called=true;headersSeen=options.headers;return{ok:true,status:200,headers:{get:()=> 'application/geo+json'},text:async()=>JSON.stringify({type:'FeatureCollection',context:{matched:1},features:[featureItem]})};},readPixel:async()=>{rasterCalled=true;}});const res=mockResponse();await handler(createReq('/api/vegetation?latitude=11.38&longitude=76.68'),res);
  assert.equal(called,true);assert.equal(headersSeen.Authorization,undefined);assert.equal(rasterCalled,false);assert.equal(res.status,503);assert.match(JSON.parse(res.body).error,/found 1 HLS-VI product.*NASA_EARTHDATA_TOKEN/);assert.equal(JSON.parse(res.body).productCount,1);assert.equal(logs[0].earthdataAuthorizationSent,false);assert.equal(JSON.stringify(logs).includes('test-token'),false);
});

test('Node API route forwards the CMR request and diagnostics through server.mjs',async()=>{
  clearHlsVegetationCache();const diagnostics=[];let requestedUrl;const handler=createHandler({env:{},logger:{info:(_label,line)=>diagnostics.push(JSON.parse(line)),error:(_label,line)=>diagnostics.push(JSON.parse(line))},fetchImpl:async url=>{requestedUrl=String(url);return{ok:true,status:200,headers:{get:()=> 'application/geo+json'},text:async()=>JSON.stringify({type:'FeatureCollection',context:{matched:0},features:[]})};}});const res=mockResponse();await handler({method:'GET',url:'/api/vegetation?latitude=11.41308&longitude=76.70657'},res);
  assert.equal(res.status,200);assert.match(requestedUrl,/cmr\.earthdata\.nasa\.gov\/stac\/LPCLOUD\/search/);assert.equal(diagnostics[0].httpStatus,200);assert.equal(diagnostics[0].earthdataAuthorizationSent,false);assert.equal(res.headers['Cache-Control'],'no-store');
});

test('empty CMR results return a genuine empty response without invented observations',async()=>{
  clearHlsVegetationCache();const handler=createVegetationHandler({env:{},logger:{info(){},error(){}},now:()=>new Date('2026-12-18T00:00:00Z'),fetchImpl:async()=>({ok:true,status:200,headers:{get:()=> 'application/geo+json'},text:async()=>JSON.stringify({type:'FeatureCollection',features:[]})})});const res=mockResponse();await handler(createReq('/api/vegetation?latitude=11.38&longitude=76.68'),res);
  assert.equal(res.status,200);assert.deepEqual(JSON.parse(res.body).observations,[]);assert.match(JSON.parse(res.body).message,/No HLS-VI products/);
});

test('CMR HTTP, malformed JSON schema, network failures and timeouts are surfaced with diagnostics',async t=>{
  for(const [name,fetchImpl,expected] of [
    ['http',async()=>({ok:false,status:429,headers:{get:()=> 'application/json'},text:async()=>'{"errors":["throttled"]}'}),/HTTP 429/],
    ['shape',async()=>({ok:true,status:200,headers:{get:()=> 'application/geo+json'},text:async()=>'{"type":"FeatureCollection","features":"bad"}'}),/malformed product metadata/],
    ['network',async()=>{throw Object.assign(Error('fetch failed'),{cause:Object.assign(Error('blocked'),{code:'EACCES'})});},/network request failed \(EACCES/],
    ['timeout',async()=>{throw Object.assign(Error('timed out'),{name:'TimeoutError',code:'ETIMEDOUT'});},/ETIMEDOUT; timeout/],
  ])await t.test(name,async()=>{clearHlsVegetationCache();const records=[];const handler=createVegetationHandler({env:{},logger:{info:(_label,line)=>records.push(JSON.parse(line)),error:(_label,line)=>records.push(JSON.parse(line))},fetchImpl});const res=mockResponse();await handler(createReq('/api/vegetation?latitude=11.38&longitude=76.68'),res);assert.notEqual(res.status,200);assert.match(JSON.parse(res.body).error,expected);assert.ok(records.some(row=>row.stage==='cmr-stac'&&'url'in row));assert.equal(JSON.stringify(records).includes('Authorization'),false);const diagnostic=records.at(-1);if(name==='network'){assert.equal(diagnostic.httpStatus,null);assert.equal(diagnostic.networkErrorCode,'EACCES');assert.equal(diagnostic.timeout,false);assert.equal(diagnostic.responseBody,null);}if(name==='timeout'){assert.equal(diagnostic.httpStatus,null);assert.equal(diagnostic.timeout,true);assert.equal(diagnostic.networkErrorCode,'ETIMEDOUT');}if(name==='http'){assert.equal(diagnostic.httpStatus,429);assert.equal(diagnostic.responseBody,'{"errors":["throttled"]}');}if(name==='shape'){assert.equal(diagnostic.httpStatus,200);assert.equal(diagnostic.parseError,true);}});
});

test('fresh retrieval, same-location cache and changed-location re-read preserve observation timestamps',async()=>{
  clearHlsVegetationCache();let pixelCalls=0,catalogCalls=0,clock=Date.parse('2026-12-18T00:00:00Z');const item=feature();const handler=createVegetationHandler({env:{NASA_EARTHDATA_TOKEN:'test-token'},now:()=>new Date(clock+=1000),logger:{info(){},error(){}},fetchImpl:async()=>{catalogCalls++;return{ok:true,json:async()=>({type:'FeatureCollection',features:[item]})};},readPixel:async href=>{pixelCalls++;return href.endsWith('Fmask.tif')?0:href.endsWith('NDVI.tif')?4321:1234;}});
  const res=mockResponse();await handler(createReq('/api/vegetation?latitude=11.38&longitude=76.68'),res);const result=JSON.parse(res.body);assert.equal(res.status,200);assert.deepEqual(result.observations.map(o=>o.index),['NDVI','NDMI']);assert.equal(result.observations[0].value,0.4321);assert.equal(result.observations[1].value,0.1234);assert.equal(result.observations[0].acquisitionDate,'2026-12-15');assert.equal(result.observations[0].acquisitionTimestamp,stamp);assert.equal(result.observations[0].retrievedAt,'2026-12-18T00:00:02.000Z');assert.equal(result.observations[0].sensor,'Sentinel-2 MSI');assert.equal(pixelCalls,3);
  const again=mockResponse();await handler(createReq('/api/vegetation?latitude=11.38&longitude=76.68'),again);const cached=JSON.parse(again.body);assert.equal(pixelCalls,3);assert.equal(catalogCalls,1);assert.ok(cached.observations.every(o=>o.cacheHit===true));assert.equal(cached.observations[0].retrievedAt,result.observations[0].retrievedAt);assert.equal(cached.observations[0].acquisitionTimestamp,stamp);assert.equal(cached.retrievedAt,result.retrievedAt);
  const nearby=mockResponse();await handler(createReq('/api/vegetation?latitude=11.38001&longitude=76.68001'),nearby);const moved=JSON.parse(nearby.body);assert.ok(moved.observations.every(o=>o.latitude===11.38001&&o.longitude===76.68001&&o.cacheHit!==true));assert.equal(catalogCalls,2);assert.equal(pixelCalls,6);assert.ok(Date.parse(moved.observations[0].retrievedAt)>Date.parse(result.observations[0].retrievedAt));
});

test('Landsat and Sentinel observations keep their own product ids, sensor labels, dates and values',async()=>{
  clearHlsVegetationCache();const landsat=feature('L30',{idDate:'2026347T051125',datetime:'2026-12-13T05:11:25.285Z'});const sentinel=feature();const handler=createVegetationHandler({env:{NASA_EARTHDATA_TOKEN:'test-token'},logger:{info(){},error(){}},fetchImpl:async()=>({ok:true,json:async()=>({type:'FeatureCollection',features:[landsat,sentinel]})}),readPixel:async href=>href.endsWith('Fmask.tif')?0:href.includes('.L30.')?href.endsWith('NDVI.tif')?5555:2468:href.endsWith('NDVI.tif')?4321:1234});const res=mockResponse();await handler(createReq('/api/vegetation?latitude=11.38&longitude=76.68'),res);const observations=JSON.parse(res.body).observations;
  assert.equal(observations.length,4);const sentinelNdvi=observations.find(o=>o.sensor==='Sentinel-2 MSI'&&o.index==='NDVI');const landsatNdvi=observations.find(o=>o.sensor==='Landsat OLI'&&o.index==='NDVI');assert.equal(sentinelNdvi.value,0.4321);assert.equal(landsatNdvi.value,0.5555);assert.notEqual(sentinelNdvi.productIdentifier,landsatNdvi.productIdentifier);assert.notEqual(sentinelNdvi.acquisitionTimestamp,landsatNdvi.acquisitionTimestamp);assert.equal(sentinelNdvi.collectionIdentifier,'HLSS30_VI_2.0');assert.equal(landsatNdvi.collectionIdentifier,'HLSL30_VI_2.0');
});

test('cloudy and missing-pixel samples never become vegetation values',async()=>{
  clearHlsVegetationCache();let indexReads=0,fmaskReads=0;const handler=createVegetationHandler({env:{NASA_EARTHDATA_TOKEN:'test-token'},fetchImpl:async()=>({ok:true,json:async()=>({type:'FeatureCollection',features:[feature()]})}),readPixel:async href=>{if(href.endsWith('Fmask.tif')){fmaskReads++;return 1<<1;}indexReads++;return 3000;}});const res=mockResponse();await handler(createReq('/api/vegetation?latitude=11.38&longitude=76.68'),res);assert.deepEqual(JSON.parse(res.body).observations,[]);assert.equal(indexReads,0);assert.match(JSON.parse(res.body).message,/cloudy/);const second=mockResponse();await handler(createReq('/api/vegetation?latitude=11.38&longitude=76.68'),second);assert.equal(fmaskReads,1);
  assert.equal(parseHlsIndex(HLS_FILL_VALUE),null);
});

test('one missing index sample is omitted while another valid index remains',async()=>{
  clearHlsVegetationCache();const handler=createVegetationHandler({env:{NASA_EARTHDATA_TOKEN:'test-token'},fetchImpl:async()=>({ok:true,json:async()=>({type:'FeatureCollection',features:[feature()]})}),readPixel:async href=>href.endsWith('Fmask.tif')?0:href.endsWith('NDVI.tif')?HLS_FILL_VALUE:7777});const res=mockResponse();await handler(createReq('/api/vegetation?latitude=11.38&longitude=76.68'),res);const values=JSON.parse(res.body).observations;assert.deepEqual(values.map(o=>[o.index,o.value]),[['NDMI',0.7777]]);
});

test('Earthdata authentication failures never leak credentials to API output',async()=>{
  clearHlsVegetationCache();const secret='private-test-token';const handler=createVegetationHandler({env:{NASA_EARTHDATA_TOKEN:secret},fetchImpl:async()=>({ok:true,json:async()=>({type:'FeatureCollection',features:[feature()]})}),readPixel:async()=>{throw Object.assign(Error('unauthorized'),{status:401});}});const res=mockResponse();await handler(createReq('/api/vegetation?latitude=11.38&longitude=76.68'),res);assert.equal(res.status,502);assert.match(JSON.parse(res.body).error,/rejected the configured token/);assert.equal(res.body.includes(secret),false);
});

test('GeoTIFF raster sampling maps the WGS84 coordinate to a single projected pixel window',async()=>{
  let requestOptions,window;
  const image={getGeoKeys:()=>({ProjectedCSTypeGeoKey:32643}),getBoundingBox:()=>[100000,0,100030,30],getWidth:()=>1,getHeight:()=>1,readRasters:async options=>{window=options.window;return new Float32Array([42]);}};
  const value=await readHlsPixel('https://data.lpdaac.earthdatacloud.nasa.gov/test.tif',{latitude:11.38,longitude:76.68,token:'private',proj4Impl:()=>[100015,15],fromUrlImpl:async(_url,options)=>{requestOptions=options;return{getImage:async()=>image};}});
  assert.equal(value,42);assert.deepEqual(window,[0,0,1,1]);assert.equal(requestOptions.headers.Authorization,'Bearer private');
});

test('out-of-footprint sample is unavailable rather than assigned a made-up value',async()=>{
  const image={getGeoKeys:()=>({ProjectedCSTypeGeoKey:32643}),getBoundingBox:()=>[0,0,1,1],getWidth:()=>1,getHeight:()=>1,readRasters:async()=>{throw Error('must not read');}};
  const value=await readHlsPixel('https://data.lpdaac.earthdatacloud.nasa.gov/test.tif',{latitude:11.38,longitude:76.68,token:'private',fromUrlImpl:async()=>({getImage:async()=>image})});assert.equal(value,null);
});
