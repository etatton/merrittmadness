const $=k=>document.getElementById(k)
const url='https://merritt.et3.media/'
const dialog=$('social'),message=$('shareStatus'),caption=$('caption')
let objectUrl='',photo=null,version=0
export function shareCard(score,draw,makeVideo){
 const stamp=++version
 const movie=$('makeVideo'),player=$('moviePreview')
 movie.hidden=!makeVideo;movie.disabled=true;movie.textContent='Make video'
 $('saveImage').textContent='Save image'
 movie.onclick=async()=>{
 let cancel=false
 const abort=()=>{cancel=true;message.textContent='Cancelling…'}
 dialog.oncancel=e=>{e.preventDefault();abort()}
 $('cancelShare').textContent='Cancel';$('cancelShare').onclick=abort
 movie.disabled=true;$('native').disabled=true;$('saveImage').disabled=true
 try{
 const blob=await makeVideo(percent=>{
 if(cancel||stamp!==version||!dialog.open)throw new DOMException('Cancelled','AbortError')
 message.textContent='Rendering '+percent+'% • Keep this tab open'
 })
 if(cancel)throw new DOMException('Cancelled','AbortError')
 const format=blob.type.includes('mp4')?'mp4':'webm'
 photo=new File([blob],'Merritt-Mayhem-'+score.points+'.'+format,{type:blob.type})
 URL.revokeObjectURL(objectUrl);objectUrl=URL.createObjectURL(photo)
 $('card').hidden=true;player.src=objectUrl;player.hidden=false
 movie.hidden=true;$('saveImage').textContent='Save video'
 message.textContent=format==='mp4'?'MP4 with sound • 16 seconds • 720 × 1280':'WebM video • MP4 unavailable in this browser'
 if(!supportsPhoto())message.textContent+=' • Save to upload'
 if(!supportsPhoto())$('native').hidden=true
 }catch(e){
 message.textContent=e.name==='AbortError'?'Export cancelled.':'Video export failed. Try a current browser or save the image.'
 }finally{
 movie.disabled=false;$('native').disabled=false;$('saveImage').disabled=!photo
 dialog.oncancel=null;$('cancelShare').textContent='Close';$('cancelShare').onclick=()=>dialog.close()
 }
 }
 const damage='$'+score.points.toLocaleString('en-US'),hits=score.direct+score.chain
 const bridge=$('report').textContent.split('•')[0].trim(),mph=Math.round(score.speed/.44704)
 const quote=$('excuse').textContent,truck=$('model').textContent
 caption.value=quote+' I did '+damage+' in damage at '+bridge+' in Merritt Mayhem. Can you beat that? '+url
 message.textContent='Preparing image…'
 $('native').hidden=!navigator.share;$('native').disabled=true;$('saveImage').disabled=true
 photo=null
 dialog.showModal()
 const c=document.createElement('canvas');c.width=1080;c.height=1350
 const g=c.getContext('2d')
 function label(value,x,y,font,width,color='#fff'){
 g.font=font;g.fillStyle=color;g.fillText(value,x,y,width)
 }
 const gold='#ffcc39'
 try{
 draw(g)
 const shade=g.createLinearGradient(0,0,0,1350)
 for(const [p,a] of [[0,.96],[.16,0],[.49,0],[.73,.92],[.83,1],[1,1]])shade.addColorStop(p,'rgba(5,16,32,'+a+')')
 g.fillStyle=shade;g.fillRect(0,0,1080,1350)
 label('MERRITT MAYHEM',48,100,'88px Speed',680)
 g.fillStyle=gold;g.fillRect(818,42,213,72)
 label('CT 15  N',843,96,'53px Road',166,'#091329')
 label(bridge+'   /   '+mph+' MPH   /   '+truck,50,867,'bold 36px monospace',980)
 label(damage,42,1041,'202px Speed',720,gold)
 label('DAMAGE',790,1037,'76px Road',236,gold)
 label(hits+' OTHER '+(hits===1?'VEHICLE':'VEHICLES')+' HIT   •   '+$('headline').textContent,50,1115,'51px Road',978)
 label(quote,50,1198,'italic bold 39px Arial',970)
 g.fillStyle='#435865';g.fillRect(50,1240,980,2)
 label('BEAT MY SCORE',50,1312,'50px Road',400,gold)
 label('MERRITT.ET3.MEDIA',628,1312,'50px Road',405)
 c.toBlob(blob=>{
 if(stamp!==version||!dialog.open)return
 if(!blob){fallback();return}
 movie.disabled=false;photo=new File([blob],'Merritt-Mayhem-'+score.points+'.jpg',{type:'image/jpeg'})
 objectUrl=URL.createObjectURL(photo);$('card').src=objectUrl;$('card').hidden=false
 $('native').disabled=false;$('saveImage').disabled=false
 message.textContent=supportsPhoto()?'Share the image or save it for later.':'Save the image and copy the caption for your post.'
 },'image/jpeg',.94)
 }catch{fallback()}
}
function supportsPhoto(){
 try{return !!photo&&!!navigator.canShare?.({files:[photo]})}catch{return false}
}
function fallback(){
 $('makeVideo').disabled=false;message.textContent='Image unavailable. You can still share the caption.'
 $('native').disabled=false
}
$('native').onclick=async()=>{
 const text=caption.value
 try{
 await navigator.share({title:'Merritt Mayhem',text,...(supportsPhoto()?{files:[photo]}:{})})
 }catch(e){
 if(e.name!=='AbortError')message.textContent='Save the file and copy the caption instead.'
 }
}
$('saveImage').onclick=()=>{
 const a=document.createElement('a');a.download=photo.name;a.href=objectUrl
 document.body.appendChild(a);a.click();a.remove()
}
$('copyCaption').onclick=async()=>{
 try{await navigator.clipboard.writeText(caption.value);message.textContent='Caption and game link copied.'}
 catch{caption.focus();caption.select();message.textContent='Select Copy to copy the caption.'}
}
$('cancelShare').onclick=()=>dialog.close()
dialog.onclose=()=>{
 const player=$('moviePreview');player.pause();player.removeAttribute('src');player.load();player.hidden=true
 $('makeVideo').onclick=null
 version++;URL.revokeObjectURL(objectUrl);objectUrl='';photo=null
 $('card').removeAttribute('src');$('card').hidden=true
}
