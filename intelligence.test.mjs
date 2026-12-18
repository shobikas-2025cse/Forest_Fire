import test from 'node:test';
import assert from 'node:assert/strict';
import {createContextReader,filterWithinRadius,freshnessAt,freezeObservation,geographicGridCell,selectTimeSeries,terrainReference,validateIntelligenceObservation} from './src/services/intelligence-core.mjs';

const checked='2026-12-18T12:00:00.000Z';
function record(overrides={}){return{id:'obs-1',domain:'weather',parameter:'temperature',location:{latitude:11.4,longitude:76.7,datum:'WGS84'},observationAt:'2026-12-18T11:00:00.000Z',retrievedAt:checked,value:24,unit:'°C',provider:'Open-Meteo',source:'Open-Meteo weather model',spatialResolutionMeters:null,temporalKind:'current',quality:{status:'valid'},freshness:freshnessAt(checked,{now:new Date(checked)}),provenance:{kind:'model-derived',provider:'Open-Meteo',source:'Open-Meteo weather model'},...overrides};}

test('freshness keeps retrieval age, cached state and unavailable data explicit',()=>{
  const now=new Date(checked);assert.equal(freshnessAt(checked,{now,staleAfterMs:1000}).status,'fresh');assert.equal(freshnessAt('2026-12-18T10:00:00.000Z',{now,staleAfterMs:1000}).status,'stale');assert.equal(freshnessAt(checked,{now,cacheHit:true}).status,'cached');assert.equal(freshnessAt(null,{now}).status,'unavailable');assert.equal(freshnessAt('2026-12-18T13:00:00Z',{now}).status,'unknown');
});

test('normalized evidence validates coordinates, provenance, quality and missing values without zero substitution',()=>{
  const available=record();assert.deepEqual(validateIntelligenceObservation(available),{valid:true});const missing=record({value:null,quality:{status:'missing'}});assert.deepEqual(validateIntelligenceObservation(missing),{valid:true});assert.equal(freezeObservation(missing).value,null);assert.equal(validateIntelligenceObservation(record({value:0,quality:{status:'missing'}})).valid,false);assert.equal(validateIntelligenceObservation(record({location:{latitude:91,longitude:0,datum:'WGS84'}})).valid,false);assert.equal(validateIntelligenceObservation(record({source:'Other source'})).valid,false);
});

test('spatial filtering uses great-circle meters and includes the radius boundary',()=>{
  const center={latitude:11.4,longitude:76.7,datum:'WGS84'};const rows=[record({id:'same',location:center}),record({id:'near',location:{latitude:11.4005,longitude:76.7,datum:'WGS84'}}),record({id:'far',location:{latitude:11.41,longitude:76.7,datum:'WGS84'}})];assert.deepEqual(filterWithinRadius(rows,center,60).map(x=>x.id),['same','near']);assert.throws(()=>filterWithinRadius(rows,center,-1),/non-negative/);
});

test('time-series selection sorts genuine timestamps and keeps missing values null',()=>{
  const rows=[record({id:'later',parameter:'NDVI',domain:'vegetation',value:0.3,unit:'index',observationAt:'2026-12-18T11:30:00Z'}),record({id:'missing',parameter:'NDVI',domain:'vegetation',value:null,quality:{status:'missing'},unit:'index',observationAt:'2026-12-18T10:30:00Z'}),record({id:'other',observationAt:'2026-12-18T10:45:00Z'})];const selected=selectTimeSeries(rows,{parameter:'NDVI',from:'2026-12-18T10:00:00Z',to:'2026-12-18T12:00:00Z'});assert.deepEqual(selected.map(x=>x.id),['missing','later']);assert.equal(selected[0].value,null);assert.throws(()=>selectTimeSeries(rows,{from:'2026-12-19T00:00:00Z',to:'2026-12-18T00:00:00Z'}),/ordered/);
});

test('geographic grid cells are metric, stable and separated by cell boundaries',()=>{
  const anchor={latitude:11.4,longitude:76.7,datum:'WGS84'};const origin=geographicGridCell(anchor,{anchor,cellSizeMeters:100,gridId:'ooty'});const north=geographicGridCell({latitude:11.401,longitude:76.7,datum:'WGS84'},{anchor,cellSizeMeters:100,gridId:'ooty'});assert.notEqual(origin.cellId,north.cellId);assert.match(origin.cellId,/ooty:100m:/);assert.ok(Math.abs(origin.center.latitude-11.4)<0.001);assert.equal(origin.center.datum,'WGS84');assert.throws(()=>geographicGridCell(anchor,{anchor,cellSizeMeters:0}),/positive/);
});

test('terrain reference preserves matching location, slope, aspect, source and resolution',()=>{
  const ref=terrainReference({latitude:11.4,longitude:76.7},{latitude:11.4,longitude:76.7,elevationMeters:2100,slopeDegrees:8,aspectDegrees:null,aspectCompass:null,provider:'Open Topo Data',dataset:'SRTM 30m',resolutionMeters:30,retrievedAt:checked});assert.equal(ref.elevationMeters,2100);assert.equal(ref.aspectDegrees,null);assert.equal(ref.resolutionMeters,30);assert.match(ref.source,/SRTM 30m/);assert.throws(()=>terrainReference({latitude:11.5,longitude:76.7},{latitude:11.4,longitude:76.7}),/match/);
});

test('context reader returns immutable complete/partial results and isolates provider failures',async()=>{
  const loc={latitude:11.4,longitude:76.7};const reader=createContextReader([{id:'weather',async read(){return[record()];}},{id:'vegetation',async read(){throw Error('Earthdata unavailable');}}],{now:()=>new Date(checked)});const context=await reader.read({location:loc});assert.equal(context.status,'partial');assert.deepEqual(context.failures.map(x=>x.providerId),['vegetation']);assert.equal(context.observations.length,1);assert.ok(Object.isFrozen(context.observations));assert.ok(Object.isFrozen(context.observations[0]));assert.ok(Object.isFrozen(context.observations[0].location));assert.throws(()=>context.observations.push(record()),TypeError);
});

test('invalid evidence rejects a provider result atomically and empty registries are unavailable',async()=>{
  const reader=createContextReader([{id:'bad-provider',async read(){return[record(),record({id:'bad',value:Infinity})];}}],{now:()=>new Date(checked)});const result=await reader.read({location:{latitude:11.4,longitude:76.7}});assert.equal(result.status,'unavailable');assert.equal(result.observations.length,0);assert.match(result.failures[0].message,/finite/);const empty=await createContextReader([]).read({location:{latitude:11.4,longitude:76.7}});assert.equal(empty.status,'unavailable');
});
