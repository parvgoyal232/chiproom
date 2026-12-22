type Player={id:string;token:string;name:string;balance:number;folded:boolean};
type State={host:string;starting:number;pot:number;round:number;players:Player[];log:string[]};
const json=(x:unknown,status=200)=>Response.json(x,{status,headers:{'Cache-Control':'no-store'}});
const fail=(s:string,status=400)=>json({error:s},status);
const clean=(s:unknown)=>typeof s==='string'?s.trim().slice(0,24):'';
const player=(name:string,starting:number):Player=>({id:crypto.randomUUID(),token:crypto.randomUUID(),name,balance:starting,folded:false});
const view=(code:string,s:State,token:string)=>({code,host:s.host,starting:s.starting,pot:s.pot,round:s.round,players:s.players.map(({token,...p})=>p),log:s.log,me:s.players.find(p=>p.token===token)?.id||null});
const record=(s:State,msg:string)=>{s.log=[msg,...s.log].slice(0,30)};
const codegen=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('');
async function POST(req:Request,env:any){
 try{
 const db=env.DB;if(!db)return fail('Database unavailable',503);
 const b=await req.json() as Record<string,any>;const action=b.action;const token=typeof b.token==='string'?b.token:'';const name=clean(b.name);
 if(action==='create'){
 const starting=Number(b.starting);if(!name||!Number.isSafeInteger(starting)||starting<1||starting>1000000)return fail('Enter a name and 1–1,000,000 starting chips.');
 const p=player(name,starting);const s:State={host:p.id,starting,pot:0,round:1,players:[p],log:[`${name} opened the table.`]};
 for(let i=0;i<5;i++){const code=codegen();const r=await db.prepare('INSERT OR IGNORE INTO rooms (code,state,version) VALUES (?,?,0)').bind(code,JSON.stringify(s)).run();if(r.meta.changes)return json({...view(code,s,p.token),token:p.token});}
 return fail('Could not create table. Try again.',503);
 }
 const code=String(b.code||'').toUpperCase().trim();if(!/^[A-Z2-9]{8}$/.test(code))return fail('Enter a valid 8-character room code.');
 for(let tries=0;tries<8;tries++){
 const row=await db.prepare('SELECT state,version FROM rooms WHERE code=?').bind(code).first<{state:string;version:number}>();if(!row)return fail('Room not found.',404);
 const s=JSON.parse(row.state) as State;let p=s.players.find(p=>p.token===token);let nextToken=token;
 if(action==='join'){
 if(p)return json({...view(code,s,token),token});if(!name)return fail('Enter your name.');if(s.players.length>=20)return fail('Table is full.');if(s.players.some(x=>x.name.toLowerCase()===name.toLowerCase()))return fail('That name is taken. Choose another.');p=player(name,s.starting);s.players.push(p);nextToken=p.token;record(s,`${name} joined with ${s.starting} chips.`);
 }else{
 if(!p)return fail('Please join the room first.',401);if(action==='state')return json(view(code,s,token));
 const host=p.id===s.host;const amount=Number(b.amount);const valid=Number.isSafeInteger(amount)&&amount>0&&amount<=1000000;const target=s.players.find(x=>x.id===b.target);
 if(action==='bet'){if(!valid||amount>p.balance)return fail('Not enough chips or invalid amount.');if(p.folded)return fail('You have packed this round.');p.balance-=amount;s.pot+=amount;record(s,`${p.name} added ${amount} chips to the pot.`);}
 else if(action==='fold'){if(p.folded)return fail('Already packed.');p.folded=true;record(s,`${p.name} packed.`);}
 else if(action==='award'){if(!host)return fail('Only the host can award the pot.',403);if(!target||target.folded||s.pot<=0)return fail('Choose an active player and a non-empty pot.');record(s,`${target.name} won ${s.pot} chips.`);target.balance+=s.pot;s.pot=0;s.round++;s.players.forEach(x=>x.folded=false);}
 else if(action==='transfer'){if(!valid||amount>p.balance||!target||target.id===p.id)return fail('Invalid transfer.');p.balance-=amount;target.balance+=amount;record(s,`${p.name} sent ${amount} chips to ${target.name}.`);}
 else if(action==='refill'){if(!host)return fail('Only host can add chips.',403);if(!target||!valid||target.balance+amount>10000000)return fail('Invalid refill.');target.balance+=amount;record(s,`${target.name} received ${amount} new chips.`);}
 else if(action==='reset'){if(!host)return fail('Only the host can reset.',403);s.players.forEach(x=>{x.balance=s.starting;x.folded=false});s.round=1;s.pot=0;record(s,'Host reset the table.');}
 else if(action==='next'){if(!host||s.pot!==0)return fail('Award the pot before the next round.');s.round++;s.players.forEach(x=>x.folded=false);record(s,`Round ${s.round} started.`);}
 else return fail('Unknown action.');
 }
 const r=await db.prepare('UPDATE rooms SET state=?,version=version+1 WHERE code=? AND version=?').bind(JSON.stringify(s),code,row.version).run();if(r.meta.changes)return json({...view(code,s,nextToken),...(action==='join'?{token:nextToken}:{})});
 }
 return fail('Table is busy. Try again.',409);
 }catch(e){console.error(e);return fail('Something went wrong. Try again.',500);}
}

export default { async fetch(req:Request, env:any) {
 const url=new URL(req.url);
 if(url.pathname==="/api/room") return req.method==="POST"?POST(req,env):fail("Method not allowed",405);
 if(url.pathname.startsWith("/api/")) return fail("Not found",404);
 return env.ASSETS.fetch(req);
}};
