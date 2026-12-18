import test from 'node:test';
import assert from 'node:assert/strict';
import {compassDirection,validateEnvironmentalObservation,unavailableObservations} from './src/services/environmental-core.mjs';
const available={id:'t1',parameter:'temperature',latitude:11.4,longitude:76.7,timestamp:'2026-12-18T10:00:00Z',retrievedAt:'2026-12-18T10:01:00Z',temporalKind:'current',measurement:22.5,unit:'°C',source:'Weather API',provenance:'live'};
test('valid environmental readings require measured value, timestamp, coordinates and provenance',()=>{assert.deepEqual(validateEnvironmentalObservation(available),{valid:true});assert.equal(validateEnvironmentalObservation({...available,latitude:91}).valid,false);assert.equal(validateEnvironmentalObservation({...available,measurement:NaN}).valid,false);});
test('unavailable observations cannot imply measurements or freshness',()=>{const [o]=unavailableObservations(11.4,76.7);assert.equal(o.measurement,null);assert.equal(o.timestamp,null);assert.equal(o.provenance,'unavailable');assert.equal(validateEnvironmentalObservation(o).valid,true);assert.equal(validateEnvironmentalObservation({...o,measurement:20}).valid,false);});
test('manual/demo provenance stays explicitly distinct from live data',()=>{assert.equal(validateEnvironmentalObservation({...available,provenance:'manual-demo',source:'Demo entry'}).valid,true);assert.equal(validateEnvironmentalObservation({...available,provenance:'unknown'}).valid,false);});
test('wind direction compass labels are derived from degrees',()=>{assert.equal(compassDirection(0),'N');assert.equal(compassDirection(90),'E');assert.equal(compassDirection(360),null);});

