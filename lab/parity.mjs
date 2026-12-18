// Feed the independent Kotlin reader from Node. Compare the entire replay, not just the displayed score.
import {spawnSync} from 'node:child_process'
import {readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {join,delimiter} from 'node:path'
import assert from 'node:assert/strict'
import {evaluate,LINES,TOTAL} from '../src/flight.mjs'
import {tape} from '../src/replay.mjs'
import set from '../src/practice.json' with {type:'json'}

function hash(blob){return createHash('sha256').update(blob).digest('hex')}
function one(presses){
 const run=evaluate(presses)
 const wire=Buffer.alloc(5*TOTAL)
 for(let i=1,j=0,pts=0;i<=TOTAL;i++){
    if(run.pins[j]?.tick===i)pts=run.pins[j++].points
    const at=(i-1)*5
    wire.writeInt16BE(run.frames[i],at)
    wire.writeInt8(run.velocities[i],at+2)
    wire.writeUInt16BE(pts,at+3)
 }
 return [run.points,run.hits,run.chips,run.centers,presses.length,hash(wire)].join(' ')
}
const seed=8674013
let state=seed
const rand=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296}
const input=[[],[0],[2159],[0,2159],LINES.blue,LINES.gold,...Object.values(set).map(x=>x.edges),Array.from({length:TOTAL},(_,i)=>i)]
const probs=[.001,.012,.027,.074,.124,.349,.5,.75,.99]
for(let i=0;i<1100;i++){
  const p=probs[i%probs.length],f=[]
  for(let k=0;k<TOTAL;k++)if(rand()<p)f.push(k)
  input.push(f)
}
const good=input.map((v,i)=>(i%3===1?'https://example.invalid/round#r=':i%3===2?'#r=':'')+tape(v))
const bad=['x','1234','____','=/','?', 'A'.repeat(365), '#r='+tape([1])+'#again',...input.slice(0,207).map(v=>{
 const s=tape(v)
 return s.slice(0,2)+(s[2]==='Q'?'T':'Q')+s.slice(3)
})]
const stdin=[...good,...bad].join('\n')+'\n'
const java=process.env.JAVA_HOME?join(process.env.JAVA_HOME,'bin','java'):'java'
const call=spawnSync(java,['-Xmx128m','-XX:ActiveProcessorCount=2','-cp',['out/review.jar','out/classes'].join(delimiter),'jetloom.FlightAudit','--batch'],{encoding:'utf8',timeout:60000,input:stdin,maxBuffer:2**21})
if(call.error)throw call.error
if(call.status!==0)throw Error(call.stderr+' status='+call.status)
const lines=call.stdout.trimEnd().split(/\r?\n/)
assert.equal(lines.length,good.length+bad.length)
for(let i=0;i<good.length;i++)assert.equal(lines[i],one(input[i]),'Replay '+i)
for(let i=good.length;i<lines.length;i++)assert.equal(lines[i],'REJECT','Corrupt '+i)
const sources={}
for(const src of ['lab/parity.mjs','audit/FlightAudit.kt','track/src/jetloom/Flight.java','track/src/jetloom/Course.java','src/flight.mjs','src/replay.mjs','src/course.json','src/practice.json']){
 sources[src]=hash((await readFile(src,'utf8')).replaceAll('\r\n','\n'))
}
const proof={generator:'xorshift32',seed,valid:good.length,damaged:bad.length,comparedTicks:TOTAL*good.length,mismatches:0,fields:['position','velocity','cumulative score'],summary:['points','hits','gold','centers','input changes'],inputSHA256:hash(stdin),outputSHA256:hash(lines.join('\n')+'\n'),sources}
console.log(proof)
if(process.argv.includes('--save'))await writeFile('evidence/replay-parity.json',JSON.stringify(proof,null,2)+'\n')
