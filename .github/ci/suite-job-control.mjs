// Narrow, fail-closed reader for the job-control shapes used by the existing
// suite workflows. This is NOT a general YAML parser. Job ids, step order,
// critical controls and setup are reviewed data, not inferred at runtime from
// the expected file. Display names, comments, paths and upload metadata are
// deliberately excluded. suite-contract.mjs still owns check-command semantics.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GROUPS} from './group-filter.mjs';

const JOB_KEYS = ['needs','if','continue-on-error','timeout-minutes','runs-on','defaults','container','environment','strategy','env','uses'];
const REUSABLE_KEYS = ['test-command','smoke-command','timeout','playwright-browser','playwright-install-args','korean-fonts'];
const STEP_KEYS = ['uses','id','if','continue-on-error','timeout-minutes','shell','working-directory','env','with','run'];
const SETUP_RUN = /phone-surface-scope\.mjs|\bnpm\s+ci\b|\bplaywright\s+install\b|\bfonts-noto-cjk\b|\bapt-get\s+update\b/;
const lines = yaml => yaml.split(/\r?\n/).filter(row => row.trim() && !/^\s*#/.test(row));
const indent = line => line.length-line.trimStart().length;
const unquote = text => text.replace(/^(['"])(.*)\1$/, '$2');

// Each mapping is parsed at its declared depth; nested bodies are retained as
// relative strings, so changed expressions/inputs and indentation are observable.
// Reject duplicate fields rather than silently choosing the first or last one.
function fields(rows, depth, label) {
  const result = new Map();
  for(let i=0;i<rows.length;){
    const row=rows[i], match=indent(row)===depth && row.trim().match(/^([A-Za-z0-9_][A-Za-z0-9_-]*):(?:\s+(.*))?$/);
    if(!match) throw Error(label+': unsupported mapping entry '+row);
    const [,key,value='']=match;
    if(result.has(key)) throw Error(label+': duplicate '+key);
    let end=i+1;
    while(end<rows.length && indent(rows[end])>depth)end++;
    result.set(key,{value,body:rows.slice(i+1,end),depth});
    i=end;
  }
  return result;
}
function value(field){
  if(!field)return undefined;
  if(field.body.length)return [field.value,...field.body.map(row=>row.slice(field.depth+2))];
  return unquote(field.value);
}
function pick(map,keys){
  return Object.fromEntries(keys.filter(key=>map.has(key)).map(key=>[key,value(map.get(key))]));
}
function mapping(field,label){
  if(!field || field.value || !field.body.length) throw Error(label+': expected block mapping');
  return fields(field.body,field.depth+2,label);
}
function stepFields(field,label){
  if(!field||field.value||!field.body.length)throw Error(label+': expected block steps');
  const rows=field.body, depth=field.depth+2, steps=[];
  for(let i=0;i<rows.length;){
    if(indent(rows[i])!==depth||!rows[i].trimStart().startsWith('- '))throw Error(label+': unsupported step '+rows[i]);
    let end=i+1;
    while(end<rows.length&&indent(rows[end])>depth)end++;
    // Turn "- key" into the same depth used by sibling mapping keys.
    const first=rows[i].replace('- ','  ');
    steps.push(fields([first,...rows.slice(i+1,end)],depth+2,label+' step '+(steps.length+1)));
    i=end;
  }
  return steps;
}
function projectSteps(steps,{selector=false,composite=false}={}){
  let checks=0;
  const setup=[];
  for(const step of steps){
    const uses=value(step.get('uses')), run=value(step.get('run'));
    if(!uses&&!run)throw Error('unsupported step: expected uses/run');
    const critical = selector||composite||
      (uses && !/^actions\/upload-artifact@/.test(uses))||
      (run && (Array.isArray(run)?run.join('\n'):run).match(SETUP_RUN));
    if(critical) setup.push({beforeChecks:checks,...pick(step,STEP_KEYS)});
    else if(run)checks++;
  }
  return setup;
}

export function projectWorkflow(text,label='workflow'){
  const root=fields(lines(text),0,label);
  const jobs=mapping(root.get('jobs'),label+' jobs');
  return Object.fromEntries([...jobs].map(([id,entry])=>{
    const job=mapping(entry,label+' '+id);
    const controls=pick(job,JOB_KEYS);
    // Only the selector's output wiring is part of the suite gating contract.
    if(id==='select')controls.outputs=value(job.get('outputs'));
    if(job.has('steps')) controls.setup=projectSteps(stepFields(job.get('steps'),label+' '+id),{selector:id==='select'});
    else if(job.has('uses')){
      if(job.has('with'))controls.inputs=pick(mapping(job.get('with'),label+' '+id+' inputs'),REUSABLE_KEYS);
    }else throw Error(label+' '+id+': no steps or reusable workflow');
    return [id,controls];
  }));
}

function inputDefaults(map,keys=null){
  return Object.fromEntries([...map].filter(([id])=>!keys||keys.includes(id)).map(([id,entry])=>[id,pick(mapping(entry,id),['type','required','default'])]));
}

export function projectReusableInputs(text){
  const root=fields(lines(text),0,'reusable workflow');
  const on=mapping(root.get('on'),'on');
  const call=mapping(on.get('workflow_call'),'workflow_call');
  return inputDefaults(mapping(call.get('inputs'),'inputs'),REUSABLE_KEYS);
}
export function projectComposite(text){
  const root=fields(lines(text),0,'browser setup action');
  const runs=mapping(root.get('runs'),'runs');
  return {inputs:inputDefaults(mapping(root.get('inputs'),'inputs')),using:value(runs.get('using')),
    steps:projectSteps(stepFields(runs.get('steps'),'composite'),{composite:true})};
}
export function currentWorkflowFiles(){
  return [...new Set([...Object.values(GROUPS).flatMap(g=>[g.workflow,...Object.values(g.legacy??{})]),'reusable-browser-qa.yml'])].sort();
}
export const readWorkflow = file=>readFileSync(new URL('../workflows/'+file,import.meta.url),'utf8');
export const readComposite = ()=>readFileSync(new URL('../actions/setup-world-browser/action.yml',import.meta.url),'utf8');
export function loadJobControlBaseline(){
  return JSON.parse(readFileSync(new URL('./suite-job-control.json',import.meta.url),'utf8'));
}
export function assertWorkflowControl(file,text,baseline=loadJobControlBaseline()){
  const expected=baseline.workflows[file];
  assert.ok(expected,file+': missing reviewed job-control baseline');
  assert.deepEqual(projectWorkflow(text,file),expected,file+': job control/setup differs from reviewed baseline');
  if(file==='reusable-browser-qa.yml') assert.deepEqual(projectReusableInputs(text),baseline.reusableInputs,'reusable QA input controls changed');
}
export function assertCompositeControl(text,baseline=loadJobControlBaseline()){
  assert.deepEqual(projectComposite(text),baseline.composite,'shared browser setup action controls changed');
}
