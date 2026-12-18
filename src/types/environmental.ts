export type EnvironmentalParameter='temperature'|'relativeHumidity'|'windSpeed'|'windDirection'|'rainfall'|'vegetationDryness'|'terrainSlope';
export type EnvironmentalProvenance='live'|'forecast'|'historical'|'manual-demo'|'unavailable';
export type EnvironmentalUnit='°C'|'%'|'km/h'|'degrees'|'mm'|'index'|'°';
export interface EnvironmentalObservation {id:string;parameter:EnvironmentalParameter;latitude:number;longitude:number;timestamp:string|null;retrievedAt:string|null;measurement:number|null;unit:EnvironmentalUnit;source:string;provenance:EnvironmentalProvenance;temporalKind:'current'|'forecast'|'historical'|'manual-demo'|'unavailable';compassDirection?:string}
export interface EnvironmentalLocation {latitude:number;longitude:number;label:string}
export interface TerrainObservation {latitude:number;longitude:number;elevationMeters:number;slopeDegrees:number;aspectDegrees:number|null;aspectCompass:string|null;provider:string;dataset:string;resolutionMeters:number;retrievedAt:string;provenance:'historical-derived';calculationMethod:string;sampleCount:number;cacheHit:boolean}

export type VegetationIndexName='NDVI'|'NDMI'|'EVI'|'NBR';
export type VegetationQualityStatus='clear'|'cloud'|'adjacent-to-cloud-or-shadow'|'cloud-shadow'|'invalid'|'unavailable';
export interface VegetationObservation {
  id:string; latitude:number; longitude:number; index:VegetationIndexName; value:number;
  acquisitionDate:string; acquisitionTimestamp:string; productIdentifier:string;
  collectionIdentifier:'HLSL30_VI_2.0'|'HLSS30_VI_2.0'; sensor:'Landsat OLI'|'Sentinel-2 MSI';
  dataset:'NASA HLS-VI'; datasetVersion:'2.0'; resolutionMeters:30; retrievedAt:string;
  qualityStatus:VegetationQualityStatus; qualityDetails:string; sourceAttribution:string;
  provenance:'satellite-derived'; scaleFactor:number; offset:number; cacheHit?:boolean;
}
export interface VegetationResponse {observations:VegetationObservation[];retrievedAt:string;provider:string;message?:string;}

