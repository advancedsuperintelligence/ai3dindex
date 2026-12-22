// node refinery/rank-test.mjs [path to public directory]. Offline, no D1 binding.
import fs from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=process.argv[2] || fileURLToPath(new URL('../public/',import.meta.url))
const read=p=>fs.readFileSync(resolve(root,p),'utf8')
const {default:worker}=await import('data:text/javascript;base64,'+Buffer.from(read('_worker.js')).toString('base64'))
const env={ASSETS:{fetch:req=>new Response(read(new URL(req.url).pathname.slice(1)))}}
const net=[]
globalThis.fetch=async url=>{net.push(String(url));throw Error('offline')}
let errors=0,total=0,top1=0,top3=0,expected=0,bytes=0,unwanted=0,empty=0,duplicates=0
function check(ok,...info){if(!ok){errors++;console.log('FAIL',...info)}}
async function search(params){
 const r=await worker.fetch(new Request('https://local.test/api/search?'+new URLSearchParams(params)),env)
 const s=await r.text();bytes+=Buffer.byteLength(s)
 check(r.ok,r.status,s.slice(0,60));return JSON.parse(s)
}
const cases=[
['three-headview','three-headview|head tracking|head coupled display|off-axis projection|positional parallax|monitor as window|off axis head tracked perspective|threehead'],
['micro-camera-visibility','camera obstruction|camera collision|blocked camera|occluded subject'],
['micro-auto-hero-camera-framing','camera clearance|camera framing'],
['micro-world-label-size','readable labels|screen space typography|label size|pixel sizing'],
['micro-adaptive-budget','mobile performance|adaptive resolution|frame budget|dynamic pixel ratio|adaptive geometry'],
['micro-retarget-clip','retarget animation|skeleton retargeting|motion retargeting|retargetclip'],
['micro-hinge-pivot','articulated joints|mechanical pivot|hinge pivot|door hinge'],
['pmndrs-webxr-hands-passthrough','webxr|webxr hands|hand tracking|webxr passthrough'],
['rapier3d-wasm','rapier physics|rapier3d|rapier|raycast vehicle suspension'],
['micro-wet-asphalt-puddle-shader','wet asphalt|puddles|wet night streets|wet street|pavement reflections|wet asphalt reflections'],
['micro-procedural-neon-architecture','neon architecture|cyberpunk street|neon city|procedural detail variation'],
['api-realistic-female-human-rigged-glb','rocketbox|realistic female human|rigged woman|female human|realistic female'],
['gltf-transform-optimizer','glb conversion|glb optimization|gltf transform'],
['blueprint-spatial-grounding','physical scale|box3 grounding|unit calibration'],
['three-webgpu-tsl-core','webgpu|three.js webgpu|three webgpu'],
['api-polyhaven','poly haven|polyhaven'],
['micro-cinematic-3point-lighting','cinematic lighting|face lighting|cinematic composition'],
['recipe-supercar-clearcoat-neon-hdri','supercar clearcoat neon hdri|supercar clearcoat|supercar'],
['bottle-sea-glass-refraction-study','glass refraction|drinkware|ocean in glass'],
['pmndrs-drei-vanilla-esm','contact shadows|drei vanilla'],
['manifold-3d-watertight-wasm-cad','manifold csg|manifold'],
['ez-tree-esm','procedural trees|ez-tree'],
['ai3d-kit-volumetric-clouds','volumetric clouds'],
['mkkellogg-gaussian-splats-3d','gaussian splats'],
['maplibre-deckgl-openfreemap-3d-buildings','maplibre'],
['three-gpu-pathtracer-pbr','three gpu pathtracer'],
['api-rcsb-pdb-pubchem-3d-molecules','rcsb pdb'],
['three-ferrari','supercar|ferrari|ferrari 458','assets'],
['three-michelle','stylized michelle|michelle','assets'],
['ph-hdri-shanghai_bund','neon night hdri|shanghai bund','assets'],
[':pbr','wet asphalt|wet cobblestone|oak wood floor texture|asphalt material|asphalt pbr|wood floor texture|asphalt texture','assets'],
[':hdri','sunset hdri|night hdri|sky hdri','assets'],
['!','red panda|xyzzyquux|07|999999','assets'],
['!','xyzzyquux'],
['?','Rocketbox Female_Adult_07|rocketbox female adult 07|rocketbox female adult 03|realistic female human|realistic adult woman','assets']
]
const start=performance.now()
for(const [want,list,kind='code'] of cases){
 const x=await search({[kind]:list.replaceAll('|',','),scope:'ambitious',engine:'three'})
 for(const q of list.split('|')){
  total++
  const hits=(kind==='code'?x.capabilities_by_intent:x.assets_by_query)?.[q]||[]
  const ids=hits.map(h=>h.id)
  if(ids.length!==new Set(ids).size) duplicates++
  if(want==='!'){check(!hits.length,q,ids);continue}
  if(!hits.length)empty++
  if(want==='?'){check(hits.length&&hits.every(h=>h.match_quality==='fallback'||h.style==='realistic'),q,ids)}
  else {
   expected++
   const rank=hits.findIndex(h=>h.id===want||':'+h.type===want)
   if(rank===0)top1++
   if(rank>=0&&rank<3)top3++
   check(rank===0,q,ids)
  }
  if((q.toLowerCase().includes('rocketbox')&&ids.some(id=>/rock_|chandelier|barrel|table_|chick/i.test(id)))||(/wet night streets|wet asphalt/.test(q)&&ids.some(id=>/bottle|wetfloorsign/i.test(id))))unwanted++
 }
}
check(!duplicates&&!unwanted&&!empty,'duplicates, unwanted or missing',duplicates,unwanted,empty)
for(const [cat,q] of Object.entries({characters_ai_and_nav:'rocketbox',crowds_characters_and_ik:'rocketbox',engines_and_compilers:'webgpu',procedural_worlds_and_nature:'trees',cad_robotics_and_fabrication:'manifold',physics_and_destruction:'rapier',vfx_shaders_and_audio:'puddles',splats_and_pathtracing:'gaussian',geospatial_and_science:'maplibre',xr_ui_and_multiplayer:'webxr',cc0_assets_and_feeds:'polyhaven',guardrails_and_contracts:'grounding'})){
 const x=await search({category:cat,code:q});check(x.capabilities_by_intent?.[q]?.length,cat)
}
const sizes=[]
for(const scope of ['minimal','standard','ambitious']){
 const x=await search({scope,assets:'supercar,realistic female human,wet asphalt,neon night hdri',code:'realistic female human,supercar clearcoat neon hdri,wet night streets'})
 const f=x.assets_by_query.supercar[0]
 check(f.spdx===null&&f.usage==='demo'&&f.draco_required&&x.seam_warnings.some(v=>v.includes('draco')),scope,'asset contract')
 check(x.assets_by_query['realistic female human'][0].match_quality==='fallback',scope,'style')
 sizes.push(JSON.stringify(x).length)
}
check(sizes[0]<sizes[1]&&sizes[1]<sizes[2]&&sizes[0]<7500,'payload',sizes)
check(!net.length,'external requests',net)
async function mcp(name,args){
 const response=await worker.fetch(new Request('https://local.test/mcp',{method:'POST',body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}})}),env)
 return JSON.parse((await response.json()).result.content[0].text)
}
const h=await mcp('search_3d_index',{code_queries:['head tracking'],scope:'minimal'})
check(h.capabilities_by_intent['head tracking'][0].id==='three-headview'&&!h.suggested_importmap?.imports?.['three-headview'],'HeadView installation')
for(const query of ['supercar','wet asphalt']){
 const hits=(await mcp('query_verified_cc0_asset',{query})).assets_by_query[query]
 check(hits.every(x=>x.spdx==='CC0-1.0')&&(query!=='wet asphalt'||hits.length),'CC0 filter',query)
}
check(!net.length,'MCP network calls',net)
console.log({total,top1,top3,expected,errors,unwanted,empty,duplicates,sizes,bytes,elapsed_ms:Math.round(performance.now()-start)})
process.exitCode=errors?1:0
