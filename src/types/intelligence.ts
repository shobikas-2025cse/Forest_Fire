import type {EnvironmentalLocation} from './environmental';

export interface GeographicCoordinate {readonly latitude:number;readonly longitude:number;readonly datum:'WGS84'}
export interface TerrainLocationReference extends GeographicCoordinate {
  readonly elevationMeters:number;
  readonly slopeDegrees:number;
  readonly aspectDegrees:number|null;
  readonly aspectCompass:string|null;
  readonly source:string;
  readonly resolutionMeters:number;
  readonly retrievedAt:string;
}
export type EvidenceDomain='weather'|'terrain'|'vegetation'|'active-fire';
export type EvidenceTemporalKind='current'|'forecast'|'historical'|'satellite-observation'|'field-observation'|'manual-demo'|'unavailable';
export type EvidenceQuality='valid'|'flagged'|'unverified'|'missing'|'unavailable';
export type FreshnessStatus='fresh'|'cached'|'stale'|'unknown'|'unavailable';
export interface EvidenceFreshness {readonly status:FreshnessStatus;readonly ageMs:number|null;readonly checkedAt:string}
export interface EvidenceProvenance {
  readonly kind:'model-derived'|'satellite-derived'|'historical-derived'|'field-reported'|'manual-demo'|'unavailable';
  readonly provider:string;
  readonly source:string;
  readonly dataset?:string;
  readonly version?:string;
  readonly sensor?:string;
  readonly method?:string;
  readonly details?:Readonly<Record<string,string|number|boolean|null>>;
}
/** Read-only normalized evidence. Null means the provider did not supply a value. */
export interface IntelligenceObservation {
  readonly id:string;
  readonly domain:EvidenceDomain;
  readonly parameter:string;
  readonly location:GeographicCoordinate;
  readonly observationAt:string|null;
  readonly retrievedAt:string|null;
  readonly value:number|null;
  readonly unit:string|null;
  readonly provider:string;
  readonly source:string;
  readonly spatialResolutionMeters:number|null;
  readonly temporalKind:EvidenceTemporalKind;
  readonly quality:{readonly status:EvidenceQuality;readonly details?:string};
  readonly freshness:EvidenceFreshness;
  readonly provenance:EvidenceProvenance;
  readonly metadata?:Readonly<Record<string,string|number|boolean|null>>;
}
export interface IntelligenceReadRequest {
  readonly location:GeographicCoordinate|EnvironmentalLocation;
  readonly from?:string;
  readonly to?:string;
  readonly radiusMeters?:number;
  readonly firmsDays?:1|2|3|4|5;
}
export interface IntelligenceReadProvider {
  readonly id:string;
  read(request:IntelligenceReadRequest,signal?:AbortSignal):Promise<readonly IntelligenceObservation[]>;
}
export interface ProviderReadFailure {readonly providerId:string;readonly message:string}
export interface IntelligenceContext {
  readonly requestedAt:string;
  readonly location:GeographicCoordinate;
  readonly observations:readonly IntelligenceObservation[];
  readonly failures:readonly ProviderReadFailure[];
  readonly status:'complete'|'partial'|'unavailable';
}
export interface TimeHorizon {readonly start:string;readonly end:string;readonly unit:'minutes'|'hours'|'days';readonly amount:number}
export interface GeographicArea {readonly id:string;readonly geometry:Readonly<Record<string,unknown>>;readonly label?:string}
export interface EvidenceReference {readonly observationId:string;readonly role?:string}
export type SupportedEvidenceTrail=readonly [EvidenceReference,...EvidenceReference[]];
export interface UncertaintySummary {readonly description:string;readonly confidenceLevel?:'low'|'moderate'|'high';readonly basis:string}
export interface MissingInput {readonly name:string;readonly reason:string;readonly required:boolean}
export interface IntelligenceEngineInput {
  readonly requestId:string;
  readonly location?:GeographicCoordinate;
  readonly area?:GeographicArea;
  readonly timeHorizon?:TimeHorizon;
  readonly evidence:readonly IntelligenceObservation[];
  readonly resources?:readonly OperationalResource[];
  readonly constraints?:readonly OperationalConstraint[];
}
export interface EngineExecution<TResult> {
  readonly status:'completed'|'insufficient-data'|'failed';
  readonly result:TResult|null;
  readonly location?:GeographicCoordinate;
  readonly area?:GeographicArea;
  readonly timeHorizon?:TimeHorizon;
  readonly supportingEvidence:readonly EvidenceReference[];
  readonly assumptions:readonly string[];
  readonly uncertainty?:UncertaintySummary;
  readonly missingData:readonly MissingInput[];
  readonly limitations:readonly string[];
  readonly executedAt:string;
  readonly error?:string;
}
export interface PredictionEngine<TInput extends IntelligenceEngineInput=IntelligenceEngineInput,TResult=unknown> {readonly id:string;execute(input:TInput,signal?:AbortSignal):Promise<EngineExecution<TResult>>}
export interface SimulationEngine<TInput extends IntelligenceEngineInput=IntelligenceEngineInput,TResult=unknown> {readonly id:string;execute(input:TInput,signal?:AbortSignal):Promise<EngineExecution<TResult>>}
export interface ResourceOptimizationEngine<TInput extends IntelligenceEngineInput=IntelligenceEngineInput,TResult=unknown> {readonly id:string;execute(input:TInput,signal?:AbortSignal):Promise<EngineExecution<TResult>>}
export interface DecisionSupportEngine<TInput extends IntelligenceEngineInput=IntelligenceEngineInput,TResult=DecisionSupportResult> {readonly id:string;execute(input:TInput,signal?:AbortSignal):Promise<EngineExecution<TResult>>}
export type ResourceKind='personnel'|'response-team'|'water'|'vehicle'|'equipment';
export type ResourceAvailability='available'|'assigned'|'unavailable'|'unknown';
export interface OperationalResource {
  readonly id:string;readonly label:string;readonly kind:ResourceKind;readonly availability:ResourceAvailability;
  readonly location:GeographicCoordinate|null;readonly locationSource:string|null;readonly lastUpdatedAt:string|null;
  readonly capabilities:readonly string[];readonly constraints:readonly string[];
  readonly provenance:'operational'|'manual-demo'|'unavailable';
}
export interface OperationalConstraint {readonly id:string;readonly description:string;readonly source:string;readonly active:boolean|null}
export type DecisionPriority='low'|'normal'|'high'|'urgent';
export interface SupportedPriority {readonly level:DecisionPriority;readonly urgency?:DecisionPriority;readonly rationale:string;readonly evidence:SupportedEvidenceTrail}
export interface SuggestedAction {readonly id:string;readonly description:string;readonly geographicRelevance?:GeographicArea|GeographicCoordinate;readonly supportingEvidence:SupportedEvidenceTrail;readonly assumptions:readonly string[];readonly limitations:readonly string[]}
export interface DecisionSupportResult {
  readonly situationSummary:string;
  readonly evidence:readonly EvidenceReference[];
  readonly suggestedActions:readonly SuggestedAction[];
  readonly geographicRelevance?:GeographicArea|GeographicCoordinate;
  readonly priority?:SupportedPriority;
  readonly uncertainty?:UncertaintySummary;
  readonly missingInformation:readonly MissingInput[];
  readonly humanReviewRequired:true;
}
