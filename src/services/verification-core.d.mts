import type {Incident} from '../types.js';
import type {FirmsDetection,SatelliteVerification,VerificationStatus} from '../types/firms.js';
export function observationId(d:FirmsDetection):string;
export function syncObservations(existing:SatelliteVerification[],detections:FirmsDetection[]):SatelliteVerification[];
export function updateVerification(rows:SatelliteVerification[],id:string,change:{status:VerificationStatus;notes:string;observer:string;observedSeverity?:SatelliteVerification['observedSeverity']}):SatelliteVerification[];
export function createIncidentFromVerification(rows:SatelliteVerification[],id:string,incidentId:string,now?:string):{verifications:SatelliteVerification[];incident?:Incident};
