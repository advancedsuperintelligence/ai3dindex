// node refinery/retrieval-test.mjs [path to public directory]. Offline retrieval suite, no D1 binding.
import fs from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const root = process.argv[2] || fileURLToPath(new URL('../public/', import.meta.url))
const read = p => fs.readFileSync(resolve(root, p), 'utf8')
const workerSrc = read('_worker.js')
const {default: worker} = await import('data:text/javascript;base64,' + Buffer.from(workerSrc).toString('base64'))
const env = {ASSETS: {fetch: req => new Response(read(new URL(req.url).pathname.slice(1)))}}
const net = []
globalThis.fetch = async url => {
  net.push(String(url))
  throw Error('offline')
}

let passed = 0
let failed = 0
const failures = []

function check(ok, label, detail = '') {
  if (ok) {
    passed++
  } else {
    failed++
    const msg = detail ? `${label} :: ${ typeof detail === 'string' ? detail : JSON.stringify(detail) }` : label
    failures.push(msg)
    console.log('FAIL', msg)
  }
}

async function httpSearch(params) {
  const r = await worker.fetch(new Request('https://local.test/api/search?' + new URLSearchParams(params)), env)
  const text = await r.text()
  check(r.ok, `HTTP 200 for ${JSON.stringify(params)}`, {status: r.status, body: text.slice(0, 80)})
  return JSON.parse(text)
}

async function mcpRpc(rpcBody) {
  const r = await worker.fetch(new Request('https://local.test/mcp', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: typeof rpcBody === 'string' ? rpcBody : JSON.stringify(rpcBody)
  }), env)
  return {status: r.status, json: await r.json()}
}

async function mcpTool(name, args) {
  const {status, json} = await mcpRpc({jsonrpc: '2.0', id: 1, method: 'tools/call', params: {name, arguments: args}})
  check(status === 200 && !json.error, `MCP tool ${name} ok`, json.error || status)
  return JSON.parse(json.result.content[0].text)
}

const t0 = performance.now()

