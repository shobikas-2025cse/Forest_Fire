export interface Wgs84Coordinate {readonly latitude:number;readonly longitude:number}
export function validateWgs84(latitude:number,longitude:number):void;
export function haversineMeters(lat1:number,lon1:number,lat2:number,lon2:number):number;
export function localEastNorthMeters(origin:Wgs84Coordinate,target:Wgs84Coordinate):{eastMeters:number;northMeters:number;distanceMeters:number};
