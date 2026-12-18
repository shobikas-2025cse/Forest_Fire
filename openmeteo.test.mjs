import test from 'node:test';
import assert from 'node:assert/strict';
import {parseOpenMeteo,buildOpenMeteoUrl,validateCoordinates,requestOpenMeteo} from './src/services/openMeteo-core.mjs';
const keys=['temperature_2m','relative_humidity_2m','wind_speed_10m','wind_direction_10m','precipitation'];
const units={temperature_2m:'°C',relative_humidity_2m:'%',wind_speed_10m:'km/h',wind_direction_10m:'°',precipitation:'mm'};
function payload(){return{latitude:11.4,longitude:76.7,timezone:'Asia/Kolkata',current:{time:'2026-12-18T12:00',temperature_2m:21,relative_humidity_2m:62,wind_speed_10m:12,wind_direction_10m:90,precipitation:0.2},current_units:{...units},hourly:{time:['2026-12-18T13:00','2026-12-18T14:00'],temperature_2m:[22,23],relative_humidity_2m:[60,58],wind_speed_10m:[13,14],wind_direction_10m:[95,100],precipitation:[0,0]},hourly_units:{...units}};}
test('parses current and hourly forecast with model provenance and timestamps',()=>{const result=parseOpenMeteo(payload(),{latitude:11.4,longitude:76.7,retrievedAt:'2026-12-18T06:30:00Z'});assert.equal(result.current.length,5);assert.equal(result.hourly.length,10);assert.equal(result.current[0].provenance,'live');assert.equal(result.current[0].temporalKind,'current');assert.equal(result.hourly[0].provenance,'forecast');assert.equal(result.hourly[0].temporalKind,'forecast');assert.equal(result.hourly[0].retrievedAt,'2026-12-18T06:30:00Z');assert.match(result.current[0].source,/model-derived estimate/);});
test('missing values remain unavailable instead of being fabricated',()=>{const p=payload();p.current.temperature_2m=null;p.hourly.wind_speed_10m=[null,null];const result=parseOpenMeteo(p,{latitude:11.4,longitude:76.7});assert.equal(result.current[0].measurement,null);assert.equal(result.current[0].provenance,'unavailable');assert.equal(result.hourly.some(o=>o.parameter==='windSpeed'),false);});
test('rejects invalid selected coordinates before request construction',()=>{assert.throws(()=>validateCoordinates(91,0),/invalid/);assert.throws(()=>buildOpenMeteoUrl(0,181),/invalid/);});
test('request asks for exact requested variables, units and Asia Kolkata timezone',()=>{const url=buildOpenMeteoUrl(11.4,76.7);assert.equal(url.searchParams.get('timezone'),'Asia/Kolkata');assert.equal(url.searchParams.get('temperature_unit'),'celsius');assert.equal(url.searchParams.get('wind_speed_unit'),'kmh');assert.equal(url.searchParams.get('precipitation_unit'),'mm');assert.deepEqual(url.searchParams.get('current').split(','),keys);});
test('API errors, missing structure and unit mismatch fail validation',()=>{assert.throws(()=>parseOpenMeteo({error:true,reason:'rate limit'},{latitude:1,longitude:1}),/rate limit/);assert.throws(()=>parseOpenMeteo({}, {latitude:1,longitude:1}),/missing current or hourly/);const p=payload();p.current_units.temperature_2m='°F';assert.throws(()=>parseOpenMeteo(p,{latitude:1,longitude:1}),/unexpected or missing units/);});
test('hourly forecast is never relabeled as historical data',()=>{const result=parseOpenMeteo(payload(),{latitude:11.4,longitude:76.7});assert.ok(result.hourly.every(o=>o.provenance==='forecast'&&o.temporalKind==='forecast'));});





test('HTTP and network failures reject without fallback values',async()=>{await assert.rejects(requestOpenMeteo({latitude:1,longitude:1},{fetchImpl:async()=>({ok:false,status:429})}),/429/);await assert.rejects(requestOpenMeteo({latitude:1,longitude:1},{fetchImpl:async()=>{throw new Error('network down')}}),/network down/);});