for (const scope of ['minimal', 'standard']) {
  // 1. Weak context: generic format, runtime, or category overlap alone must not win; specific + generic must still win
  const weakCodeNeg = ['three.js esm', 'webgl2 glb', 'quantumllama three.js', 'subaquatic tapestry glb', 'vfx shaders giraffoid']
  const weakCodePos = [
    ['rapier wasm', 'rapier3d-wasm'],
    ['hinge pivot three.js', 'micro-hinge-pivot'],
    ['glb optimization', 'gltf-transform-optimizer'],
    ['three.js webgpu', 'three-webgpu-tsl-core'],
    ['babylon.js', 'babylonjs-v9-webgpu-havok-engine'],
    ['playcanvas', 'playcanvas-v2-webgpu-splat-engine'],
    ['ktx2', 'gltf-transform-optimizer']
  ]
  const wcNegRes = await httpSearch({scope, engine: 'three', code: weakCodeNeg.join(',')})
  const wcPosRes = await httpSearch({scope, engine: 'three', code: weakCodePos.map(x => x[0]).join(',')})
  for (const q of weakCodeNeg) {
    const hits = wcNegRes.capabilities_by_intent?.[q]
    check(Array.isArray(hits) && hits.length === 0, `[${scope}] weak-context code miss '${q}'`, hits?.map(h => h.id))
  }
  for (const [q, wantId] of weakCodePos) {
    const hits = wcPosRes.capabilities_by_intent?.[q] || []
    check(hits[0]?.id === wantId, `[${scope}] weak-context code positive '${q}' -> ${wantId}`, hits.map(h => h.id))
  }

  const weakAssetNeg = ['realistic glb', 'wet hdri', 'pbr texture', 'stylized model']
  const weakAssetPos = [
    ['wet cobblestone texture', 'pbr'],
    ['sunset sky hdri', 'hdri'],
    ['wooden chair gltf', 'model']
  ]
  const waRes = await httpSearch({
    scope,
    assets: [...weakAssetNeg, ...weakAssetPos.map(x => x[0])].join(',')
  })
  for (const q of weakAssetNeg) {
    const hits = waRes.assets_by_query?.[q]
    check(Array.isArray(hits) && hits.length === 0, `[${scope}] weak-context asset miss '${q}'`, hits?.map(h => h.id))
  }
  for (const [q, wantKind] of weakAssetPos) {
    const hits = waRes.assets_by_query?.[q] || []
    const okType = wantKind === 'model' ? ['glb', 'gltf'].includes(hits[0]?.type) : hits[0]?.type === wantKind
    check(hits.length > 0 && okType, `[${scope}] weak-context asset positive '${q}' -> ${wantKind}`, hits.map(h => `${h.id}:${h.type}`))
  }

  // 2. Wrong subject + matching modifier (negative) vs unknown modifier + valid subject (positive, do not discard alternatives)
  const modAssetNeg = ['matte unicorn', 'handcrafted spaceship', 'brass manticore', 'wooden pegasus', 'wet chimera', 'ergonomic spaceship']
  const modAssetPos = ['matte ferrari', 'handcrafted ferrari', 'monogrammed armchair', 'translucent supercar', 'wet stegosaurus', 'ferrari spider', 'pot with lid', 'brown leather']
  const maNegRes = await httpSearch({scope, assets: modAssetNeg.join(',')})
  const maRes = await httpSearch({scope, assets: modAssetPos.join(',')})
  for (const q of modAssetNeg) {
    const hits = maNegRes.assets_by_query?.[q]
    check(Array.isArray(hits) && hits.length === 0, `[${scope}] wrong-subject+modifier miss '${q}'`, hits?.map(h => h.id))
  }
  const mfHits = maRes.assets_by_query?.['matte ferrari'] || []
  check(
    mfHits[0]?.id === 'three-ferrari' && !mfHits.some(h => h.id === 'ph-pbr-brown_leather'),
    `[${scope}] 'matte ferrari' keeps three-ferrari and excludes modifier-only leather`,
    mfHits.map(h => h.id)
  )
  const hfHits = maRes.assets_by_query?.['handcrafted ferrari'] || []
  check(
    hfHits[0]?.id === 'three-ferrari' && !hfHits.some(h => h.id === 'ph-mdl-wicker_basket_02'),
    `[${scope}] 'handcrafted ferrari' keeps three-ferrari and excludes modifier-only basket`,
    hfHits.map(h => h.id)
  )
  const armHits = maRes.assets_by_query?.['monogrammed armchair'] || []
  check(
    armHits.length > 0 && ['glb', 'gltf'].includes(armHits[0].type) && /chair/i.test(armHits[0].title),
    `[${scope}] unknown modifier 'monogrammed armchair' preserves chair alternative`,
    armHits.map(h => h.id)
  )
  const tsHits = maRes.assets_by_query?.['translucent supercar'] || []
  check(
    tsHits[0]?.id === 'three-ferrari',
    `[${scope}] unknown modifier 'translucent supercar' preserves three-ferrari`,
    tsHits.map(h => h.id)
  )
  const wsHits = maRes.assets_by_query?.['wet stegosaurus'] || []
  check(
    wsHits[0]?.id === 'gobkit-stegosaurus',
    `[${scope}] surface modifier 'wet stegosaurus' preserves gobkit-stegosaurus`,
    wsHits.map(h => h.id)
  )
  const fsHits = maRes.assets_by_query?.['ferrari spider'] || []
  check(
    fsHits[0]?.id === 'three-ferrari' && fsHits[0]?.match_quality === 'fallback',
    `[${scope}] trailing unknown modifier 'ferrari spider' preserves three-ferrari as fallback`,
    fsHits.map(h => `${h.id}:${h.match_quality}`)
  )
  const plHits = maRes.assets_by_query?.['pot with lid'] || []
  check(
    plHits.length > 0 && /pot/i.test(plHits[0].title) && plHits[0]?.match_quality === 'fallback',
    `[${scope}] prepositional unknown modifier 'pot with lid' preserves pot model as fallback`,
    plHits.map(h => `${h.id}:${h.match_quality}`)
  )
  const blHits = maRes.assets_by_query?.['brown leather'] || []
  check(
    blHits[0]?.id === 'ph-pbr-brown_leather' && !blHits.some(h => /bark/i.test(h.id)),
    `[${scope}] 'brown leather' keeps leather PBR and excludes color-only bark`,
    blHits.map(h => h.id)
  )

  const mcRes = await httpSearch({
    scope,
    code: 'photorealistic teleporting aardvark,bespoke off-axis projection'
  })
  check(
    Array.isArray(mcRes.capabilities_by_intent?.['photorealistic teleporting aardvark']) &&
      mcRes.capabilities_by_intent['photorealistic teleporting aardvark'].length === 0,
    `[${scope}] wrong-subject code miss 'photorealistic teleporting aardvark'`,
    mcRes.capabilities_by_intent?.['photorealistic teleporting aardvark']?.map(h => h.id)
  )
  check(
    mcRes.capabilities_by_intent?.['bespoke off-axis projection']?.[0]?.id === 'three-headview',
    `[${scope}] unknown modifier code 'bespoke off-axis projection' preserves three-headview`,
    mcRes.capabilities_by_intent?.['bespoke off-axis projection']?.map(h => h.id)
  )

  // 3. Numeric noise vs valid numeric qualifiers
  const numNeg = ['2048', '1024', '4096', '1080', '2048 pbr', '4096 hdri']
  const numPos = ['ferrari 458', 'asphalt 2048 pbr', 'brass pot 01']
  const numRes = await httpSearch({
    scope,
    code: '2048,4096 three.js',
    assets: [...numNeg, ...numPos].join(',')
  })
  for (const cq of ['2048', '4096 three.js']) {
    const hits = numRes.capabilities_by_intent?.[cq]
    check(Array.isArray(hits) && hits.length === 0, `[${scope}] numeric-noise code miss '${cq}'`, hits?.map(h => h.id))
  }
  for (const aq of numNeg) {
    const hits = numRes.assets_by_query?.[aq]
    check(Array.isArray(hits) && hits.length === 0, `[${scope}] numeric-noise asset miss '${aq}'`, hits?.map(h => h.id))
  }
  check(numRes.assets_by_query?.['ferrari 458']?.[0]?.id === 'three-ferrari', `[${scope}] 'ferrari 458' positive`, numRes.assets_by_query?.['ferrari 458']?.map(h => h.id))
  check(numRes.assets_by_query?.['asphalt 2048 pbr']?.[0]?.type === 'pbr', `[${scope}] 'asphalt 2048 pbr' keeps asphalt PBR`, numRes.assets_by_query?.['asphalt 2048 pbr']?.map(h => h.id))
  check(numRes.assets_by_query?.['brass pot 01']?.[0]?.id === 'ph-mdl-brass_pot_01', `[${scope}] 'brass pot 01' exact numbered asset`, numRes.assets_by_query?.['brass pot 01']?.map(h => h.id))

  // 4. Real scientific identifier (4-char PDB IDs) vs invalid lookalikes
  const pdbRes = await httpSearch({
    scope,
    assets: '1crn,4hhb,101m,0abc,720p'
  })
  for (const pdbId of ['1crn', '4hhb', '101m']) {
    const hits = pdbRes.assets_by_query?.[pdbId] || []
    check(hits[0]?.id === `pdb-${pdbId}` && hits[0]?.type === 'pdb', `[${scope}] valid PDB identifier '${pdbId}'`, hits.map(h => h.id))
  }
  for (const badPdb of ['0abc', '720p']) {
    const hits = pdbRes.assets_by_query?.[badPdb]
    check(Array.isArray(hits) && hits.length === 0, `[${scope}] non-PDB lookalike '${badPdb}' rejected`, hits?.map(h => h.id))
  }

  // 5. Valid short assets & short/punctuated queries vs short internal-substring noise
  const shortRes = await httpSearch({
    scope,
    code: 'vr,ik,cad,rapier3d.',
    assets: 'pot,bed,car,wooden chair.,urn'
  })
  for (const cq of ['vr', 'ik', 'cad']) {
    const hits = shortRes.capabilities_by_intent?.[cq] || []
    check(hits.length > 0, `[${scope}] short code query '${cq}' preserved`, hits.map(h => h.id))
  }
  check(
    shortRes.capabilities_by_intent?.['rapier3d.']?.[0]?.id === 'rapier3d-wasm',
    `[${scope}] punctuated 'rapier3d.' matches rapier3d-wasm`,
    shortRes.capabilities_by_intent?.['rapier3d.']?.map(h => h.id)
  )
  for (const aq of ['pot', 'bed', 'car', 'wooden chair.']) {
    const hits = shortRes.assets_by_query?.[aq] || []
    check(
      hits.length > 0 && ['glb', 'gltf'].includes(hits[0].type),
      `[${scope}] short/punctuated object asset '${aq}' returns 3D model`,
      hits.map(h => `${h.id}:${h.type}`)
    )
  }
  check(
    Array.isArray(shortRes.assets_by_query?.['urn']) && shortRes.assets_by_query['urn'].length === 0,
    `[${scope}] short non-word substring 'urn' does not match burnt/turning`,
    shortRes.assets_by_query?.['urn']?.map(h => h.id)
  )

  // 6. Mixed batch + original per-intent keys + MCP parity
  const batchCode = ['Three.js WebGPU', 'quantumllama three.js', 'door hinge']
  const batchAssets = ['Rocketbox Female_Adult_07', '2048', '4hhb', 'matte unicorn', 'pot']
  const httpBatch = await httpSearch({
    scope,
    engine: 'three',
    code: batchCode.join(','),
    assets: batchAssets.join(',')
  })
  const mcpBatch = await mcpTool('search_3d_index', {
    scope,
    engine: 'three',
    code_queries: batchCode,
    asset_queries: batchAssets
  })

  check(
    JSON.stringify(Object.keys(httpBatch.capabilities_by_intent || {}).sort()) === JSON.stringify([...batchCode].sort()),
    `[${scope}] HTTP preserves exact original code per-intent keys`,
    Object.keys(httpBatch.capabilities_by_intent || {})
  )
  check(
    JSON.stringify(Object.keys(httpBatch.assets_by_query || {}).sort()) === JSON.stringify([...batchAssets].sort()),
    `[${scope}] HTTP preserves exact original asset per-intent keys`,
    Object.keys(httpBatch.assets_by_query || {})
  )
  for (const k of batchCode) {
    const hIds = (httpBatch.capabilities_by_intent?.[k] || []).map(x => x.id)
    const mIds = (mcpBatch.capabilities_by_intent?.[k] || []).map(x => x.id)
    check(JSON.stringify(hIds) === JSON.stringify(mIds), `[${scope}] HTTP vs MCP code parity for '${k}'`, {hIds, mIds})
  }
  for (const k of batchAssets) {
    const hIds = (httpBatch.assets_by_query?.[k] || []).map(x => x.id)
    const mIds = (mcpBatch.assets_by_query?.[k] || []).map(x => x.id)
    check(JSON.stringify(hIds) === JSON.stringify(mIds), `[${scope}] HTTP vs MCP asset parity for '${k}'`, {hIds, mIds})
  }
  check(
    JSON.stringify(httpBatch.suggested_importmap || null) === JSON.stringify(mcpBatch.suggested_importmap || null) &&
      JSON.stringify(httpBatch.seam_warnings || null) === JSON.stringify(mcpBatch.seam_warnings || null),
    `[${scope}] HTTP vs MCP importmap & seam_warnings parity`
  )
}

