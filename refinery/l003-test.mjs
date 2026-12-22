// node refinery/l003-test.mjs [path to public directory] [optional worker js path]. Offline, no D1 binding.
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

// 1. Distinguish WebGPU renderer.init() from actual WASM initialization (GET & MCP, positive & negative)
{
  const wgpuHttp = await httpSearch({scope: 'standard', engine: 'three', code: 'three.js webgpu'})
  const wgpuMcp = await mcpTool('search_3d_index', {scope: 'standard', engine: 'three', code_queries: ['three.js webgpu']})
  for (const [tag, res] of [['GET', wgpuHttp], ['MCP', wgpuMcp]]) {
    const top = res.capabilities_by_intent?.['three.js webgpu']?.[0]
    const seams = res.seam_warnings || []
    check(top?.id === 'three-webgpu-tsl-core' && top?.compat?.init !== 'async_wasm', `[${tag}] WebGPU renderer.init() is NOT misclassified as async_wasm`, top?.compat)
    check(!seams.some(w => /async_wasm_init/i.test(w)), `[${tag}] WebGPU query emits no false async_wasm_init seam warning`, seams)
  }

  const wasmHttp = await httpSearch({scope: 'standard', engine: 'three', code: 'rapier physics'})
  const wasmMcp = await mcpTool('search_3d_index', {scope: 'standard', engine: 'three', code_queries: ['rapier physics']})
  for (const [tag, res] of [['GET', wasmHttp], ['MCP', wasmMcp]]) {
    const top = res.capabilities_by_intent?.['rapier physics']?.[0]
    const seams = res.seam_warnings || []
    check(top?.id === 'rapier3d-wasm' && top?.compat?.init === 'async_wasm', `[${tag}] Real WASM physics preserves compat.init === 'async_wasm'`, top?.compat)
    check(seams.some(w => /async_wasm_init/i.test(w) && /rapier3d-wasm/i.test(w)), `[${tag}] Real WASM physics emits async_wasm_init warning`, seams)
  }
}

// 2. Python CLI in browser HTML importmap requests vs browser WASM CAD & engine=python (GET & MCP)
{
  const pyInBrowserHttp = await httpSearch({scope: 'standard', engine: 'three', code: 'build123d step cad'})
  const pyInBrowserMcp = await mcpTool('search_3d_index', {scope: 'standard', engine: 'three', code_queries: ['build123d step cad']})
  for (const [tag, res] of [['GET', pyInBrowserHttp], ['MCP', pyInBrowserMcp]]) {
    const hits = res.capabilities_by_intent?.['build123d step cad'] || []
    const seams = res.seam_warnings || []
    check(hits[0]?.id === 'build123d-python-brep-step-cad', `[${tag}] Explicit build123d query still finds build123d`, hits.map(h => h.id))
    check(
      seams.some(w => /python_cli/i.test(w) && /(manifold|replicad|wasm)/i.test(w)),
      `[${tag}] Python CLI in engine=three browser HTML request explains condition and names WASM CAD substitute`,
      seams
    )
  }

  const pyEngineHttp = await httpSearch({scope: 'standard', engine: 'python', code: 'build123d step cad'})
  const pyEngineMcp = await mcpTool('search_3d_index', {scope: 'standard', engine: 'python', code_queries: ['build123d step cad']})
  for (const [tag, res] of [['GET', pyEngineHttp], ['MCP', pyEngineMcp]]) {
    const seams = res.seam_warnings || []
    check(!seams.some(w => /python_cli|runtime_mismatch/i.test(w)), `[${tag}] engine=python does NOT warn against python_cli`, seams)
  }

  // Lower-ranked alternative must not impose mandatory runtime/axis warnings onto clean browser ESM top choice
  const cleanCadHttp = await httpSearch({scope: 'ambitious', engine: 'three', code: 'boolean csg solid geometry'})
  const cleanCadHits = cleanCadHttp.capabilities_by_intent?.['boolean csg solid geometry'] || []
  check(cleanCadHits[0]?.compat?.runtime === 'browser_esm', 'Clean browser CSG top choice is browser_esm', cleanCadHits.map(h => h.id))
  check(
    !(cleanCadHttp.seam_warnings || []).some(w => /python_cli/i.test(w) && !w.toLowerCase().includes('optional')),
    'Clean browser CSG top choice receives no mandatory python_cli warning from lower-ranked entries',
    cleanCadHttp.seam_warnings
  )
}

