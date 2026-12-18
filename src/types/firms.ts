export interface FirmsDetection {latitude:number;longitude:number;acq_date?:string;acq_time?:string;satellite?:string;source:string;instrument?:string;confidence?:string;bright_ti4?:number;bright_ti5?:number;frp?:number;daynight?:string}
export interface FirmsResponse {detections:FirmsDetection[];retrievedAt:string;dayRange:number;sources:string[]}
export type VerificationStatus='Pending'|'Confirmed fire'|'Smoke observed'|'False alarm'|'Unable to investigate';
export interface SatelliteVerification {observationId:string;detection:FirmsDetection;status:VerificationStatus;notes:string;observer:string;verifiedAt?:string;observedSeverity?:import('../types').Severity;incidentId?:string}