// 7. Engine filter check (python_cli boosted for engine=python vs penalized for engine=three)
const pyCad = await httpSearch({scope: 'standard', engine: 'python', code: 'build123d python cad', limit: '3'})
const threeCad = await httpSearch({scope: 'standard', engine: 'three', code: 'manifold cad', limit: '3'})
check(
  (pyCad.capabilities_by_intent?.['build123d python cad'] || []).some(h => h.compat?.runtime === 'python_cli'),
  'engine=python preserves python_cli CAD capability',
  (pyCad.capabilities_by_intent?.['build123d python cad'] || []).map(h => h.id)
)
check(
  threeCad.capabilities_by_intent?.['manifold cad']?.[0]?.id === 'manifold-3d-watertight-wasm-cad',
  'engine=three ranks browser WASM manifold first',
  (threeCad.capabilities_by_intent?.['manifold cad'] || []).map(h => h.id)
)

// 8. Error separation vs genuine misses (broken static index must return explicit error, not HTTP 200 with [])
const badParse = await mcpRpc('{broken json')
check(badParse.status === 400 && badParse.json?.error?.code === -32700, 'MCP malformed JSON returns -32700 error', badParse)
const badTool = await mcpRpc({jsonrpc: '2.0', id: 2, method: 'tools/call', params: {name: 'no_such_tool', arguments: {}}})
check(Boolean(badTool.json?.error), 'MCP unknown tool returns JSON-RPC error separately from []', badTool)

