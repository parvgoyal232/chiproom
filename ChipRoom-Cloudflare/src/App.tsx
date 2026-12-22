'use client';
import {useEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react';
type Player={id:string;name:string;balance:number;folded:boolean};
type Room={code:string;host:string;starting:number;pot:number;round:number;players:Player[];log:string[];me:string;token?:string};
type Session={code:string;token:string};
type Panel='players'|'activity'|'host'|'transfer'|'menu';
const fmt=(x:number)=>x.toLocaleString('en-IN');
const initial=(name:string)=>Array.from(name.trim())[0]?.toUpperCase()||'?';
async function rpc(body:object):Promise<Room>{const r=await fetch('/api/room',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const j=await r.json() as Room & {error?:string};if(!r.ok)throw new Error(j.error||'Connection failed.');return j}

// Seats lie on a circle: every pair of adjacent players has identical spacing.
export function TableView({room}:{room:Room}){
 const count=room.players.length;
 const myIndex=room.players.findIndex(p=>p.id===room.me);
 const size=count<=4?15:count<=6?13.5:count<=10?11.5:count<=14?9.5:7.8;
 const radius=count<=4?38.5:40;
 const nameWidth=count<=6?23:count<=10?17:count<=14?13:11;
 return <div className="table-board" style={{'--seat-size':size+'%','--seat-name-width':nameWidth+'cqw'} as CSSProperties} aria-label={`Round ${room.round}, ${count} players, pot ${fmt(room.pot)} chips`}>
  <div className="felt"><div className="felt-inner">
   <div className="table-mark" aria-hidden="true">♠</div>
   <span className="round">ROUND {room.round}</span>
   <span className="potlabel">The pot</span>
   <div className={'pot'+(fmt(room.pot).length>8?' pot-long':'')}>{fmt(room.pot)}</div>
   <small>VIRTUAL CHIPS</small>
  </div></div>
  {room.players.map((p,i)=>{
    const angle=Math.PI/2+2*Math.PI*(i-(myIndex<0?0:myIndex))/count;
    const mine=p.id===room.me;
    const title=`${p.name}${mine?' (you)':''} · ${fmt(p.balance)} chips${p.folded?' · Packed':''}${p.id===room.host?' · Host':''}`;
    return <div key={p.id} className={`table-seat${mine?' is-me':''}${p.folded?' is-folded':''}`} style={{left:(50+radius*Math.cos(angle))+'%',top:(50+radius*Math.sin(angle))+'%'}} title={title} aria-label={title}>
      <div className={`seat-avatar av${i%5}`}>{initial(p.name)}</div>
      <span className="seat-name">{mine?'You':p.name}</span>
    </div>
  })}
 </div>
}
function Brand(){return <div className="brand"><span className="brand-mark" aria-hidden="true">♠</span><span>Chip<i>Room</i></span></div>}
function ToolButton({children,icon,onClick,label,active=false}:{children?:ReactNode;icon:string;onClick:()=>void;label:string;active?:boolean}){return <button className={'tool-button'+(active?' selected':'')} onClick={onClick} aria-label={label} title={label}><span className="tool-icon" aria-hidden="true">{icon}</span>{children&&<span className="tool-label">{children}</span>}</button>}
export function Modal({title,onClose,children,wide=false}:{title:string;onClose:()=>void;children:ReactNode;wide?:boolean}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const d=ref.current;if(d&&!d.open)d.showModal();return()=>{if(d?.open)d.close()}},[]);
 return <dialog aria-label={title} className={'modal'+(wide?' modal-wide':'')} ref={ref} onCancel={e=>{e.preventDefault();onClose()}} onClick={e=>{if(e.target===ref.current)onClose()}}>
   <section className="modal-inner"><div className="modal-head"><h2>{title}</h2><button className="close-button" autoFocus onClick={onClose} aria-label="Close">×</button></div><div className="modal-content">{children}</div></section>
 </dialog>
}
export default function Home(){
 const [room,setRoom]=useState<Room|null>(null),[session,setSession]=useState<Session|null>(null),[mode,setMode]=useState('create'),[name,setName]=useState(''),[code,setCode]=useState(''),[starting,setStarting]=useState('1000'),[amount,setAmount]=useState('50'),[target,setTarget]=useState(''),[winner,setWinner]=useState(''),[refill,setRefill]=useState(''),[refillAmount,setRefillAmount]=useState('100'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[online,setOnline]=useState(true),[copy,setCopy]=useState(false),[panel,setPanel]=useState<Panel|null>(null),[ready,setReady]=useState(false);
 const pending=useRef(false),revision=useRef(0);
 useEffect(()=>{try{const saved=localStorage.getItem('chiproom-session');const invite=new URLSearchParams(location.search).get('room');if(invite){setCode(invite);setMode('join')}if(saved){const s=JSON.parse(saved);if(!invite||s.code===invite)setSession(s)}}catch{}setReady(true)},[]);
 useEffect(()=>{if(!session)return;let stopped=false;let running=false;const poll=async()=>{if(running||pending.current)return;running=true;const rev=revision.current;try{const r=await rpc({action:'state',...session});if(!stopped&&!pending.current&&rev===revision.current){setRoom(r);setOnline(true)}}catch(e){if(!stopped){setOnline(false);if(!room)setError((e as Error).message)}}finally{running=false}};poll();const interval=setInterval(poll,1700);return()=>{stopped=true;clearInterval(interval)}},[session]);
 const save=(r:Room)=>{const s={code:r.code,token:r.token!};localStorage.setItem('chiproom-session',JSON.stringify(s));setSession(s);setRoom(r);setError('');setOnline(true)};
 async function enter(e:React.FormEvent){e.preventDefault();if(pending.current)return;pending.current=true;setBusy(true);setError('');try{const r=await rpc({action:mode,name,code,starting:Number(starting)});save(r)}catch(e){setError((e as Error).message)}finally{pending.current=false;setBusy(false)}}
 async function act(action:string,extra:object={}){if(!session||pending.current)return;pending.current=true;revision.current++;setBusy(true);setError('');try{const r=await rpc({action,...session,...extra});setRoom(r);setOnline(true);if(action==='transfer')setPanel(null);if(action==='award')setWinner('')}catch(e){setError((e as Error).message)}finally{pending.current=false;setBusy(false)}}
 async function share(){const url=location.origin+'/?room='+room?.code;try{if(navigator.share)await navigator.share({title:'Join my Chip Room',text:'Join our virtual chip table!',url});else{await navigator.clipboard.writeText(url);setCopy(true);setTimeout(()=>setCopy(false),2000)}}catch(e){if((e as Error).name!=='AbortError')setError('Share failed. Send the room code to your friends.')}}
 const leave=()=>{if(!confirm('Leave this device’s session? Your chips remain at the table. Save your room link before leaving.'))return;localStorage.removeItem('chiproom-session');setPanel(null);setRoom(null);setSession(null);setError('');setMode('join')};
 const open=(p:Panel)=>{setError('');setPanel(p);if(p==='transfer')setTarget('')};
 const close=()=>{setPanel(null);setError('')};
 const who=room?.players.find(p=>p.id===room.me);const host=room?.host===room?.me;
 const validAmount=Number.isSafeInteger(Number(amount))&&Number(amount)>0&&Number(amount)<=1000000;
 const canPay=validAmount&&Number(amount)<=(who?.balance||0)&&!busy;
 const validRefill=Number.isSafeInteger(Number(refillAmount))&&Number(refillAmount)>0&&Number(refillAmount)<=1000000;
 const playerOptions=(players:Player[])=>players.map(p=><option key={p.id} value={p.id}>{p.name}</option>);
 return <main className={room?'game-shell':'lobby-shell'}>
  <header className="topbar">
   <Brand/>
   {room&&<>
    <div className="room-meta"><span className="room-label">ROOM</span><strong>{room.code}</strong><span className={'live-dot'+(!online?' is-offline':'')} title={online?'Live':'Reconnecting'} aria-label={online?'Live':'Reconnecting'}/></div>
    <nav className="toolbar" aria-label="Table options">
     <ToolButton icon="+" label={copy?'Link copied':'Invite players'} onClick={share}>{copy?'Copied':'Invite'}</ToolButton>
     <ToolButton icon="♟" label="Player balances" onClick={()=>open('players')}>Players <span className="nav-count">{room.players.length}</span></ToolButton>
     <ToolButton icon="≡" label="Activity" onClick={()=>open('activity')}>Activity</ToolButton>
     {host&&<ToolButton icon="♛" label="Host controls" onClick={()=>open('host')}>Host</ToolButton>}
     <ToolButton icon="···" label="Table menu" onClick={()=>open('menu')}/>
    </nav>
   </>}
  </header>
  {!ready?<div className="loading">Loading your table…</div>:!room?
   <div className="lobby-layout">
    <section className="lobby-intro"><div className="deck-art" aria-hidden="true"><div className="deck-card back-card">K <span>♥</span><i>K</i></div><div className="deck-card front-card">A <span>♠</span><i>A</i></div><div className="deck-chip">♠</div></div><h1>Play the hand.<br/><em>Leave the cash.</em></h1><p>A shared virtual chip table for your card night.</p></section>
    <section className="lobby-form"><div className="lobby-caption">THE TABLE</div><div className="tabs"><button className={mode==='create'?'active':''} onClick={()=>{setMode('create');setError('')}}>Create table</button><button className={mode==='join'?'active':''} onClick={()=>{setMode('join');setError('')}}>Join table</button></div>
     <form onSubmit={enter}><label>Your name<input value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Parv" maxLength={24} required/></label>{mode==='create'?<label>Starting chips per player<input type="number" inputMode="numeric" min={1} max={1000000} value={starting} onChange={e=>setStarting(e.target.value)} required/></label>:<label>Room code<input value={code} onChange={e=>setCode(e.target.value.toUpperCase())} className="roominput" placeholder="8-character code" maxLength={8} required/></label>}
      {error&&<p role="alert" className="error">{error}</p>}<button className="primary" disabled={busy||!!session}>{busy||session?'Connecting…':mode==='create'?'Create table':'Join table'} <span aria-hidden="true">↗</span></button>{session&&<button type="button" className="text-button" onClick={leave}>Forget saved session</button>}</form>
    </section>
   </div>:
   <div className="game-layout">
    <section className="table-zone" aria-label="Playing table"><div className="stage-top"><span><span className="mini-dot"/> {room.players.filter(p=>!p.folded).length} in play</span><button className="stage-link" onClick={()=>open('players')}>{room.players.length} / 20 seats <span aria-hidden="true">↗</span></button></div><div className="table-stage"><TableView room={room}/></div><div className="stage-bottom">Virtual chips <span>·</span> No cash value</div></section>
    <aside className="control-deck" aria-label="Chip controls">
     <div className="wallet-top"><div><span className="eyebrow">YOUR STACK</span><div className="balance">{fmt(who?.balance||0)}<span> chips</span></div></div><div className="wallet-avatar" title={who?.name}>{initial(who?.name||'')}</div></div>
     <div className="bet-controls">
      <div className="chip-row-head"><span className="eyebrow">CHIP VALUE</span><span className="amount-hint">Tap to select</span></div>
      <div className="chips">{[10,25,50,100,500].map((n,i)=><button key={n} aria-pressed={Number(amount)===n} className={'chip chip'+i+(Number(amount)===n?' chosen':'')} onClick={()=>setAmount(String(n))}><span>{n}</span></button>)}</div>
      <label className="amount-label"><span>Amount</span><div className="stepper"><button aria-label="Decrease amount" onClick={()=>setAmount(String(Math.max(1,(Number(amount)||1)-10)))}>−</button><input aria-label="Chip amount" type="number" inputMode="numeric" min={1} max={1000000} value={amount} onChange={e=>setAmount(e.target.value)}/><button aria-label="Increase amount" onClick={()=>setAmount(String(Math.min(1000000,(Number(amount)||0)+10)))}>+</button></div></label>
     </div>
     <div className="deck-actions"><button className="primary bet-button" disabled={!canPay||who?.folded} onClick={()=>act('bet',{amount:Number(amount)})}><span>Add to pot</span><strong>{fmt(Number(amount)||0)} <span aria-hidden="true">↗</span></strong></button>
      <div className="actions"><button className="secondary fold-button" disabled={busy||who?.folded} onClick={()=>act('fold')}><span aria-hidden="true">×</span> {who?.folded?'Packed':'Pack / Fold'}</button><button className="secondary" disabled={busy} onClick={()=>open('transfer')}><span aria-hidden="true">⇄</span> Send chips</button></div></div>
     {error&&!panel&&<div role="alert" className="toast"><span>{error}</span><button aria-label="Dismiss error" onClick={()=>setError('')}>×</button></div>}
    </aside>
   </div>}
  {room&&panel&&<Modal title={{players:'At the table',activity:'Activity',host:'Host controls',transfer:'Send chips',menu:'Table options'}[panel]} onClose={close} wide={panel==='host'||panel==='players'}>
   {panel==='players'&&<div className="player-grid">{room.players.map((p,i)=><div className={'player'+(p.folded?' packed':'')} key={p.id}><div className={'avatar av'+i%5}>{initial(p.name)}</div><div className="pname"><strong>{p.name} {p.id===room.me&&<span>(you)</span>}</strong><small>{p.folded?'Packed':p.id===room.host?'Host':'In play'}</small></div><b>{fmt(p.balance)}</b></div>)}</div>}
   {panel==='activity'&&<div className="activity">{room.log.length?room.log.slice(0,20).map((m,i)=><p key={i}><span className="log-dot"/>{m}</p>):<p>No activity yet.</p>}</div>}
   {panel==='transfer'&&<div className="dialog-form"><label>Send to<select value={target} onChange={e=>setTarget(e.target.value)}><option value="">Select player</option>{playerOptions(room.players.filter(p=>p.id!==room.me))}</select></label><label>Chip amount<input type="number" min={1} max={1000000} inputMode="numeric" value={amount} onChange={e=>setAmount(e.target.value)}/></label><button className="primary" disabled={!canPay||!target} onClick={()=>act('transfer',{target,amount:Number(amount)})}>Send {fmt(Number(amount)||0)} chips <span>↗</span></button></div>}
   {panel==='host'&&host&&<><div className="host-grid"><section><h3>Award the pot</h3><label>Winner<select value={winner} onChange={e=>setWinner(e.target.value)}><option value="">Select winner</option>{playerOptions(room.players.filter(p=>!p.folded))}</select></label><button className="primary" disabled={busy||!winner||room.pot===0||!room.players.some(p=>p.id===winner&&!p.folded)} onClick={()=>{if(confirm('Award the entire pot to this player?'))act('award',{target:winner})}}>Award {fmt(room.pot)} <span>↗</span></button></section><section><h3>Refill a stack</h3><label>Player<select value={refill} onChange={e=>setRefill(e.target.value)}><option value="">Select player</option>{playerOptions(room.players)}</select></label><label>Chips<input type="number" min={1} max={1000000} inputMode="numeric" value={refillAmount} onChange={e=>setRefillAmount(e.target.value)}/></label><button className="secondary" disabled={busy||!refill||!validRefill} onClick={()=>act('refill',{target:refill,amount:Number(refillAmount)})}>Refill {fmt(Number(refillAmount)||0)}</button></section></div><div className="host-footer"><button className="secondary" disabled={busy||room.pot!==0} onClick={()=>act('next')}>Next round →</button><button className="text-button danger" disabled={busy} onClick={()=>{if(confirm('Reset all balances and clear the pot?'))act('reset')}}>Reset table</button></div></>}
   {panel==='menu'&&<div className="dialog-form"><p className="menu-room">Room <strong>{room.code}</strong></p><button className="secondary" onClick={share}>{copy?'Link copied':'Invite friends'}</button><button className="secondary" onClick={()=>open('players')}>Player balances</button><button className="secondary" onClick={()=>open('activity')}>Activity</button>{host&&<button className="secondary" onClick={()=>open('host')}>Host controls</button>}<button className="text-button danger" onClick={leave}>Leave this device's session</button></div>}
   {error&&<p role="alert" className="error">{error}</p>}
  </Modal>}
 </main>
}