// 3. Depth-dependent SSAO with Gaussian splats when depth output is missing/unverified + retain WebGPU vs legacy composer conflict + preserve Draco/demo cautions
{
  const splatAoHttp = await httpSearch({scope: 'standard', engine: 'three', code: 'gaussian splats,n8ao ssao'})
  const splatAoMcp = await mcpTool('compose_3d_stack', {engine: 'three', intents: ['gaussian splats', 'n8ao ssao']})
  for (const [tag, res] of [['GET', splatAoHttp], ['MCP', splatAoMcp]]) {
    const seams = res.seam_warnings || []
    check(
      seams.some(w => /splat/i.test(w) && /(ssao|depth)/i.test(w) && /(depth|bloom|tonemap|spark|mesh)/i.test(w)),
      `[${tag}] Gaussian splat + SSAO warns on missing/unverified splat depth buffer with condition & remedy`,
      seams
    )
  }

  const meshAoHttp = await httpSearch({scope: 'standard', engine: 'three', code: 'procedural trees,n8ao ssao'})
  check(
    !(meshAoHttp.seam_warnings || []).some(w => /splat/i.test(w)),
    '[GET] Standard mesh + SSAO does NOT emit splat depth warning',
    meshAoHttp.seam_warnings
  )

  const wgpuComposerHttp = await httpSearch({scope: 'standard', engine: 'three', code: 'three.js webgpu,n8ao ssao'})
  const wgpuComposerMcp = await mcpTool('compose_3d_stack', {engine: 'three', intents: ['three.js webgpu', 'n8ao ssao']})
  for (const [tag, res] of [['GET', wgpuComposerHttp], ['MCP', wgpuComposerMcp]]) {
    check(
      (res.seam_warnings || []).some(w => /webgl2_vs_webgpu/i.test(w)),
      `[${tag}] Retains WebGPU vs legacy WebGL2 EffectComposer conflict warning`,
      res.seam_warnings
    )
  }

  const dracoDemoHttp = await httpSearch({scope: 'standard', engine: 'three', assets: 'ferrari'})
  const dracoDemoSeams = dracoDemoHttp.seam_warnings || []
  check(
    dracoDemoSeams.some(w => /draco_decoder_required/i.test(w)) && dracoDemoSeams.some(w => /demo_asset/i.test(w)),
    '[GET] Preserves Draco decoder and demo asset cautions on Ferrari GLB',
    dracoDemoSeams
  )
}

// 4. Lower-ranked runner-up warnings must not masquerade as mandatory requirements on the top choice
{
  const oceanHttp = await httpSearch({scope: 'ambitious', engine: 'three', code: 'workboat buoyancy'})
  const oceanHits = oceanHttp.capabilities_by_intent?.['workboat buoyancy'] || []
  const oceanSeams = oceanHttp.seam_warnings || []
  check(oceanHits[0]?.id === 'blueprint-archimedes-buoyancy-triplanar', 'Top hit for workboat buoyancy is sync JS blueprint', oceanHits.map(h => h.id))
  const hasMandatoryWasmOnTop = oceanSeams.some(w => /async_wasm_init/i.test(w) && !/optional|alternative|runner-up|if selecting/i.test(w))
  check(!hasMandatoryWasmOnTop, 'Lower-ranked Jolt WASM runner-up does NOT apply mandatory async_wasm_init warning to sync top choice', oceanSeams)
}

