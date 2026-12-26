import { SQUAD, FIX, MATCHES } from './data.js';
import { link, siteNames } from './embed.js';
// --- Server connection. It gives the rest of the page the same db calls whichever version it runs in.
let rev='',subs=[],cur={},docs={},onMe=()=>{},onFail=()=>{},waiting=false,busyP=null,meId=null;
async function call(path,body){let r;try{r=await fetch('/api/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})}catch{throw new Error('No connection. Try again.')}const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'Something went wrong. Try again.');return j}
const snapOf=k=>({docs:(docs[k]||[]).map(d=>({id:d.id,data:()=>d}))}),oneOf=k=>({exists:!!cur[k],data:()=>cur[k]});
function poll(){return busyP??=(async()=>{try{const r=await fetch('/api/state?r='+encodeURIComponent(rev));if(!r.ok)throw 0;const s=await r.json();cur=s.live||{};meId=s.me.id;if(s.docs){docs=s.docs;rev=String(s.rev)}
 for(const x of subs)if(x.one)x.f(oneOf(x.k));else if(s.docs)x.f(snapOf(x.k));onMe(s.me);return s}catch{if(!Object.keys(docs).length)for(const x of subs)x.err?.();return null}finally{busyP=null}})()}
const put=async(op,path,data)=>{try{const r=await call('write',{op,path,data});waiting=!!r.wait}catch(e){onFail(e.message);throw e}await poll()};
const coll=k=>({orderBy(){return this},limit(){return this},onSnapshot(f,err){subs.push({k,f,err});if(docs[k])f(snapOf(k))}});
const use=async n=>n==='db'?{collection:coll,doc:p=>({set:d=>put('set',p,d),update:d=>put('update',p,d),delete:()=>put('delete',p),onSnapshot(f,err){const k=p.split('/')[1];subs.push({k,f,err,one:true});f(oneOf(k))}})}:{id:async()=>first?.me.id||'anon',isOwner:async()=>!!first?.me.owner,can:async()=>true,canEdit:async()=>!!first?.me.owner};
{let last=Date.now();setInterval(()=>{if(document.hidden)return;const live=location.hash==='#live'&&cur.current?.status==='live',gap=live?5000:location.hash==='#board'?15000:45000;if(Date.now()-last>=gap){last=Date.now();poll()}},1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll()})}

const $=i=>document.getElementById(i),el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const S=SQUAD.map(([id,n,name,s,p,age,nat,h,from,ap,m,g,a,x,r,t,pa,bio])=>({id,n,name,s,p,age,nat,h,from,ap,m,g,a,x,r,t,pa,bio}));
const P=Object.fromEntries(S.map(p=>[p.id,p]));
const shirt=p=>{const k=p.p==='Goalkeeper',b=k?'#ffd84a':'#7b1242',b2=k?'#eec02c':'#651038',s=k?'#ffd84a':'#9ed0f7',s2=k?'#dcae1c':'#74b3e2',c=k?'#21040f':'#fff';return `<svg viewBox="0 0 220 210" aria-hidden="true"><path d="M70 14 18 42 4 98l38 12 18-36z" fill="${s}"/><path d="M150 14l52 28 14 56-38 12-18-36z" fill="${s2}"/><path d="M70 14q40 24 80 0l18 14-8 172H60L52 28z" fill="${b}"/><path d="M140 20l10-6 18 14-8 172h-34z" fill="${b2}"/><path d="M70 14q40 40 80 0l-8-5q-32 26-64 0z" fill="${s}"/><text x="110" y="142" text-anchor="middle" font-family="Archivo,Arial,sans-serif" font-weight="900" font-size="80" letter-spacing="-3" fill="${c}">${p.n}</text></svg>`};
// tactics: x,y in % (attack up)
const lines='<svg viewBox="0 0 68 88" preserveAspectRatio="none" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width=".35"><path d="M2 2H66V86H2zM2 44H66M14 2V16H54V2M25 2V7H43V2M14 86V72H54V86M25 86V81H43V86"/><circle cx="34" cy="44" r="8.5"/></svg>';
const START={suzuki:[50,91],cash:[83,72],'harwood-bellis':[62,76],mings:[38,76],maatsen:[17,72],kamara:[37,56],barkley:[63,56],mcginn:[82,34],buendia:[50,37],manzambi:[18,34],jackson:[50,16]};
const PH=[
{b:'Starting shape',t:'4-2-3-1',x:'McGinn started on the right, Manzambi on the left and Buendía behind Jackson. Barkley came in beside Kamara for the suspended Gomes, and Mings replaced Torres.',p:START},
{b:'Beating the press',t:'Short passes out',x:'Leeds pushed Longstaff up beside Wilson and Calvert-Lewin to press with three. Villa kept their passes short, with McGinn drifting inside to give an extra option.',p:{suzuki:[50,91],cash:[86,68],'harwood-bellis':[65,79],mings:[35,79],maatsen:[14,68],kamara:[40,65],barkley:[58,63],mcginn:[66,48],buendia:[45,45],manzambi:[14,42],jackson:[50,26]},h:['kamara','barkley','mcginn']},
{b:'Attacking',t:'Loaded to the left',x:'Manzambi held the width on the left and Buendía moved across to join him, so most of the danger came down that side.',p:{suzuki:[50,89],cash:[79,55],'harwood-bellis':[62,68],mings:[38,68],maatsen:[23,50],kamara:[42,55],barkley:[57,50],mcginn:[70,33],buendia:[36,29],manzambi:[12,26],jackson:[50,14]},h:['manzambi','buendia']},
{b:'Goal 1',t:'16 minutes: Jackson finishes first time',x:'Villa broke quickly. Manzambi curled the ball in with the outside of his boot, and Jackson beat the offside trap and swept it past Trafford with his left foot.',p:{suzuki:[50,89],cash:[80,58],'harwood-bellis':[62,68],mings:[38,68],maatsen:[19,54],kamara:[42,54],barkley:[58,51],mcginn:[70,33],buendia:[40,33],manzambi:[22,29],jackson:[48,14]},h:['manzambi','jackson'],l:'M17 22Q23 12 30 12M34 9L36 3'},
{b:'Goal 2',t:'28 minutes: Gruev\'s own goal',x:'A gift. Ilia Gruev turned to pass back from about 30 yards without seeing that Trafford had moved to the side, and the ball rolled into an empty net.',p:{suzuki:[50,88],cash:[78,54],'harwood-bellis':[62,66],mings:[38,66],maatsen:[21,52],kamara:[41,51],barkley:[59,48],mcginn:[70,33],buendia:[50,38],manzambi:[24,31],jackson:[60,23]},l:'M31 26Q30 13 34 3'},
{b:'Seeing it out',t:'Fresh legs, same shape',x:'Leeds improved after the break, but Okafor shot over and Nmecha shot wide. Villa used all five subs. The match data doesn\'t give a new shape, so this shows like-for-like changes.',p:{suzuki:[50,91],'wan-bissaka':[83,72],'harwood-bellis':[62,76],mings:[38,76],ruggeri:[17,72],kamara:[37,56],barkley:[63,56],mbaye:[82,34],hemmings:[50,37],manzambi:[18,34],madjo:[50,16]},h:['wan-bissaka','mbaye','madjo','ruggeri','hemmings']}];
const allIds=[...new Set(PH.flatMap(q=>Object.keys(q.p)))];
const dot=(id,xy)=>`<a class="pl" data-i="${id}" href="#player-${id}" style="left:${xy[0]}%;top:${xy[1]}%"><i>${P[id].n}</i>${P[id].s}</a>`;
$('mini').innerHTML=lines+Object.entries(START).map(e=>dot(...e)).join('');
$('pitch').innerHTML=lines+'<svg viewBox="0 0 68 88" preserveAspectRatio="none"><defs><marker id="ar" viewBox="0 0 6 6" refX="4" refY="3" markerWidth="4.5" markerHeight="4.5" orient="auto"><path d="M0 0 6 3 0 6z" fill="#ffe45c"/></marker></defs><g id="arrows" fill="none" stroke="#ffe45c" stroke-width=".8" stroke-dasharray="2 1.2"></g></svg>'+allIds.map(i=>dot(i,START[i]||[50,60])).join('');
const phase=k=>{const q=PH[k];[...$('phase').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===k));$('nt').textContent=q.t;$('nx').textContent=q.x;$('arrows').innerHTML=(q.l||'').split('M').filter(Boolean).map(d=>`<path d="M${d}" marker-end="url(#ar)"/>`).join('');
for(const a of $('pitch').querySelectorAll('.pl')){const v=q.p[a.dataset.i];a.style.opacity=v?1:0;a.style.visibility=v?'':'hidden';if(v){a.style.left=v[0]+'%';a.style.top=v[1]+'%'}a.classList.toggle('hot',!!q.h?.includes(a.dataset.i))}};
PH.forEach((q,i)=>{const b=el('button','',q.b);b.type='button';b.onclick=()=>phase(i);$('phase').append(b)});phase(0);
$('ms').innerHTML=[['Possession',59,41,'%'],['Shots',20,9,''],['On target',6,4,''],['Corners',5,5,''],['Fouls',9,13,''],['Offsides',1,2,''],['Yellow cards',3,2,'']].map(([l,a,b,u])=>`<div class="st"><span>${a}${u}</span><span>${l}</span><span>${b}${u}</span><div><i style="flex:${a}"></i><i style="flex:${b}"></i></div></div>`).join('');
$('tl').innerHTML=[[16,'Goal. Jackson finishes Manzambi\'s cross first time.'],[23,'Melvin Bard is booked for pulling back McGinn.'],[28,'Own goal. Gruev\'s back-pass rolls past Trafford.'],[31,'Cash is booked.'],[59,'Kamara is booked.'],[62,'Leeds bring on Okafor and James.'],[66,'Wan-Bissaka replaces Cash, and Mbaye replaces Buendía.'],[74,'Leeds bring on Nmecha for Wilson.'],[75,'Barkley is booked.'],[77,'Madjo replaces Jackson.'],[78,'Okafor is booked.'],['90+2','Ruggeri replaces Maatsen, and Hemmings replaces McGinn.'],['FT','Villa win 2–0, their third clean sheet in a row.']].map(([m,t])=>`<li><b>${m}${m==='FT'?'':"'"}</b><span>${t}</span></li>`).join('');
// squad pages
const tile=(p,x)=>`<a class="pc" href="#player-${p.id}">${shirt(p)}<b>${p.name}</b><span>${x||p.p}</span></a>`;
$('form').innerHTML=[['jackson','9 goals'],['alysson','8 goals'],['manzambi','7 assists'],['mcginn','5 assists']].map(([i,x])=>tile(P[i],x)).join('');
let pos='All';const list=()=>{const k=$('sort').value,L={g:'goals',a:'assists',m:'minutes',r:'rating'};$('cards').innerHTML=S.filter(p=>pos==='All'||p.p===pos).sort((a,b)=>k==='n'?a.n-b.n:(b[k]||0)-(a[k]||0)||a.n-b.n).map(p=>tile(p,k==='n'?'':p[k]==null?'No rating yet':(k==='r'?p.r.toFixed(2):p[k].toLocaleString('en-GB'))+' '+L[k])).join('')};
['All','Goalkeeper','Defender','Midfielder','Forward'].forEach(c=>{const b=el('button','',c==='All'?c:c+'s');b.type='button';b.setAttribute('aria-pressed',c===pos);b.onclick=()=>{pos=c;for(const x of $('pos').children)x.setAttribute('aria-pressed',x===b);list()};$('pos').append(b)});$('sort').onchange=list;list();
const LM={suzuki:'Started, 90 minutes and a clean sheet.',cash:'Started. Booked, off after 66 minutes.','harwood-bellis':'Started, 90 minutes.',mings:'Started, 90 minutes.',maatsen:'Started, off in stoppage time.',kamara:'Started, 90 minutes. Booked.',barkley:'Started, 90 minutes. Most touches on the pitch, with 84. Booked.',mcginn:'Started, off in stoppage time.',buendia:'Started, off after 66 minutes.',manzambi:'Started, 90 minutes. Set up the first goal.',jackson:'Started. Scored after 16 minutes, off after 77.','wan-bissaka':'Came on after 66 minutes.',mbaye:'Came on after 66 minutes.',madjo:'Came on after 77 minutes.',ruggeri:'Came on in stoppage time.',hemmings:'Came on in stoppage time.',torres:'On the bench, not used.',bizot:'On the bench, not used.',bogarde:'On the bench, not used.',cisse:'On the bench, not used.',gomes:'Suspended.',onana:'Out injured.'};
const ord=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');
const bar=(p,l,k,f)=>{const v=p[k],mx=Math.max(...S.map(s=>s[k]||0));if(v==null)return'';const rk=S.filter(s=>(s[k]||0)>v).length+1;return `<div class="bar"><p><span>${l}</span><span>${f?f(v):v.toLocaleString('en-GB')}${v?' <span class="small">'+ord(rk)+' in squad</span>':''}</span></p><div><i style="width:${v/mx*100}%"></i></div></div>`};
function player(p){const i=S.indexOf(p),a=S[(i+S.length-1)%S.length],b=S[(i+1)%S.length],gk=p.p==='Goalkeeper';
$('pbox').innerHTML=`<a href="#squad">All players</a><div class="ph"><div><span class="tag">Number ${p.n}</span><span class="tag">${p.p}</span><h1>${p.name}</h1><p>${p.bio}</p></div>${shirt(p)}</div>
<div class="nums">${[[p.ap,'Appearances'],[p.m.toLocaleString('en-GB'),'Minutes'],...(gk?[]:[[p.g,'Goals'],[p.a,'Assists']]),[p.r==null?'–':p.r.toFixed(2),'Average rating']].map(([v,l])=>`<div class="card"><b>${v}</b>${l}</div>`).join('')}</div>
<div class="two"><div class="card"><h2>Season so far</h2>${p.ap?(gk?'':bar(p,'Goals','g')+bar(p,'Assists','a')+bar(p,'Expected goals (xG)','x',v=>v.toFixed(2)))+bar(p,'Minutes','m')+bar(p,'Tackles','t')+bar(p,'Passes','pa')+(!gk&&p.m>=270?`<p style="margin-top:18px"><strong>${((p.g+p.a)/p.m*90).toFixed(2)}</strong> goals and assists per 90 minutes</p>`:''):'<p style="margin-top:12px">No Premier League appearances yet this season.</p>'}<p class="small" style="margin-top:14px">Premier League 2026–27, first 16 matches. Bars compare with the squad's best.</p></div>
<div style="display:grid;gap:20px"><div class="card"><h2>Profile</h2><dl><dt>Age</dt><dd>${p.age}</dd><dt>Plays for</dt><dd>${p.nat}</dd>${p.h?`<dt>Height</dt><dd>${p.h}</dd>`:''}<dt>Signed from</dt><dd>${p.from}</dd></dl></div><div class="card"><h2>Against Leeds</h2><p style="margin-top:10px">${LM[p.id]||'Did not play.'}</p><a class="btn" style="margin-top:14px" href="#match">See the tactics</a></div><div class="card"><h2>Have your say</h2><p style="margin-top:10px">How has ${p.s} played this season?</p><button type="button" id="talk" style="margin-top:14px">Start a topic</button></div></div></div>
<div class="pn"><a class="btn" href="#player-${a.id}" aria-label="Previous player, ${a.name}">${a.s}</a><a class="btn" href="#player-${b.id}" aria-label="Next player, ${b.name}">${b.s}</a></div>`;
$('talk').onclick=()=>{location.hash='board';$('cat').value='Players';$('title').value='How has '+p.s+' played this season?';$('title').dispatchEvent(new Event('input',{bubbles:true}))}}
function route(){let h=location.hash.slice(1),v=h;if(h.startsWith('player-')&&P[h.slice(7)]){player(P[h.slice(7)]);v='player'}if(h.startsWith('past-')&&typeof openPast==='function'&&openPast(h.slice(5)))v='past';if(!['home','live','match','squad','player','board','fixtures','past','account','rules','owner'].includes(v))v='home';for(const s of document.querySelectorAll('main>.v'))s.hidden=s.id!=='v-'+v;for(const a of document.querySelectorAll('nav a')){const on=a.hash==='#'+(v==='player'?'squad':v==='past'?'fixtures':v);on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')}scrollTo(0,0)}
let openPast=null;addEventListener('hashchange',route);if(!location.hash.startsWith('#past-'))route();
// Merge in fixtures and results from the live data service, when it's connected
const first=await poll();
// matches: id, UTC kick-off, opponent, home?, competition
const F=FIX.map(([id,t,o,h,c])=>({id,t:new Date(t),o,h,c}));
const dm=d=>d.toLocaleDateString('en-GB',{timeZone:'Europe/London',day:'numeric',month:'short'}),R=MATCHES.map(m=>({...m,t:+new Date(m.date+'T15:00Z')}));
{const like=(a,b)=>{a=a.toLowerCase();b=b.toLowerCase();return a.includes(b)||b.includes(a)};
for(const f of first?.fx||[]){const t=new Date(f.t);if(/^(FT|AET)/.test(f.s)){const d=t.toLocaleDateString('en-GB',{timeZone:'Europe/London',day:'numeric',month:'short'});{const n=F.findIndex(x=>like(x.o,f.o)&&x.h===f.h&&Math.abs(x.t-t)<12*864e5);if(n>=0)F.splice(n,1)}if(!R.some(r=>dm(new Date(r.t))===d))R.push({id:f.id,o:f.o,h:f.h,s:f.g.join('–'),r:f.g[0]>f.g[1]?'w':f.g[0]<f.g[1]?'l':'d',c:f.c,t:f.t})}
 else{const m=F.find(x=>like(x.o,f.o)&&x.h===f.h&&Math.abs(x.t-t)<12*864e5);m?m.t=t:F.push({id:f.id,t,o:f.o,h:f.h,c:f.c})}}
F.sort((a,b)=>a.t-b.t);R.sort((a,b)=>b.t-a.t)}
const fmt=(d,o)=>d.toLocaleString('en-GB',{timeZone:'Europe/London',...o}),now=()=>Date.now(),ha=h=>h?'Home':'Away';
const li=(a,b,c,d,k)=>{const l=el('li'),m=el('div');l.append(el('span','small',a));m.append(el('b','',b),el('span','small',c));l.append(m,el('strong',k,d));return l};
const up=F.filter(m=>+m.t+72e5>now());
$('fx').append(...(up.length?up.map(m=>li(fmt(m.t,{day:'numeric',month:'short'}),m.o,ha(m.h)+', '+m.c,fmt(m.t,{hour:'2-digit',minute:'2-digit'}))):[el('li','','See avfc.co.uk for the latest fixtures.')]));
$('rs').append(...R.map(r=>{const l=li(dm(new Date(r.t)),'',ha(r.h)+', '+r.c,r.s,r.r),a=el('a','',r.o);a.href='#past-'+r.id;l.querySelector('b').append(a);return l}));
if(up[0]){const m=up[0],live=+m.t<=now(),b=el('a','btn',live?'Talk about it':'Predict the score');b.href='#board';b.style.cssText='background:#21040f;color:#fff;margin-top:14px';$('next').append(el('p','',live?'On now':'Next match'),el('h2','',m.h?'Villa v '+m.o:m.o+' v Villa'),el('p','',fmt(m.t,{weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})+', '+m.c),b)}
// board
const C=['Match day','Transfers','Tactics','Women\'s team','Players','History','Off topic'];
$('cat').append(...C.map(c=>el('option','',c)));
let tab='All',db=null,me=null,nm='',pics=[],owner=false,write=false,posts=[],replies=[],ups=[],preds=[];
['All',...C].forEach(c=>{const b=el('button','',c);b.type='button';b.setAttribute('aria-pressed',c===tab);b.onclick=()=>{tab=c;for(const x of $('tabs').children)x.setAttribute('aria-pressed',x===b);draw()};$('tabs').append(b)});
[['Match day','Who has been Villa\'s best player this season?'],['Transfers','Who should we sign in January?'],['History','What was your first match at Villa Park?']].forEach(([c,q])=>{const b=el('button','quiet',q);b.type='button';b.onclick=()=>{$('cat').value=c;$('title').value=q;$('title').dispatchEvent(new Event('input',{bubbles:true}));if(nm)$('body').focus();else location.hash='account'};$('starters').append(b)});
const uid=()=>now().toString(36)+Math.random().toString(36).slice(2,8);
const ago=t=>{const m=Math.max(0,Math.round((now()-t)/6e4));return m<1?'just now':m<60?m+' min ago':m<1440?Math.floor(m/60)+' h ago':fmt(new Date(t),{day:'numeric',month:'short',year:'numeric'})};
const str=v=>typeof v==='string'?v:'';
let fail='That didn\'t save. Try again.';onFail=m=>fail=m;
const del=(b,go)=>{b.type='button';b.onclick=async()=>{if(b.textContent!=='Tap again to delete'){b.textContent='Tap again to delete';setTimeout(()=>b.textContent='Delete',4000);return}b.disabled=true;try{await go()}catch{b.disabled=false;b.textContent='Couldn\'t delete'}}};
const mod=(x,path)=>{const w=el('span','row');w.style.marginTop='0';const b=(t,go)=>{const k=el('button','quiet',t);k.type='button';k.onclick=()=>go(k);w.append(k)};
 if(x.wait!==undefined&&!owner)w.append(el('span','small',x.wait===2?'Hidden while the owner checks it.':'Waiting for approval.'));
 if(owner&&x.wait!==undefined)b('Approve',k=>act(k,{do:'approve',path}));
 if(owner&&x.u!==me)b('Ban',k=>{if(k.textContent!=='Tap again to ban'){k.textContent='Tap again to ban';setTimeout(()=>k.isConnected&&(k.textContent='Ban'),4000);return}act(k,{do:'ban',path})});
 if(!owner&&x.u!==me)b('Report',async k=>{k.disabled=true;try{await call('report',{path});k.textContent='Reported'}catch(e){k.disabled=false;k.textContent=e.message}});return w};
const act=async(k,d)=>{k.disabled=true;try{await call('admin',d);await poll()}catch(e){k.disabled=false;k.textContent=e.message}};
const mine=x=>owner||(me&&x.u===me),els=new Map();
function make(p){
 const a=el('article','topic'),meta=el('p','small'),h=el('h3','',str(p.title)),tx=el('p','text',str(p.body)),r=el('div','row'),u=el('button','quiet'),q=el('button','quiet'),x=el('button','quiet','Delete'),box=el('div'),list=el('div'),f=el('form'),ta=el('textarea'),s=el('button','','Reply'),n=el('p','small');
 u.type=q.type='button';box.hidden=true;q.setAttribute('aria-expanded','false');q.onclick=()=>{box.hidden=!box.hidden;q.setAttribute('aria-expanded',!box.hidden)};
 u.onclick=async()=>{if(!me)return;const d=db.doc('ups/'+p.id+'_'+me),on=ups.some(v=>v.p===p.id&&v.u===me);u.disabled=true;try{on?await d.delete():await d.set({p:p.id,u:me})}catch{n.textContent=fail;box.hidden=false}u.disabled=false};
 del(x,async()=>{await db.doc('posts/'+p.id).delete()});
 ta.rows=2;ta.maxLength=1000;ta.required=true;ta.setAttribute('aria-label','Your reply');ta.placeholder='Write a reply';
 f.append(ta,s,n);f.onsubmit=async e=>{e.preventDefault();const b=ta.value.trim();if(!b)return;s.disabled=true;try{await db.doc('replies/'+uid()).set({p:p.id,body:b});ta.value='';n.textContent=waiting?'Sent. It will show once the site owner approves it.':''}catch{n.textContent=fail}s.disabled=false};
 const md=el('span','row');r.append(u,q,x,md);box.append(list,f);a.append(meta,h,tx,r,box);return{a,meta,u,q,x,list,f,md}}
function draw(){
 const s=$('find').value.trim().toLowerCase(),seen=new Set(),show=posts.filter(p=>(tab==='All'||p.cat===tab)&&(!s||(str(p.title)+str(p.body)).toLowerCase().includes(s)));
 show.forEach((p,i)=>{seen.add(p.id);let e=els.get(p.id);if(!e){e=make(p);els.set(p.id,e)}
  const rs=replies.filter(r=>r.p===p.id),us=ups.filter(v=>v.p===p.id);
  e.meta.textContent=str(p.cat)+', by '+str(p.by)+', '+ago(+p.t);e.u.textContent='Up the Villa '+us.length;e.u.setAttribute('aria-pressed',us.some(v=>v.u===me));e.u.disabled=!write;e.q.textContent=rs.length?rs.length+(rs.length===1?' reply':' replies'):'Reply';e.x.hidden=!mine(p);e.f.hidden=!write;{const g=[p.wait,owner,me,p.u].join();if(e.g!==g){e.g=g;e.md.replaceChildren(mod(p,'posts/'+p.id))}}
  const k=rs.map(r=>r.id+r.wait).join()+owner+me;if(e.k!==k){e.k=k;e.list.replaceChildren(...rs.map(r=>{const d=el('div','reply');d.append(el('p','small',str(r.by)+', '+ago(+r.t)),el('p','text',str(r.body)));if(mine(r)){const b=el('button','quiet','Delete');del(b,()=>db.doc('replies/'+r.id).delete());d.append(b)}d.append(mod(r,'replies/'+r.id));return d}))}
  if($('topics').children[i]!==e.a)$('topics').insertBefore(e.a,$('topics').children[i]||null)});
 for(const[id,e]of els)if(!seen.has(id)){e.a.remove();if(!posts.some(p=>p.id===id))els.delete(id)}
 $('empty').hidden=posts.length>0;$('none').hidden=!posts.length||show.length>0}
$('find').oninput=draw;
$('post').onsubmit=async e=>{e.preventDefault();const g=i=>$(i).value.trim();if(!g('title')||!g('body'))return;$('send').disabled=true;try{await db.doc('posts/'+uid()).set({title:g('title'),body:g('body'),cat:$('cat').value});for(const i of['title','body']){$(i).value='';$(i).dispatchEvent(new Event('input',{bubbles:true}))}$('msg').textContent=waiting?'Sent. It will show once the site owner approves it.':'Posted.'}catch{$('msg').textContent=fail}$('send').disabled=false};
// predictions
const pm=F.find(m=>+m.t>now());
if(pm){const H=pm.h?'Villa':pm.o,A=pm.h?pm.o:'Villa';$('pwho').textContent=H+' v '+A+', '+fmt(pm.t,{weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})+'. You can change yours until kick-off.';$('phl').textContent=H;$('pal').textContent=A}else $('predict').hidden=true;
function drawP(){if(!pm)return;const l=preds.filter(p=>p.m===pm.id);$('plist').replaceChildren(...l.slice(0,40).map(p=>el('li','',str(p.by)+' '+(+p.h||0)+'–'+(+p.a||0))));if(!l.length)$('plist').append(el('li','','No predictions yet.'))}
drawP();
$('pf').onsubmit=async e=>{e.preventDefault();if(+pm.t<=now()){$('pm').textContent='This match has kicked off.';return}$('ps').disabled=true;try{await db.doc('predictions/'+pm.id+'_'+me).set({m:pm.id,h:+$('ph').value,a:+$('pa').value});$('pm').textContent=waiting?'Saved. Others see it once the site owner approves you.':'Prediction saved.'}catch{$('pm').textContent=fail}$('ps').disabled=false};
// live match
let L=null,chat=[];
const bars=o=>o.map(([l,a,b,u])=>`<div class="st"><span>${+a||0}${u?'%':''}</span><span></span><span>${+b||0}${u?'%':''}</span><div><i style="flex:${+a||0}"></i><i style="flex:${+b||0}"></i></div></div>`).join('');
const clock=()=>{const st=L.status;if(st==='pre')return'Kick-off '+fmt(new Date(L.ko),{hour:'2-digit',minute:'2-digit'});if(st==='ft')return'Full time';if(st==='ht')return'Half-time';if(!L.ca)return"In play, "+str(L.min)+"'";let c=Math.max(0,+L.cs+(now()-L.ca)/1e3);const m=Math.floor(c/60),x=String(Math.floor(c%60)).padStart(2,'0'),cap=L.half===1?45:90;return m>=cap?cap+':00 +'+(m-cap)+':'+x:m+':'+x};
let B=null,tr=[],side='v',driving=false,busy=false,wait=null;
function drawB(){if(!L)return;const f=B&&B.m===L.id&&now()-B.t<60000&&L.status==='live',v=B?.s!=='o',who=v?'Villa':str(L.opp),bn=$('ban'),z=$('zone');
 $('ball').hidden=!f;
 if(f&&B.feed){const x=Math.min(98,Math.max(2,+B.x||0)),y=Math.min(98,Math.max(2,+B.y||0)),o=str(L.opp),end=!B.known?'':y<27?'v':y>73?'o':'',s=B.da==='v'||B.da==='o'?B.da:end;$('ball').style.left=x+'%';$('ball').style.top=y+'%';bn.className=s;z.className=s?s+(B.da?' hot':''):'';$('bt').textContent=B.da?'Dangerous attack, '+(s==='v'?'Villa':o):end==='v'?'Ball near the '+o+' goal':end==='o'?'Ball near the Villa goal':'Ball in play';$('bs').textContent='About 15s behind';$('trail').innerHTML='<polyline points="'+(B.tr||[]).map(p=>(+p[0]||0)+','+(+p[1]||0)).join(' ')+'" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>'}
 else if(f){const x=Math.min(98,Math.max(2,+B.x||0)),y=Math.min(98,Math.max(2,+B.y||0)),d=v?y:100-y,k=str(B.k)||(d<24&&x>12&&x<88?'Dangerous attack':d<46?'Attack':'In possession'),hot=k==='Dangerous attack'||k==='Shot';
  $('ball').style.left=x+'%';$('ball').style.top=y+'%';bn.className=v?'v':'o';$('bt').textContent=k+', '+who;$('bs').textContent=Math.max(0,Math.round((now()-B.t)/1e3))+'s ago';z.className=d<46||k==='Shot'||k==='Corner'?(v?'v':'o')+(hot?' hot':''):'';
  if(!tr.length||tr.at(-1)[2]!==B.t)tr=[...tr.slice(-4),[x,y,B.t]];$('trail').innerHTML='<polyline points="'+tr.map(p=>p[0]+','+p[1]).join(' ')+'" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>'}
 else{tr=[];$('trail').innerHTML='';bn.className='';z.className='';$('bt').textContent=L.status==='live'?'No ball position right now':clock();$('bs').textContent=''}}
async function sendB(b){if(busy){wait=b;return}busy=true;try{await db.doc('live/ball').set(b);$('dm').textContent='Sent.'}catch{$('dm').textContent='That didn\'t send. Try again.'}busy=false;if(wait){const w=wait;wait=null;sendB(w)}}
const setS=(s,on=true)=>{side=s;driving=on;$('wrapp').classList.toggle('on',on);$('dv').setAttribute('aria-pressed',on&&s==='v');$('do').setAttribute('aria-pressed',on&&s==='o');$('dm').textContent=on?'Tap the pitch where the ball is.':''};
$('dv').onclick=()=>setS('v');$('do').onclick=()=>setS('o');$('dx').onclick=()=>setS(side,false);
$('ov').onclick=e=>{if(!driving||!L)return;const q=$('ov').getBoundingClientRect();sendB({m:L.id,x:Math.round((e.clientX-q.left)/q.width*100),y:Math.round((e.clientY-q.top)/q.height*100),s:side,k:'',t:now()})};
for(const b of document.querySelectorAll('[data-k]'))b.onclick=()=>{if(!L)return;const k=b.dataset.k,f=B&&now()-B.t<60000,v=side==='v';sendB({m:L.id,x:k==='Corner'?(f&&B.x<50?3:97):f?B.x:50,y:k==='Corner'?(v?3:97):f?B.y:v?20:80,s:side,k,t:now()})};
setInterval(()=>{if(!L)return;$('lst').textContent=clock();drawB()},1000);
function drawL(){
 if(!L){$('lwait').textContent='No match is loaded yet.';return}
 $('lwait').hidden=true;$('lwrap').hidden=false;const o=str(L.opp),st=L.status,g=[+L.gv||0,+L.go||0],mins=(now()-L.t)/6e4,old=(st==='live'||st==='ht')&&mins>12;
 const s=clock();
 $('lst').textContent=s;$('lh').textContent=L.home?'Villa':o;$('la').textContent=L.home?o:'Villa';$('lsc').textContent=(L.home?g:[g[1],g[0]]).join('–');$('linfo').textContent=str(L.info);
 $('lup').textContent=(st==='ft'?'Final update ':'Last updated ')+fmt(new Date(L.t),{hour:'2-digit',minute:'2-digit'})+(old?'. This may be out of date.':st==='ft'?'.':'. This page refreshes itself when a new update arrives.');
 $('lev').replaceChildren(...[...(L.ev||[])].reverse().map(e=>{const l=el('li');l.append(el('b','',str(e.m)+"'"),el('span','',str(e.t)));return l}));
 $('lon').textContent=o;$('lms').innerHTML=bars((L.st||[]).map(e=>[e.l,e.v,e.o,e.p]));[...$('lms').children].forEach((x,i)=>x.children[1].textContent=str(L.st[i].l));
 $('lpitch').innerHTML=lines+Object.entries(L.xn?Object.fromEntries(Object.entries(L.xn).map(([n,p])=>[S.find(q=>q.n===+n)?.id,p])):L.xi||{}).filter(([i,p])=>P[i]&&Array.isArray(p)).map(([i,p])=>dot(i,[+p[0]||0,+p[1]||0])).join('');$('lform').textContent='Villa attack up the page. '+str(L.form)+''+(L.feed?'':' The clock runs between updates, so it can be slightly out.');
 {const p=L.pr||{},a=+p.v||0,b=+p.o||0;$('prt').textContent=str(p.t)||'Shown after the next update.';$('pv').style.flex=a+b?a||.04:1;$('po').style.flex=a+b?b||.04:1;$('do').textContent=o+' have it';drawB()}$('lox').textContent=str(L.ox);
 if(document.activeElement?.form!==$('of')){$('o1').value=g[0];$('o2').value=g[1];$('o3').value=str(L.min);$('o5').value=['live','ht','ft'].includes(st)?st:'live'}
 const n=$('next');if(st!=='ft'||mins<720){const b=el('a','btn',st==='ft'?'Match centre':'Follow live');b.href='#live';b.style.cssText='background:#21040f;color:#fff;margin-top:14px';n.replaceChildren(el('p','',s),el('h2','',$('lh').textContent+' '+$('lsc').textContent+' '+$('la').textContent),b)}
 $('nl').className=st==='ft'?'':'ld'}
function gate(){$('own').hidden=!owner||!!L?.feed;$('drive').hidden=!owner||!!(B?.feed&&now()-B.t<60000);$('ends').hidden=!owner||!L?.feed;$('lf').hidden=owner;$('op').hidden=!owner;
 if(owner){const q=[['posts',posts],['replies',replies],['chat',chat],['pics',pics]].flatMap(([c,l])=>l.filter(x=>x.wait!==undefined).map(x=>[c,x])),k=q.map(([c,x])=>x.id+x.wait).join();if($('oq').dataset.k!==k+'!'){$('oq').dataset.k=k+'!';$('oq').replaceChildren(...(q.length?q.map(([c,x])=>{const d=el('div','reply');d.append(el('p','small',str(x.by)+(x.wait===2?', reported by three people':'')),el('p','text',c==='pics'?str(x.cap)||'Shared a link':(x.title?x.title+'\n':'')+str(x.body)));if(c==='pics'){const g=link(x.url);if(g){const a=el('a','',g.url);a.href=g.url;a.rel='noopener nofollow ugc';a.target='_blank';a.style.overflowWrap='anywhere';d.append(a)}}d.append(mod(x,c+'/'+x.id));return d}):[el('p','small','Nothing is waiting.')]))}}}
function drawC(){const l=chat.filter(c=>c.m===(L?.id)),b=$('lchat'),end=b.scrollHeight-b.scrollTop-b.clientHeight<60;b.replaceChildren(...(l.length?l.map(c=>{const d=el('div','reply');d.append(el('p','small',str(c.by)+', '+ago(+c.t)),el('p','text',str(c.body)));if(mine(c)){const x=el('button','quiet','Delete');del(x,()=>db.doc('chat/'+c.id).delete());d.append(x)}d.append(mod(c,'chat/'+c.id));return d}):[el('p','small','No messages yet. Say something first.')]));if(end)b.scrollTop=b.scrollHeight}
$('cf').onsubmit=async e=>{e.preventDefault();const body=$('cb').value.trim();if(!body||!L)return;$('cs').disabled=true;try{await db.doc('chat/'+uid()).set({m:L.id,body});$('cb').value='';$('cb').dispatchEvent(new Event('input',{bubbles:true}));$('cm').textContent=waiting?'Sent. It will show once the site owner approves it.':''}catch{$('cm').textContent=fail}$('cs').disabled=false};
$('of').onsubmit=async e=>{e.preventDefault();const t=$('o4').value.trim(),m=$('o3').value.trim();try{const n=parseInt(m),ck=isNaN(n)||m===str(L.min)?{}:{cs:n*60,ca:now()};await db.doc('live/current').update({...ck,gv:+$('o1').value,go:+$('o2').value,min:m,status:$('o5').value,t:now(),...(t?{ev:[...(L.ev||[]),{m,t}]}:{})});$('o4').value='';$('om').textContent='Saved.'}catch{$('om').textContent='That didn\'t save. Try again.'}};
setInterval(()=>L&&drawL(),60000);
const paint=m=>{me=m.id||'anon';nm=m.name||'';owner=m.owner;write=!!m.id;for(const x of document.querySelectorAll('[data-in]'))x.hidden=!write;for(const x of document.querySelectorAll('[data-out]'))x.hidden=write;for(const x of document.querySelectorAll('.who'))x.textContent=write?'Posting as '+nm+'.':'';$('nu').textContent=nm||'Sign in';$('mine').hidden=!m.acc;$('ah').textContent=m.acc?nm:'Join in';if(m.owner&&!m.acc)$('ah').textContent='Signed in as the owner';for(const i of['send','ps','cs'])$(i).disabled=!write};
let last='';onMe=m=>{const k=JSON.stringify(m);if(k!==last){last=k;paint(m);draw();drawC();drawPics()}gate()};
// accounts
let mode='signup';const T={signup:['Create account','Free, with no email needed. Your username shows on everything you post.'],signin:['Sign in','Welcome back.'],reset:['Set new password','Use the recovery code you saved when you joined. This signs you out everywhere else.']};
const setM=m=>{mode=m;for(const b of $('amode').children)b.setAttribute('aria-pressed',b.dataset.m===m);$('ab').textContent=T[m][0];$('ahelp').textContent=T[m][1];$('acw').hidden=m!=='reset';$('ac').required=m==='reset';$('agew').hidden=m!=='signup';$('age').required=m==='signup';$('aph').hidden=m==='signin';$('apl').textContent=m==='reset'?'New password':'Password';$('ap').autocomplete=m==='signin'?'current-password':'new-password';$('am').textContent=''};
for(const b of $('amode').children)b.onclick=()=>setM(b.dataset.m);setM('signup');
// The password never leaves the device: only this slow, one-way result is sent.
const stretch=async(n,p)=>{const e=new TextEncoder(),k=await crypto.subtle.importKey('raw',e.encode(p),'PBKDF2',false,['deriveBits']);return[...new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:e.encode('claret-and-blue-corner:'+n.trim().toLowerCase()),iterations:600000},k,256))].map(x=>x.toString(16).padStart(2,'0')).join('')};
$('af').onsubmit=async e=>{e.preventDefault();const n=$('an').value.trim(),b=$('ab');b.disabled=true;$('am').textContent='One moment…';try{const r=await call(mode,{name:n,key:await stretch(n,$('ap').value),code:$('ac').value,age:$('age').checked,site:$('aw').value});$('ap').value=$('ac').value='';$('am').textContent='';if(r.code){$('code').textContent=r.code;$('codebox').hidden=false}rev='';await poll();if(!r.code)location.hash='board'}catch(x){$('am').textContent=x.message}b.disabled=false};
$('codeok').onclick=()=>{$('codebox').hidden=true;$('code').textContent='';location.hash='board'};
$('aout').onclick=async()=>{await call('signout',{}).catch(()=>{});$('codebox').hidden=true;$('code').textContent='';setM('signin');rev='';await poll()};
$('df').onsubmit=async e=>{e.preventDefault();$('dmsg').textContent='One moment…';try{await call('close',{key:await stretch(nm,$('dp').value)});$('dp').value='';$('dmsg').textContent='';$('codebox').hidden=true;$('code').textContent='';setM('signup');rev='';await poll()}catch(x){$('dmsg').textContent=x.message}};
// past matches
let past=null,show=false;try{show=localStorage.getItem('embeds')==='1'}catch{}
$('sites').textContent='Works with '+siteNames+'.';
const cards=new Map();
function card(k,g,title,by,x){const sig=[show,x?.wait,owner,me,title].join();let c=cards.get(k);if(c&&c.sig===sig)return c.a;const a=el('article','pic');a.append(el('p','small',g.site+(by?', shared by '+by:'')),el('h3','',title||'Post on '+g.site));
 if(g.src&&show&&x?.wait!==2){const f=el('iframe',g.kind);f.src=g.src;f.title=(title||'Post')+' on '+g.site;f.loading='lazy';f.allowFullscreen=true;f.referrerPolicy='strict-origin-when-cross-origin';f.setAttribute('sandbox','allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation');if(g.kind!=='yt')f.height=g.kind==='tt'?740:560;a.append(f)}
 const r=el('div','row'),o=el('a','btn',g.kind==='link'?'Open on '+g.site:g.kind==='yt'?'Watch on YouTube':'View on '+g.site);o.href=g.url;o.target='_blank';o.rel='noopener nofollow ugc';r.append(o);if(x){if(mine(x)){const d=el('button','quiet','Delete');del(d,()=>db.doc('pics/'+x.id).delete());r.append(d)}r.append(mod(x,'pics/'+x.id))}a.append(r);cards.set(k,{a,sig});return a}
