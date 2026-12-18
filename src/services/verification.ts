import type {SatelliteVerification} from '../types/firms';
export {observationId,syncObservations,updateVerification,createIncidentFromVerification} from './verification-core.mjs';
const KEY='fireline-satellite-verifications-v1';
export const verificationStorageKey=KEY;
export function loadVerifications():SatelliteVerification[]{try{return JSON.parse(localStorage.getItem(KEY)||'[]') as SatelliteVerification[]}catch{return []}}
export function saveVerifications(rows:SatelliteVerification[]){localStorage.setItem(KEY,JSON.stringify(rows));}
