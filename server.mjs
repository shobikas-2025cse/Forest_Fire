import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createVegetationHandler } from './vegetation-server.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
export function parseEnv(text) {
  const values={};
  for (const line of text.split(/\r?\n/)) {
    const match=line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if(match&&!match[1].startsWith('#'))values[match[1]]=match[2].replace(/^['"]|['"]$/g,'');
  }
  return values;
}
const envPath=path.join(root,'.env');
if (existsSync(envPath)) {
  // Read the file at each proxy process start so edits take effect after restart.
  // Shell-provided values remain authoritative, following standard dotenv precedence.
  for(const [key,value] of Object.entries(parseEnv(readFileSync(envPath,'utf8'))))if(!process.env[key])process.env[key]=value;
}

export const SOURCES = ['VIIRS_SNPP_NRT', 'VIIRS_NOAA20_NRT', 'VIIRS_NOAA21_NRT'];
let terrainLastRequestAt=0;let terrainCallsToday=0;let terrainCallDay=new Date().toISOString().slice(0,10);let terrainPace=Promise.resolve();
async function paceTerrainRequest(){const prior=terrainPace;let release;terrainPace=new Promise(resolve=>release=resolve);await prior;const today=new Date().toISOString().slice(0,10);if(today!==terrainCallDay){terrainCallDay=today;terrainCallsToday=0;}if(terrainCallsToday>=1000){release();const error=new Error('Open Topo Data daily request limit reached (1000/day).');error.status=429;throw error;}const delay=Math.max(0,1000-(Date.now()-terrainLastRequestAt));if(delay)await new Promise(resolve=>setTimeout(resolve,delay));terrainLastRequestAt=Date.now();terrainCallsToday++;release();}
export function parseCsv(text, source, contentType = 'text/csv') {
  const trimmed=text.replace(/^\uFEFF/,'').trim();
  if (!trimmed) return [];
  if (/^\s*</.test(trimmed)||/html|json/i.test(contentType)||/^\s*[\[{]/.test(trimmed)) throw new Error(`Unexpected non-CSV response for ${source}.`);
  const lines = trimmed.split(/\r?\n/);
  const split = (line) => { const out=[]; let value='', quoted=false; for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'&&line[i+1]==='"'&&quoted){value+='"';i++;}else if(c==='"')quoted=!quoted;else if(c===','&&!quoted){out.push(value);value='';}else value+=c;}out.push(value);return out; };
  const headers=split(lines[0]).map(x=>x.trim().toLowerCase());
  const required=['latitude','longitude','acq_date','acq_time','satellite','instrument','confidence','bright_ti4','bright_ti5','frp'];
  const missing=required.filter(h=>!headers.includes(h));
  if(missing.length)throw new Error(`Malformed CSV for ${source}: missing expected FIRMS columns ${missing.join(', ')}.`);
  if(lines.length===1)return [];
  return lines.slice(1).filter(Boolean).map((line,lineIndex)=>{
    const values=split(line);const row=Object.fromEntries(headers.map((h,i)=>[h,values[i]??'']));
    if(values.length!==headers.length)throw new Error(`Malformed CSV for ${source}: row ${lineIndex+2} has ${values.length} columns; expected ${headers.length}.`);
    const number=(...keys)=>{const value=keys.map(k=>row[k]).find(v=>v!==undefined&&v!=='');if(value===undefined)return undefined;const n=Number(value);return Number.isFinite(n)?n:undefined;};
    const latitude=number('latitude'),longitude=number('longitude');if(latitude===undefined||longitude===undefined)throw new Error(`Malformed CSV for ${source}: row ${lineIndex+2} has invalid coordinates.`);
    return {latitude,longitude,acq_date:row.acq_date||undefined,acq_time:row.acq_time||undefined,satellite:row.satellite||undefined,source,instrument:row.instrument||undefined,confidence:row.confidence||undefined,bright_ti4:number('bright_ti4'),bright_ti5:number('bright_ti5'),frp:number('frp'),daynight:row.daynight||undefined};
  }).filter(Boolean);
}

export function createHandler({fetchImpl=fetch, env=process.env, logger=console}={}) {
  const vegetationHandler=createVegetationHandler({fetchImpl,env,logger});
  return async (req,res)=>{
    res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');
    if(req.method==='GET'&&req.url?.startsWith('/api/vegetation')){await vegetationHandler(req,res);return;}
    if(req.method==='GET'&&req.url?.startsWith('/api/terrain')){try{const locations=new URL(req.url,'http://localhost').searchParams.get('locations')||'';const points=locations.split('|');if(points.length!==9||points.some(point=>{const [lat,lon]=point.split(',').map(Number);return !Number.isFinite(lat)||!Number.isFinite(lon)||lat < -90||lat>90||lon < -180||lon>180;})){res.writeHead(400);res.end(JSON.stringify({error:'Terrain proxy requires nine valid latitude,longitude samples.'}));return;}await paceTerrainRequest();const upstream=new URL('https://api.opentopodata.org/v1/srtm30m');upstream.searchParams.set('locations',locations);const response=await fetch(upstream,{signal:AbortSignal.timeout(20000)});const body=await response.text();if(!response.ok){res.writeHead(response.status);res.end(JSON.stringify({error:response.status===429?'Open Topo Data rate limit reached.':`Open Topo Data returned HTTP ${response.status}.`}));return;}res.writeHead(200);res.end(body);}catch(error){res.writeHead(error.status||502);res.end(JSON.stringify({error:error.message||'Open Topo Data request failed.'}));}return;}
    if(req.method!=='GET'||!req.url?.startsWith('/api/firms')){res.writeHead(404);res.end(JSON.stringify({error:'Not found'}));return;}
    const key=env.NASA_FIRMS_MAP_KEY;
    if(!key){res.writeHead(503);res.end(JSON.stringify({error:'NASA FIRMS MAP_KEY is not configured. Copy .env.example to .env and add your key.'}));return;}
    const range=Number(new URL(req.url,'http://localhost').searchParams.get('days')||env.NASA_FIRMS_DAY_RANGE||1);
    if(!Number.isInteger(range)||range<1||range>5){res.writeHead(400);res.end(JSON.stringify({error:'Observation period must be between 1 and 5 days.'}));return;}
    const bbox=env.NASA_FIRMS_BBOX||'76.35,11.05,77.05,11.65';
    if(!/^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/.test(bbox)){res.writeHead(500);res.end(JSON.stringify({error:'NASA_FIRMS_BBOX must be west,south,east,north.'}));return;}
    try {
      const results=await Promise.allSettled(SOURCES.map(async source=>{
        const url=`https://firms.modaps.eosdis.nasa.gov/api/area/csv/${encodeURIComponent(key)}/${source}/${bbox}/${range}`;
        let response,text='',contentType='unknown',header='',parsedRows=0;
        try {
          response=await fetchImpl(url,{signal:AbortSignal.timeout(20000)});contentType=response.headers?.get?.('content-type')||'unknown';text=await response.text();header=text.trim().split(/\r?\n/,1)[0]||'';
          if(!response.ok)throw Object.assign(new Error(`NASA FIRMS returned HTTP ${response.status} for ${source}.`),{status:response.status===401||response.status===403?502:response.status});
          if(/^\s*(invalid|error|unauthorized|forbidden)/i.test(text))throw Object.assign(new Error(`NASA FIRMS returned an error body for ${source}; check MAP_KEY and request limits.`),{status:502});
          const detections=parseCsv(text,source,contentType);parsedRows=detections.length;
          logger.info?.('[FIRMS source diagnostic]',JSON.stringify({source,httpStatus:response.status,contentType,bodyLength:text.length,csvHeader:header,parsedRows,empty:parsedRows===0,error:false}));
          return {source,detections};
        } catch(error) {
          logger.error?.('[FIRMS source diagnostic]',JSON.stringify({source,httpStatus:response?.status??null,contentType,bodyLength:text.length,csvHeader:header,parsedRows,empty:false,error:true,errorMessage:error.message}));
          throw error;
        }
      }));
      const failures=results.filter(r=>r.status==='rejected');
      if(failures.length){const first=failures[0].reason;res.writeHead(first.status||502);res.end(JSON.stringify({error:`NASA FIRMS source retrieval failed: ${first.message}`,sources:SOURCES}));return;}
      const detections=results.flatMap(r=>r.value.detections);res.writeHead(200);res.end(JSON.stringify({detections,retrievedAt:new Date().toISOString(),dayRange:range,sources:SOURCES}));
    }catch(error){const status=error.status||502;res.writeHead(status);res.end(JSON.stringify({error:error.message||'NASA FIRMS request failed.'}));}
  };
}
if(process.argv[1]===fileURLToPath(import.meta.url)){const server=createServer(createHandler());const port=Number(process.env.PORT||3001);server.listen(port,()=>console.log(`FIRMS proxy listening on http://localhost:${port}`));}