function drawPics(){if(!past)return;const l=[...(past.links||[]).map(([u,t])=>[u,link(u),t,'',null]),...pics.filter(p=>p.m===past.id).map(p=>[p.id,link(p.url),str(p.cap),str(p.by),p])].filter(x=>x[1]),box=$('pics');$('ask').hidden=show||!l.some(x=>x[1].src);const want=l.length?l.map(x=>card(...x)):[el('p','small','Nothing shared yet. Be the first.')];want.forEach((n,i)=>{if(box.children[i]!==n)box.insertBefore(n,box.children[i]||null)});while(box.children.length>want.length)box.lastChild.remove()}
openPast=id=>{const m=R.find(r=>r.id===id);if(!m)return false;if(past!==m){past=m;$('sm').textContent='';const b=$('pscore'),t=el('div','t'),sc=m.s.split('–');t.append(el('span','',m.h?'Villa':m.o),el('b','',(m.h?sc:[sc[1],sc[0]]).join('–')),el('span','',m.h?m.o:'Villa'));b.replaceChildren(el('p','small',fmt(new Date(m.t),{weekday:'long',day:'numeric',month:'long',year:'numeric'})),t,el('p','',m.c+(m.v?', '+m.v:'')));if(m.tactics){const a=el('a','btn','See the tactics');a.href='#match';a.style.marginTop='16px';b.append(a)}
 $('pg').replaceChildren(...(m.goals||[]).map(g=>{const l=el('li');l.append(el('b','',g[0]+"'"),el('span','',g[1]));return l}));$('po2').textContent=m.o;$('ps2').innerHTML=bars((m.st||[]).map((x,i)=>['',x[0],x[1],i===0]));[...$('ps2').children].forEach((x,i)=>x.children[1].textContent=['Possession','Shots','On target','Corners'][i]);$('v-past').querySelector('.two').hidden=!m.goals}drawPics();return true};
