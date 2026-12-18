import type {EnvironmentalObservation} from '../types/environmental.js';
export function validateCoordinates(latitude:number,longitude:number):void;
export function buildOpenMeteoUrl(latitude:number,longitude:number):URL;
export function parseOpenMeteo(payload:unknown,options:{latitude:number;longitude:number;retrievedAt?:string}):{provider:string;retrievedAt:string;latitude:number;longitude:number;timezone:string;current:EnvironmentalObservation[];hourly:EnvironmentalObservation[];units:Record<string,string>};
export function requestOpenMeteo(location:{latitude:number;longitude:number},options?:{fetchImpl?:typeof fetch;signal?:AbortSignal;now?:()=>string}):Promise<ReturnType<typeof parseOpenMeteo>>;
export const openMeteoVariableLabels:Record<string,string>;