// 5. Generic camera + frames overlap on OS enterprise entitlement queries (negative -> []) vs real camera animation (positive)
{
  const negCameraQueries = [
    'raw camera frames os enterprise entitlement',
    'visionos enterprise entitlement raw camera frame access',
    'managed device policy camera frame capture entitlement',
    'enterprise MDM camera stream frame permission'
  ]
  const posCameraQueries = [
    ['camera animation', ids => ids.includes('theatre-core-apache2-cinematics') || ids.includes('tweenjs-timeline-choreography')],
    ['keyframe camera animation', ids => ids[0] === 'theatre-core-apache2-cinematics'],
    ['camera flythrough timeline', ids => ids[0] === 'theatre-core-apache2-cinematics' || ids[0] === 'tweenjs-timeline-choreography'],
    ['damped orbit camera controls', ids => ids[0] === 'yomotsu-camera-controls']
  ]

  for (const scope of ['minimal', 'standard', 'ambitious']) {
    const negHttp = await httpSearch({scope, engine: 'three', code: negCameraQueries.join(',')})
    const negMcp = await mcpTool('search_3d_index', {scope, engine: 'three', code_queries: negCameraQueries})
    for (const q of negCameraQueries) {
      const hHits = negHttp.capabilities_by_intent?.[q]
      const mHits = negMcp.capabilities_by_intent?.[q]
      check(Array.isArray(hHits) && hHits.length === 0, `[GET ${scope}] OS camera frames/entitlement miss '${q}'`, hHits?.map(h => h.id))
      check(Array.isArray(mHits) && mHits.length === 0, `[MCP ${scope}] OS camera frames/entitlement miss '${q}'`, mHits?.map(h => h.id))
    }

    const posHttp = await httpSearch({scope, engine: 'three', code: posCameraQueries.map(x => x[0]).join(',')})
    const posMcp = await mcpTool('search_3d_index', {scope, engine: 'three', code_queries: posCameraQueries.map(x => x[0])})
    for (const [q, pred] of posCameraQueries) {
      const hIds = (posHttp.capabilities_by_intent?.[q] || []).map(h => h.id)
      const mIds = (posMcp.capabilities_by_intent?.[q] || []).map(h => h.id)
      check(hIds.length > 0 && pred(hIds), `[GET ${scope}] camera animation/control positive '${q}'`, hIds)
      check(mIds.length > 0 && JSON.stringify(hIds) === JSON.stringify(mIds), `[MCP ${scope}] camera animation parity '${q}'`, {hIds, mIds})
    }
  }
}

// 6. Procedural metallic collision and motor sound synthesis vs generic ambient soundscapes (GET & MCP)
{
  const synthQueries = [
    'procedural metallic collision and motor sound synthesis',
    'metallic impact collision sound effect synthesis',
    'zero asset procedural motor and collision sfx'
  ]
  const ambientQueries = [
    'procedural rain wind ambient soundscape',
    'spatial rain and water soundscape'
  ]

  for (const scope of ['minimal', 'standard', 'ambitious']) {
    const sHttp = await httpSearch({scope, engine: 'three', code: [...synthQueries, ...ambientQueries].join(',')})
    const sMcp = await mcpTool('search_3d_index', {scope, engine: 'three', code_queries: [...synthQueries, ...ambientQueries]})
    for (const q of synthQueries) {
      const hIds = (sHttp.capabilities_by_intent?.[q] || []).map(h => h.id)
      const mIds = (sMcp.capabilities_by_intent?.[q] || []).map(h => h.id)
      const sfxIdx = hIds.findIndex(id => id === 'zzfx-micro-procedural-sfx' || id === 'tonejs-procedural-adaptive-music')
      const ambIdx = hIds.findIndex(id => id === 'procedural-spatial-audio-soundscapes')
      check(
        sfxIdx === 0 && (ambIdx === -1 || sfxIdx < ambIdx),
        `[GET ${scope}] SFX/synth capability ranks #1 above generic soundscapes for '${q}'`,
        hIds
      )
      check(JSON.stringify(hIds) === JSON.stringify(mIds), `[MCP ${scope}] audio synthesis parity '${q}'`, {hIds, mIds})
    }
    for (const q of ambientQueries) {
      const hIds = (sHttp.capabilities_by_intent?.[q] || []).map(h => h.id)
      check(hIds[0] === 'procedural-spatial-audio-soundscapes', `[GET ${scope}] ambient soundscape preserved for '${q}'`, hIds)
    }
  }
}

// 7. Warm 4-asset batch timing check
const benchAssets = 'wet asphalt,realistic female human,supercar,night city hdri'
const timings = {}
for (const scope of ['standard', 'ambitious']) {
  const reqUrl = 'https://local.test/api/search?' + new URLSearchParams({scope, assets: benchAssets})
  for (let i = 0; i < 10; i++) {
    const r = await worker.fetch(new Request(reqUrl), env)
    await r.text()
  }
  const wall = []
  const comp = []
  for (let i = 0; i < 51; i++) {
    const s0 = performance.now()
    const r = await worker.fetch(new Request(reqUrl), env)
    const body = JSON.parse(await r.text())
    wall.push(performance.now() - s0)
    comp.push(body.timing_ms?.compute_ms ?? body.resolved_ms)
  }
  timings[scope] = {
    wall_median_ms: Math.round(median(wall) * 100) / 100,
    wall_p95_ms: Math.round([...wall].sort((a, b) => a - b)[Math.floor(51 * 0.95)] * 100) / 100,
    compute_median_ms: Math.round(median(comp) * 100) / 100
  }
}

check(net.length === 0, 'Zero external network calls during L003 offline suite', net)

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
