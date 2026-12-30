import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
const stripTypeScriptTypes = (source) => new Bun.Transpiler({ loader: 'ts' }).transformSync(source)

const root = new URL('../src/', import.meta.url)
const sipSource = readFileSync(new URL('components/calculators/SIPCalculator.tsx', root), 'utf8')
const savedCode = sipSource.slice(sipSource.indexOf("const KEY ="), sipSource.indexOf('export default function SIPCalculator'))
function load(saved) {
  const storage = { getItem: () => JSON.stringify(saved) }
  return vm.runInNewContext(stripTypeScriptTypes(`${savedCode}\nloadSaved()`), { window: { localStorage: storage } })
}
let failed = 0
function check(name, run) {
  try { run(); console.log(`PASS ${name}`) } catch (e) { failed++; console.error(`FAIL ${name}: ${e.message}`) }
}
check('F02 preserves zero contribution and rate', () => {
  assert.equal(load({monthly: 0, rate: 0, years: 1}).monthly, 0)
  assert.equal(load({monthly: 0, rate: 0, years: 1}).rate, 0)
})
check('F02 falls back for invalid stored fields', () => {
  assert.equal(load({monthly: -1, rate: null, years: 0}).monthly, 10000)
  assert.equal(load({monthly: -1, rate: null, years: 0}).rate, 12)
  assert.equal(load({monthly: -1, rate: null, years: 0}).years, 15)
})

const accountSource = readFileSync(new URL('components/ClerkAccountPanel.tsx', root), 'utf8')
const accountJS = new Bun.Transpiler({loader: 'tsx', tsconfig: {compilerOptions: {jsx: 'react', jsxFactory: 'h'}}}).transformSync(accountSource)
const scenario = {id:'fixture-a',slug:'sip',name:'Synthetic A',inputs:{monthly:0,rate:0,years:2}}
const before = JSON.stringify({monthly:125,rate:7,years:3})
let draft, navigated, confirmed, allowConfirm, failWrite, error
let restoreModule = {}
try { restoreModule = await import(new URL('lib/scenarioDraft.ts', root).href) } catch(e) { if(e.code !== 'ERR_MODULE_NOT_FOUND') throw e }
function treeFor(row = scenario) {
  let stateIndex = 0
  const h = (tag, props, ...children) => ({tag,props:props??{},children})
  const sandbox = { h, Badge:'Badge', Button:'Button', Card:'Card', CardContent:'CardContent', useAuth:()=>({userId:'synthetic'}), useEffect:()=>{}, useState:()=>{const i=stateIndex++;return [i===0?[row]:null, v=>{if(i!==0) error=v}]}, restoreScenarioDraft: (row, storage) => restoreModule.restoreScenarioDraft(row, storage, '/'),
    window:{confirm:msg=>{confirmed=msg;return allowConfirm},localStorage:{setItem:(key,value)=>{assert.equal(key,'oriz:finance:sip');if(failWrite)throw new Error('blocked');draft=value}},location:{assign:path=>{navigated=path}}} }
  const code = accountJS.replace(/^import[\s\S]*?from\s+["'][^"']+["'];?\s*$/gm,'').replace('export default function ClerkAccountPanel', 'function ClerkAccountPanel')
  return vm.runInNewContext(`${code}\nScenarioList()`,sandbox)
}
function flat(tree) { return Array.isArray(tree)?tree.flatMap(flat):tree&&typeof tree==='object'?[tree,...flat(tree.children)]:[] }
function open(row = scenario) {
  const nodes=flat(treeFor(row))
  const button=nodes.find(n=>n.props.onClick&&flat(n).some(x=>x.children?.some(c=>typeof c==='string'&&c.includes('Restore'))))
  if(button) button.props.onClick()
  else { const link=nodes.find(n=>n.tag==='a'); if(link)navigated=link.props.href }
}
function reset() { draft=before;navigated=null;confirmed=null;allowConfirm=true;failWrite=false;error=null }
check('F03 restores selected inputs before navigation with explicit confirmation',()=>{
  reset();open();assert.equal(draft,JSON.stringify(scenario.inputs));assert.equal(navigated,'/calculators/sip/');assert.match(confirmed,/SIP|sip/);assert.match(confirmed,/draft/)
})
check('F03 cancellation preserves draft and stays put',()=>{
  reset();allowConfirm=false;open();assert.equal(draft,before);assert.equal(navigated,null)
})
check('F03 failed storage write preserves draft and reports error',()=>{
  reset();failWrite=true;open();assert.equal(draft,before);assert.equal(navigated,null);assert.ok(error)
})
check('F03 unsupported schema preserves draft and reports error',()=>{
  reset();open({...scenario,slug:'unknown'});assert.equal(draft,before);assert.equal(navigated,null);assert.ok(error)
})
check('F03 invalid saved inputs preserve draft and report error',()=>{
  reset();open({...scenario,inputs:{monthly:0,rate:0,years:0}});assert.equal(draft,before);assert.equal(navigated,null);assert.ok(error)
})
if(failed)process.exitCode=1
