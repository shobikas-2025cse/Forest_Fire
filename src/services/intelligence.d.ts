import type {EnvironmentalProvider,TerrainProvider,VegetationProvider} from './environmental';
import type {FirmsResponse} from '../types/firms';
import type {IntelligenceContext,IntelligenceReadRequest,IntelligenceReadProvider} from '../types/intelligence';
export interface FirelineContextDependencies {weather?:EnvironmentalProvider|null;terrain?:TerrainProvider|null;vegetation?:VegetationProvider|null;firms?:((days:number,signal?:AbortSignal)=>Promise<FirmsResponse>)|null;now?:()=>Date}
export function createFirelineIntelligenceReader(dependencies?:FirelineContextDependencies):{readonly providers:readonly IntelligenceReadProvider[];read(request:IntelligenceReadRequest,signal?:AbortSignal):Promise<IntelligenceContext>};
