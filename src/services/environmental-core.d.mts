import type {EnvironmentalObservation,EnvironmentalParameter} from '../types/environmental.js';
export const ENVIRONMENTAL_PARAMETERS:EnvironmentalParameter[];
export function compassDirection(degrees:number):string|null;
export function validateEnvironmentalObservation(observation:EnvironmentalObservation):{valid:boolean;reason?:string};
export function unavailableObservations(latitude:number,longitude:number):EnvironmentalObservation[];