$('askb').onclick=()=>{show=true;try{localStorage.setItem('embeds','1')}catch{}drawPics()};
addEventListener('message',e=>{const f=[...document.querySelectorAll('.pic iframe')].find(x=>x.contentWindow===e.source);if(!f)return;let d=e.data,h=0;if(typeof d==='string')try{d=JSON.parse(d)}catch{return}if(e.origin==='https://platform.twitter.com'){const q=d?.['twttr.embed'];if(q?.method==='twttr.private.resize')h=q.params?.[0]?.height}else if(e.origin==='https://www.instagram.com'&&d?.type==='MEASURE')h=d.details?.height;if(h>100&&h<3000)f.height=Math.ceil(h)});
$('sf').onsubmit=async e=>{e.preventDefault();const u=$('su').value;if(!link(u)){$('sm').textContent='That link isn\'t from a site we can show. Open the post itself, then copy its link.';return}const b=$('sf').querySelector('button');b.disabled=true;try{await db.doc('pics/'+uid()).set({m:past.id,url:u,cap:$('sc').value.trim()});$('su').value=$('sc').value='';$('sm').textContent=waiting?'Thanks. It will show once the site owner approves it.':'Shared.'}catch{$('sm').textContent=fail}b.disabled=false};
$('endb').onclick=e=>act(e.target,{do:'ends'}).then(()=>e.target.disabled=false);
$('lf').onsubmit=async e=>{e.preventDefault();$('lmsg').textContent='';try{await call('login',{key:$('lk').value});$('lk').value='';rev='';await poll()}catch(x){$('lmsg').textContent=x.message}};
$('lo').onclick=async()=>{await call('logout',{}).catch(()=>{});rev='';await poll()};
$('ocb').onclick=async e=>{e.target.disabled=true;$('ock').textContent='Checking…';try{$('ock').textContent=(await call('admin',{do:'check'})).text}catch(x){$('ock').textContent=x.message}e.target.disabled=false};
// connect
(async()=>{
 const off='The board isn\'t available here. Check your connection and reload.',st=$('status');
 const timer=setTimeout(()=>st.textContent=off,10000);
 try{db=await use('db');const user=await use('user');
  if(!db){clearTimeout(timer);st.textContent=off;$('lwait').textContent='Check your connection and reload.';return}
  if(user){onMe(first?.me||{id:null,name:null,acc:false,owner:false})}
  const sub=(q,f)=>q.onSnapshot(s=>{clearTimeout(timer);f(s.docs.map(d=>({...d.data(),id:d.id})));st.textContent='Newest topics first. Anyone can read what you post.';draw();drawP()},()=>{clearTimeout(timer);st.textContent=off});
  gate();if(location.hash.startsWith('#past-'))route();
  db.doc('live/ball').onSnapshot(s=>{B=s.exists?s.data():null;drawB()},()=>{});
  db.doc('live/current').onSnapshot(s=>{L=s.exists?s.data():null;drawL();drawC()},()=>$('lwait').textContent='The live match couldn\'t load.');
  sub(db.collection('chat').orderBy('t','desc').limit(200),d=>{chat=d.reverse();drawC()});
  sub(db.collection('posts').orderBy('t','desc').limit(100),d=>posts=d);
  sub(db.collection('replies').orderBy('t','desc').limit(500),d=>replies=d.reverse());
  sub(db.collection('pics'),d=>{pics=d;drawPics()});sub(db.collection('ups'),d=>ups=d);sub(db.collection('predictions'),d=>preds=d);
 }catch{clearTimeout(timer);st.textContent=off}
})();
