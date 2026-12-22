// node refinery/l002-test.mjs [path to public directory] [optional worker js path]. Offline, no D1 binding.
import fs from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const root = process.argv[2] || fileURLToPath(new URL('../public/', import.meta.url))
const workerPath = process.argv[3] ? resolve(process.argv[3]) : resolve(root, '_worker.js')
const read = p => fs.readFileSync(resolve(root, p), 'utf8')
const workerSrc = fs.readFileSync(workerPath, 'utf8')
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
    const msg = detail ? `${label} :: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : label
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

async function mcpTool(name, args) {
  const r = await worker.fetch(new Request('https://local.test/mcp', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({jsonrpc: '2.0', id: 1, method: 'tools/call', params: {name, arguments: args}})
  }), env)
  const json = await r.json()
  check(r.status === 200 && !json.error, `MCP tool ${name} ok`, json.error || r.status)
  return JSON.parse(json.result.content[0].text)
}

function median(nums) {
  const sorted = [...nums].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

const t0 = performance.now()

for (const scope of ['minimal', 'standard', 'ambitious']) {
  // 1. Unsupported named rigged characters / creatures / vehicles (must return []) vs supported humans & concrete objects
  const namedAssetNeg = [
    'rigged batman vigilante character',
    'ezio auditore hooded assassin human',
    'aloy Nora tribal female archer',
    'sephiroth winged swordsman villain',
    'halo spartan super soldier',
    'charizard winged fire dragon creature',
    'uss enterprise starfleet cruiser spacecraft'
  ]
  const supportedAssetPos = [
    ['casual standing adult woman', h => h.rigged || /michelle|female/i.test(h.id)],
    ['rigged human character', h => h.rigged === true || /michelle|soldier/i.test(h.id)],
    ['armored military soldier', h => h.id === 'three-soldier'],
    ['Rocketbox Female_Adult_07', h => h.match_quality === 'fallback' || h.style === 'realistic'],
    ['weatherproof wooden armchair', h => ['glb', 'gltf'].includes(h.type) && /chair/i.test(h.title)],
    ['crimson ferrari supercar', h => h.id === 'three-ferrari']
  ]

  const negAssetRes = await httpSearch({scope, assets: namedAssetNeg.join(',')})
  for (const q of namedAssetNeg) {
    const hits = negAssetRes.assets_by_query?.[q]
    check(Array.isArray(hits) && hits.length === 0, `[${scope}] unsupported named subject miss '${q}'`, hits?.map(h => h.id))
  }

  const posAssetRes = await httpSearch({scope, assets: supportedAssetPos.map(x => x[0]).join(',')})
  for (const [q, pred] of supportedAssetPos) {
    const hits = posAssetRes.assets_by_query?.[q] || []
    check(hits.length > 0 && pred(hits[0]), `[${scope}] supported asset query '${q}'`, hits.map(h => `${h.id}:${h.type}:${h.match_quality || 'exact'}`))
  }

  // 2. Non-3D hardware license dongles & OS camera entitlements (must return []) vs real molecular & 3D camera capabilities
  const non3dCodeNeg = [
    'usb hardware license dongle verification',
    'proprietary dongle license activation key check',
    'ios macos camera usage entitlement plist',
    'android os camera permission manifest',
    'postgres database migration foreign key schema',
    'jwt bearer token refresh cookie middleware'
  ]
  const negCodeRes = await httpSearch({scope, engine: 'three', code: non3dCodeNeg.join(',')})
  for (const q of non3dCodeNeg) {
    const hits = negCodeRes.capabilities_by_intent?.[q]
    check(Array.isArray(hits) && hits.length === 0, `[${scope}] non-3D long code query miss '${q}'`, hits?.map(h => h.id))
  }

  const posCodeChecks = [
    ['3dmol protein ribbon molecular viewer', ids => ids[0] === '3dmol-js-molecular-webgl'],
    ['prevent camera clipping through walls', ids => ids[0] === 'micro-auto-hero-camera-framing' || ids.includes('micro-camera-visibility')],
    ['auto framing hero camera bounds', ids => ids[0] === 'micro-auto-hero-camera-framing'],
    ['three point key fill rim lighting', ids => ids[0] === 'micro-cinematic-3point-lighting']
  ]
  const posCodeRes = await httpSearch({scope, engine: 'three', code: posCodeChecks.map(x => x[0]).join(',')})
  for (const [q, pred] of posCodeChecks) {
    const hits = posCodeRes.capabilities_by_intent?.[q] || []
    const ids = hits.map(h => h.id)
    check(ids.length > 0 && pred(ids), `[${scope}] positive 3D capability '${q}'`, ids)
  }

  // 3. Marine buoyancy / sea-state queries must resolve buoyancy/ocean solvers and exclude bottle-sea glass refraction
  const marineQueries = [
    'offshore workboat buoyancy in rough sea',
    'tugboat hull buoyancy sea waves',
    'fishing boat buoyancy open sea'
  ]
  const glassQueries = [
    'glass bottle ocean refraction study',
    'drinkware glass dispersion transmission'
  ]
  const marineRes = await httpSearch({scope, engine: 'three', code: [...marineQueries, ...glassQueries].join(',')})
  for (const q of marineQueries) {
    const ids = (marineRes.capabilities_by_intent?.[q] || []).map(h => h.id)
    const hasMarine = ids.some(id => id === 'blueprint-archimedes-buoyancy-triplanar' || id === 'ai3d-kit-gerstner-ocean')
    const hasBottle = ids.some(id => id.includes('bottle-sea'))
    check(hasMarine && !hasBottle, `[${scope}] marine buoyancy '${q}' finds buoyancy/ocean without bottle-sea`, ids)
  }
  for (const q of glassQueries) {
    const ids = (marineRes.capabilities_by_intent?.[q] || []).map(h => h.id)
    check(ids[0] === 'bottle-sea-glass-refraction-study', `[${scope}] glass refraction '${q}' still resolves bottle-sea study`, ids)
  }
}

// 4. MCP parity on long-query negatives & positives
const mcpCode = ['usb hardware license dongle verification', 'ios macos camera usage entitlement plist', 'offshore workboat buoyancy in rough sea']
const mcpAssets = ['rigged batman vigilante character', 'aloy Nora tribal female archer', 'casual standing adult woman']
const httpParity = await httpSearch({scope: 'standard', engine: 'three', code: mcpCode.join(','), assets: mcpAssets.join(',')})
const mcpParity = await mcpTool('search_3d_index', {scope: 'standard', engine: 'three', code_queries: mcpCode, asset_queries: mcpAssets})

for (const q of mcpCode) {
  const hIds = (httpParity.capabilities_by_intent?.[q] || []).map(x => x.id)
  const mIds = (mcpParity.capabilities_by_intent?.[q] || []).map(x => x.id)
  check(JSON.stringify(hIds) === JSON.stringify(mIds), `MCP code parity '${q}'`, {hIds, mIds})
}
for (const q of mcpAssets) {
  const hIds = (httpParity.assets_by_query?.[q] || []).map(x => x.id)
  const mIds = (mcpParity.assets_by_query?.[q] || []).map(x => x.id)
  check(JSON.stringify(hIds) === JSON.stringify(mIds), `MCP asset parity '${q}'`, {hIds, mIds})
}

// 5. Warm 4-asset batch latency measurement (51 runs after 10 warmup iterations)
const benchQuery = 'wet asphalt,realistic female human,supercar,night city hdri'
const timings = {}
for (const scope of ['standard', 'ambitious']) {
  const reqUrl = 'https://local.test/api/search?' + new URLSearchParams({scope, assets: benchQuery})
  for (let i = 0; i < 10; i++) {
    const r = await worker.fetch(new Request(reqUrl), env)
    await r.text()
  }
  const samplesWall = []
  const samplesCompute = []
  for (let i = 0; i < 51; i++) {
    const s0 = performance.now()
    const r = await worker.fetch(new Request(reqUrl), env)
    const body = JSON.parse(await r.text())
    samplesWall.push(performance.now() - s0)
    samplesCompute.push(body.timing_ms?.compute_ms ?? body.resolved_ms)
  }
  timings[scope] = {
    wall_median_ms: Math.round(median(samplesWall) * 100) / 100,
    wall_p95_ms: Math.round([...samplesWall].sort((a, b) => a - b)[Math.floor(51 * 0.95)] * 100) / 100,
    compute_median_ms: Math.round(median(samplesCompute) * 100) / 100
  }
}

check(net.length === 0, 'Zero external network calls during L002 offline suite', net)

console.log({
  worker: workerPath,
  total_checks: passed + failed,
  passed,
  failed,
  net_calls: net.length,
  warm_4asset_batch_ms: timings,
  elapsed_ms: Math.round(performance.now() - t0)
})
process.exitCode = failed ? 1 : 0
