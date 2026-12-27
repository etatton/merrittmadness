export default {async fetch(req,env){
 const origin='https://merritt.et3.media';
 const reply=(data,status=200)=>Response.json(data,{status,headers:{'Access-Control-Allow-Origin':origin,'Cache-Control':'no-store'}});
 if(new URL(req.url).pathname!=='/')return reply([],404);
 if(req.method==='POST'){
 if(req.headers.get('Origin')!==origin||Number(req.headers.get('Content-Length')||999)>512)return reply([],403);
 const {id,name,truck,loss,speed,points,height,direct,chain,other,rail}=await req.json().catch(()=>null)||{};
 if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id)||typeof name!=='string'||!/^[A-Z0-9]{1,3}$/.test(name)||![0,1,2].includes(truck)||!Number.isInteger(loss)||loss<0||loss>18||!Number.isFinite(speed)||speed<5||speed>90)return reply([],400);
 const legacy=height===undefined&&direct===undefined&&chain===undefined;
 const road=rail===true||other!==undefined;
 if(road&&(height!==0||loss!==0||(rail===true?other!==undefined:!Number.isFinite(other)||other<0||other>50||direct<1)))return reply([],400);
 if(!legacy&&(!Number.isInteger(height)||(!road&&(height<50||height>160))||![direct,chain].every(n=>Number.isInteger(n)&&n>=0)||direct+chain>32))return reply([],400);
 const base=loss*1200+[7500,31500,78000][truck];
 const vehicle=rail?0:Math.abs(speed-other)**2*150+other**2*12+18500;
 const amount=road?Math.round((5000+speed**2*35+vehicle+(direct-(rail?0:1))*18500+chain*12500)/100)*100:Math.round((base*(speed/27)**2*(legacy?1:1+(160-height)/95)+(legacy?0:direct*18500+chain*12500))/100)*100;
 if(points!==amount)return reply([],400);
 await env.DB.prepare('INSERT OR IGNORE INTO scores(id,name,truck,points) VALUES(?,?,?,?)').bind(id,name,truck,amount).run();
 }else if(req.method!=='GET')return reply([],405);
 const {results}=await env.DB.prepare('SELECT name,truck,points FROM scores ORDER BY points DESC,created LIMIT 10').all();
 return reply(results);
}};
