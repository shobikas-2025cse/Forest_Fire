import type {EvidenceFreshness,GeographicCoordinate,IntelligenceContext,IntelligenceObservation,IntelligenceReadProvider,IntelligenceReadRequest,TerrainLocationReference} from '../types/intelligence';
export function freshnessAt(retrievedAt:string|null,options?:{now?:Date;staleAfterMs?:number;cacheHit?:boolean}):EvidenceFreshness;
export function validateIntelligenceObservation(observation:unknown):{valid:boolean;reason?:string};
export function freezeObservation<T extends IntelligenceObservation>(observation:T):Readonly<T>;
export function filterWithinRadius<T extends {location:GeographicCoordinate}>(observations:readonly T[],center:GeographicCoordinate,radiusMeters:number):T[];
export function selectTimeSeries<T extends {parameter:string;observationAt:string|null}>(observations:readonly T[],range:{parameter?:string;from:string;to:string}):T[];
export function geographicGridCell(location:GeographicCoordinate,grid:{anchor:GeographicCoordinate;cellSizeMeters:number;gridId?:string}):{cellId:string;x:number;y:number;cellSizeMeters:number;center:GeographicCoordinate};
export function terrainReference(location:GeographicCoordinate,terrain:{latitude:number;longitude:number;elevationMeters:number;slopeDegrees:number;aspectDegrees:number|null;aspectCompass:string|null;provider:string;dataset:string;resolutionMeters:number;retrievedAt:string}):TerrainLocationReference;
export function createContextReader(providers:readonly IntelligenceReadProvider[],options?:{now?:()=>Date}):{readonly providers:readonly IntelligenceReadProvider[];read(request:IntelligenceReadRequest,signal?:AbortSignal):Promise<IntelligenceContext>};
