const id=k=>document.getElementById(k)
const api='https://merritt-scores.etatton.workers.dev/'
const labels=['U-FAIL','Box Express','Car Hauler']
let entry=null,pending=false
function render(rows){
 id('scores').replaceChildren()
 for(const r of rows.slice(0,10)){
  const li=document.createElement('li')
  for(const [tag,value] of [['b',r.name],['span',labels[r.truck]],['strong','$'+Number(r.points).toLocaleString('en-US')]]){
   let node=document.createElement(tag);node.textContent=value;li.append(node)
  }
  id('scores').append(li)
 }
}
function local(){try{return JSON.parse(localStorage.getItem('merritt-places'))||[]}catch{return []}}
export function record(score){
 entry=score
 id('post').hidden=!score
 if(score)id('post').textContent='Post score'
}
async function openBoard(submit){
 id('send').hidden=!submit||!entry;id('scores').replaceChildren()
 id('status').textContent='Loading top damage…'
 id('board').showModal()
 try{
 const r=await fetch(api,{cache:'no-store',signal:AbortSignal.timeout(6000)})
 if(!r.ok)throw Error()
 let rows=await r.json()
 if(pending)return
 render(rows);id('status').textContent=rows.length?'Highest damage • All trucks':'No scores yet. Be the first.'
 }catch{render(local());id('status').textContent='Offline • Scores on this device'}
}
id('send').onsubmit=async e=>{
 e.preventDefault()
 if(!entry||pending)return
 const row={...entry,name:id('initials').value.toUpperCase().trim()}
 if(!/^[A-Z0-9]{1,3}$/.test(row.name))return
 pending=true;id('publish').disabled=true;id('status').textContent='Posting…'
 try{
 let res=await fetch(api,{method:'POST',body:JSON.stringify(row),signal:AbortSignal.timeout(8500)})
 if(!res.ok)throw Error()
 let data=await res.json()
 render(data);id('status').textContent='Posted • Scores may take a minute to refresh.'
 if(entry?.id===row.id){entry=null;id('send').hidden=true;id('post').textContent='Leaderboard'}
 }catch{ id('status').textContent='Could not post. Saved on this device. Retry here.' }
 const list=[row,...local().filter(r=>r.id!==row.id)].sort((a,b)=>b.points-a.points).slice(0,10)
 try{localStorage.setItem('merritt-places',JSON.stringify(list))}catch{}
 pending=false;id('publish').disabled=false
}
id('rank').onclick=()=>openBoard(false)
id('post').onclick=()=>openBoard(true)
id('close').onclick=()=>id('board').close()