const {default: freshWorker} = await import('data:text/javascript;base64,' + Buffer.from(workerSrc + '\n//fresh_error_check').toString('base64'))
const brokenEnv = {ASSETS: {fetch: () => new Response('disk error', {status: 500})}}
const brokenHttp = await freshWorker.fetch(new Request('https://local.test/api/search?code=rapier'), brokenEnv)
const brokenBody = await brokenHttp.json().catch(() => ({}))
check(
  brokenHttp.status >= 500 && Boolean(brokenBody.error),
  'Broken static catalog returns HTTP 5xx error instead of fake 200 [] miss',
  {status: brokenHttp.status, body: brokenBody}
)
const brokenMcpRes = await freshWorker.fetch(new Request('https://local.test/mcp', {
  method: 'POST',
  headers: {'Content-Type': 'application/json'},
  body: JSON.stringify({jsonrpc: '2.0', id: 3, method: 'tools/call', params: {name: 'search_3d_index', arguments: {code_queries: ['rapier']}}})
}), brokenEnv)
const brokenMcpJson = await brokenMcpRes.json().catch(() => ({}))
check(
  Boolean(brokenMcpJson.error) && brokenMcpJson.error.code !== -32700,
  'Broken static catalog in MCP returns execution error (not -32700 parse error and not fake [])',
  brokenMcpJson
)

check(net.length === 0, 'Zero external network calls during offline retrieval suite', net)

console.log({
  total_checks: passed + failed,
  passed,
  failed,
  net_calls: net.length,
  elapsed_ms: Math.round(performance.now() - t0)
})
process.exitCode = failed ? 1 : 0
