import type {EnvironmentalLocation,TerrainObservation} from '../types/environmental.js';
export function validateTerrainCoordinates(latitude:number,longitude:number):void;
export function haversineMeters(lat1:number,lon1:number,lat2:number,lon2:number):number;
export function terrainSampleLocations(latitude:number,longitude:number,resolutionMeters?:number):{latitude:number;longitude:number}[];
export function buildTerrainUrl(latitude:number,longitude:number):URL;
export function calculateTerrain(options:{latitude:number;longitude:number;elevations:(number|null|undefined)[];retrievedAt?:string;cacheHit?:boolean}):TerrainObservation;
export function parseTerrainResponse(payload:unknown,options:{latitude:number;longitude:number;retrievedAt?:string}):TerrainObservation;
export function fetchTerrain(location:EnvironmentalLocation,options?:{fetchImpl?:typeof fetch;signal?:AbortSignal;now?:()=>string;minIntervalMs?:number;baseUrl?:string}):Promise<TerrainObservation>;
export function clearTerrainCache():void;
