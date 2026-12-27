import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import handler from './worker.js'
const sqlite=new DatabaseSync(':memory:')
sqlite.exec(readFileSync(new URL('./schema.sql',import.meta.url),'utf8'))
const DB={prepare(sql){const st=sqlite.prepare(sql);return {bind(...args){return {run:()=>st.run(...args)}},all(){return {results:st.all()}}}}}
const request=async data=>handler.fetch(new Request('https://local.test/',data?{method:'POST',body:JSON.stringify(data),headers:{'Content-Length':String(JSON.stringify(data).length),Origin:'https://merritt.et3.media'}}:{}),{DB})
let row
for(let i=0;i<15;i++){
 row={truck:1,loss:i,speed:27,points:31500+1200*i,id:crypto.randomUUID(),name:'QA'}
 assert.equal((await request(row)).status,200)
}
assert.equal((await request(row)).status,200)
assert.equal((await request({...row,points:123})).status,400)
assert.equal((await request({...row,name:'<>'})).status,400)
let top=await (await request()).json()
assert.equal(top.length,10);assert.equal(top[0].points,48300);assert.equal(top[1].points,47100)
console.log('Ranking, validation, duplicate rejection and top-10 limit passed.')
import {total} from '../src/incident.js'
const run={truck:2,loss:12,speed:35,height:137,direct:2,chain:3,id:crypto.randomUUID(),name:'MM'}
run.points=total(run)
assert.ok(total({...run,height:120})>run.points)
assert.ok(total({...run,speed:30})<run.points)
assert.equal(total({...run,direct:3})-run.points,18500)
assert.equal(total({...run,chain:4})-run.points,12500)
assert.equal((await request(run)).status,200)
assert.equal((await (await request()).json())[0].points,run.points)
for(const bad of [{height:0},{chain:-1},{direct:25,chain:9},{speed:38},{direct:1.2},{points:2000000}]){
 assert.equal((await request({...run,...bad})).status,400)
}
console.log('New formula, input bounds, score ordering and backward compatibility passed')
for(const data of [{speed:53},{speed:50,height:0,loss:0,rail:true},{speed:45,height:0,loss:0,other:16}]){
 const sample={...run,...data,id:crypto.randomUUID()}
 sample.points=total(sample)
 assert.equal((await request(sample)).status,200)
 if(sample.other){
 assert.ok(total({...sample,other:36})<sample.points)
 assert.ok(total({...sample,speed:34})<sample.points)
 assert.equal((await request({...sample,other:99})).status,400)
 }
}
console.log('Traffic, guardrail and high-speed scores passed.')
