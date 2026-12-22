'use client';
import {useEffect,useRef,useState,type CSSProperties} from 'react';
type Player={id:string;name:string;balance:number;folded:boolean};
type Room={code:string;host:string;starting:number;pot:number;round:number;players:Player[];log:string[];me:string;token?:string};
type Session={code:string;token:string};
const fmt=(x:number)=>x.toLocaleString('en-IN');
async function rpc(body:object):Promise<Room>{const r=await fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const j=await r.json() as Room & {error?:string};if(!r.ok)throw new Error(j.error||'Connection failed.');return j}
// Equal angular steps on a circle give equal straight-line distances between adjacent seats.
function TableView({room}:{room:Room}){
 const count=room.players.length;
 const myIndex=room.players.findIndex(p=>p.id===room.me);
 const size=count<=4?15:count<=6?13.5:count<=10?11.5:count<=14?9.5:7.8;
 const nameWidth=count<=6?23:count<=10?17:count<=14?13:11;
 const radius=count<=4?38.5:40;
 return <section className="table-view" aria-label={`Round ${room.round}, ${count} players, pot ${fmt(room.pot)} chips`}>
  <div className="table-board" style={{'--seat-size':size+'%','--seat-name-width':nameWidth+'cqw'} as CSSProperties}>
   <div className="felt"><div className="felt-inner"><div className="round">ROUND {room.round}</div><span className="potlabel">TOTAL POT</span><div className="pot"><span className="coin">♠</span><span className="pot-amount">{fmt(room.pot)}</span></div><small>CHIPS IN PLAY</small><div className="table-count">{count} / 20 players</div></div></div>
   {room.players.map((p,i)=>{
    const angle=Math.PI/2+2*Math.PI*(i-(myIndex<0?0:myIndex))/count;
    const mine=p.id===room.me;
    const title=`${p.name}${mine?' (you)':''} · ${fmt(p.balance)} chips${p.folded?' · Packed':''}${p.id===room.host?' · Host':''}`;
    return <div key={p.id} className={`table-seat${mine?' is-me':''}${p.folded?' is-folded':''}`} style={{left:(50+radius*Math.cos(angle))+'%',top:(50+radius*Math.sin(angle))+'%'}} title={title} aria-label={title}>
     <div className={`seat-avatar av${i%5}`}>{Array.from(p.name.trim())[0]?.toUpperCase()||'?'}</div>
     <span className="seat-name">{mine?'You':p.name}</span>
    </div>
   })}
  </div>
 </section>
}
export default function Home(){
 const [room,setRoom]=useState<Room|null>(null),[session,setSession]=useState<Session|null>(null),[mode,setMode]=useState('create'),[name,setName]=useState(''),[code,setCode]=useState(''),[starting,setStarting]=useState('1000'),[amount,setAmount]=useState('50'),[target,setTarget]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[online,setOnline]=useState(true),[copy,setCopy]=useState(false),[admin,setAdmin]=useState(false),[transfer,setTransfer]=useState(false),[ready,setReady]=useState(false);
 const pending=useRef(false);
 useEffect(()=>{try{const saved=localStorage.getItem('chiproom-session');const invite=new URLSearchParams(location.search).get('room');if(invite){setCode(invite);setMode('join')}if(saved){const s=JSON.parse(saved);if(!invite||s.code===invite)setSession(s)}}catch{}setReady(true)},[]);
 useEffect(()=>{if(!session)return;let stopped=false;let running=false;const poll=async()=>{if(running||pending.current)return;running=true;try{const r=await rpc({action:'state',...session});if(!stopped&&!pending.current){setRoom(r);setOnline(true)}}catch(e){if(!stopped){setOnline(false);if(!room)setError((e as Error).message)}}finally{running=false}};poll();const interval=setInterval(poll,1700);return()=>{stopped=true;clearInterval(interval)}},[session]);
 const save=(r:Room)=>{const s={code:r.code,token:r.token!};localStorage.setItem('chiproom-session',JSON.stringify(s));setSession(s);setRoom(r);setError('');setOnline(true)};
 async function enter(e:React.FormEvent){e.preventDefault();if(pending.current)return;pending.current=true;setBusy(true);setError('');try{const r=await rpc({action:mode,name,code,starting:Number(starting)});save(r)}catch(e){setError((e as Error).message)}finally{pending.current=false;setBusy(false)}}
 async function act(action:string,extra:object={}){if(!session||pending.current)return;pending.current=true;setBusy(true);setError('');try{const r=await rpc({action,...session,...extra});setRoom(r);setOnline(true);if(action==='transfer')setTransfer(false)}catch(e){setError((e as Error).message)}finally{pending.current=false;setBusy(false)}}
 async function share(){const url=location.origin+'/?room='+room?.code;try{if(navigator.share)await navigator.share({title:'Join my Chip Room',text:'Join our virtual chip table!',url});else{await navigator.clipboard.writeText(url);setCopy(true);setTimeout(()=>setCopy(false),2000)}}catch{}}
 const leave=()=>{if(!confirm('Leave this device’s session? Your chips remain at the table. Save your room link before leaving.'))return;localStorage.removeItem('chiproom-session');setRoom(null);setSession(null);setError('');setMode('join')};
 const who=room?.players.find(p=>p.id===room.me);const host=room?.host===room?.me;
 return <main><header><div className="brand"><span className="logo">♠</span><div>CHIP<span>ROOM</span><small>THE VIRTUAL CHIP BANK</small></div></div>{room&&<div className={'status '+(!online?'offline':'')}><i/>{online?'Live':'Reconnecting'}</div>}</header>
 {!ready?<div className="notice">Loading…</div>:!room?<><section className="intro"><div className="art"><div className="playing c1">A<span>♠</span></div><div className="playing c2">K<span>♥</span></div><div className="bigchip"><b>♠</b></div></div><h1>Deal the cards.<br/> <em>Skip the cash.</em></h1><p>Your real-life card night, with virtual chips on every phone.</p></section><section className="panel lobby"><div className="tabs"><button className={mode==='create'?'active':''} onClick={()=>{setMode('create');setError('')}}>Create table</button><button className={mode==='join'?'active':''} onClick={()=>{setMode('join');setError('')}}>Join table</button></div><form onSubmit={enter}><label>Your name<input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Parv" maxLength={24} required /></label>{mode==='create'?<label>Starting chips per player<input type="number" min={1} max={1000000} value={starting} onChange={e=>setStarting(e.target.value)} required/></label>:<label>Room code<input value={code} onChange={e=>setCode(e.target.value.toUpperCase())} className="roominput" placeholder="8-character code" maxLength={8} required /></label>}{error&&<p className="error">{error}</p>}<button className="primary" disabled={busy||!!session}>{busy||session?'Connecting…':mode==='create'?'Create table':'Join table'}</button>{session&&<button type="button" className="muted" onClick={leave}>Forget saved session</button>}</form></section></>:<>
 <div className="roomline"><div><small>ROOM CODE</small><strong>{room.code}</strong></div><button className="outline" onClick={share}>{copy?'Link copied':'Invite friends'}</button></div>
 <TableView room={room}/>
 <section className="panel wallet"><div className="wallet-top"><div><small>YOUR BALANCE</small><div className="balance">{fmt(who?.balance||0)} <span>chips</span></div></div><div className="avatar">{who?.name.slice(0,1).toUpperCase()}</div></div>
 <div className="chips">{[10,25,50,100,500].map((n,i)=><button key={n} className={'chip chip'+i+(Number(amount)===n?' chosen':'')} onClick={()=>setAmount(String(n))}>{n}</button>)}</div>
 <label className="amountlabel">Chip amount <input type="number" min="1" value={amount} onChange={e=>setAmount(e.target.value)} /></label>
 <button className="primary" disabled={busy||who?.folded||Number(amount)<=0||Number(amount)>(who?.balance||0)} onClick={()=>act('bet',{amount:Number(amount)})}>Add {fmt(Number(amount)||0)} to pot</button>
 <div className="actions"><button className="outline" disabled={busy||who?.folded} onClick={()=>act('fold')}>{who?.folded?'Packed':'Pack / Fold'}</button><button className="outline" onClick={()=>{setTransfer(!transfer);setAdmin(false);setTarget('')}}>Send chips</button></div>
 {transfer&&<div className="subpanel"><label>Send to<select value={target} onChange={e=>setTarget(e.target.value)}><option value="">Select player</option>{room.players.filter(p=>p.id!==room.me).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><button className="primary" disabled={busy||!target} onClick={()=>act('transfer',{target,amount:Number(amount)})}>Send {fmt(Number(amount)||0)} chips</button></div>}
 {error&&<p className="error">{error}</p>}</section>
 <section className="panel players"><div className="sectionhead"><h2>At the table</h2><span>{room.players.length} players</span></div>{room.players.map((p,i)=><div className="player" key={p.id}><div className={'avatar av'+i%5}>{p.name[0].toUpperCase()}</div><div className="pname"><strong>{p.name} {p.id===room.me&&<span>(you)</span>}</strong><small>{p.folded?'Packed':p.id===room.host?'Host':'Playing'}</small></div><b>{fmt(p.balance)}</b></div>)}</section>
 {host&&<section className="panel host"><div className="sectionhead"><h2>Host controls</h2><span>Host only</span></div><label>Award pot to<select value={admin?'':target} onChange={e=>{setTarget(e.target.value);setAdmin(false);setTransfer(false)}}><option value="">Select winner</option>{room.players.filter(p=>!p.folded).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><button className="primary" disabled={busy||!target||admin||transfer||room.pot===0} onClick={()=>{if(confirm('Award the entire pot to this player?'))act('award',{target})}}>Award {fmt(room.pot)} chips</button><div className="actions"><button className="outline" disabled={busy||room.pot!==0} onClick={()=>act('next')}>Next round</button><button className="outline" onClick={()=>{setAdmin(!admin);setTransfer(false);setTarget('')}}>Refill chips</button></div>{admin&&<div className="subpanel"><label>Player<select value={target} onChange={e=>setTarget(e.target.value)}><option value="">Choose player</option>{room.players.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><button className="primary" disabled={busy||!target} onClick={()=>act('refill',{target,amount:Number(amount)})}>Add {fmt(Number(amount)||0)} chips</button></div>}<button className="muted danger" disabled={busy} onClick={()=>{if(confirm('Reset all balances and clear the pot?'))act('reset')}}>Reset table</button></section>}
 <section className="panel activity"><h2>Activity</h2>{room.log.slice(0,10).map((m,i)=><p key={i}>{m}</p>)}</section><button className="muted" onClick={leave}>Leave this device's session</button></>}
 <footer>For fun only · Virtual chips have no monetary value.</footer></main>
}
