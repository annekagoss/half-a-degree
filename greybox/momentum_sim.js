// ---------------------------------------------------------------- momentum (11 Dec 2026): wins that build on each other
// Anneka's brief: the game should feel less like beating your head against a wall. Success earns support, milestones
// and decade chapters pay out, positive tipping points and summits become moments, disasters open windows for bold
// rules, standing orders cut the busywork, and the drawdown after a peak is something to aim for. Game values.
// Deaths from fossil-fuel air pollution: 5.1 million a year in 2019 (Lelieveld et al. 2023, BMJ 383:e077784), roughly
// in proportion to fossil burning (the study finds the response to partial cuts is not strongly nonlinear).
const FOSSIL_DEATHS=5.1;
const fossilE=st=>REGIONS.reduce((s,R)=>s+st.reg[R.id].E,0)+st.rest;
const CLEANPOWER=['solar','wind','owind','nuclear','geo','hydro','fusionp'];
const coalGone=st=>HEX.filter(h=>h.site==='coal').every(h=>st.proj.some(p=>p.h===h.i&&p.id==='retire'&&st.year>=p.done))||(st.rules.coal.lvl>0&&st.year>=2040);
const newTipped=st=>TIPEL.some(e=>e.id!=='coral'&&e.kind!=='good'&&st.tip.at[e.id]!=null&&st.tip.at[e.id]>2050);
const CHAPTERS=[
 {id:'corner',name:'Turn the corner',from:2027,to:2030,goals:[
  {t:'Net CO₂ lower than in 2027',ok:st=>st.E<st.E0},
  {t:'Ten clean-power projects started',ok:st=>st.proj.filter(p=>CLEANPOWER.includes(p.id)).length>=10},
  {t:'A coal or methane rule in force',ok:st=>st.rules.coal.lvl>0||st.rules.meth.lvl>0}]},
 {id:'halve',name:'Halve it',from:2031,to:2040,goals:[
  {t:'Net CO₂ at half of 2027’s or less',ok:st=>st.E<=0.5*st.E0},
  {t:'Coal power gone, or the phase-out law in force',ok:st=>coalGone(st)||st.rules.coal.lvl>0},
  {t:'A new clean technology past its tipping point',ok:st=>POSTIP.some(p=>p.idx&&st.pos&&st.pos[p.id]!=null)}]},
 {id:'zero',name:'Net zero CO₂',from:2041,to:2050,goals:[
  {t:'Net CO₂ under 5 Gt a year',ok:st=>st.E<5},
  {t:'Warming under 1.8 °C',ok:st=>st.T<1.8},
  {t:'No crisis on the inner ring',ok:st=>!st.crisis&&!st.icr&&1-st.soc.energy<=CFG.energyCrisis}]},
 {id:'hold',name:'Hold the line',from:2051,to:2075,goals:[
  {t:'Net CO₂ at or below zero',ok:st=>st.E<=0},
  {t:'Warming past its peak',ok:st=>st.peakT-st.T>=0.03},
  {t:'No new tipping point after 2050',ok:st=>!newTipped(st)}]},
 {id:'down',name:'Bring it down',from:2076,to:2100,goals:[
  {t:'Warming 0.1 °C below its peak',ok:st=>st.peakT-st.T>=0.1},
  {t:'Net CO₂ below zero',ok:st=>st.E<0},
  {t:'Four or fewer planetary boundaries overshot',ok:st=>doughnut(st).outer.filter(([,v])=>v>0).length<=4}]}];
const chapterOf=y=>CHAPTERS.find(c=>y<=c.to)||CHAPTERS[CHAPTERS.length-1];
const MILES=[
 {id:'fall',t:'Emissions fell',line:'Net CO₂ went down on last year for the first time. People can see it working.',ok:(st,pE)=>st.E<pE-0.1&&st.E<st.E0,sup:2},
 {id:'peakE',t:'Emissions are 10% below their peak',line:'The world’s emissions have clearly turned. Investors follow.',ok:st=>st.E<=0.9*Math.max(st.E,...st.hist.map(h=>h.E)),sup:3,money:30},
 {id:'half',t:'Net CO₂ halved since 2027',line:'Half the way to net zero.',ok:st=>st.E<=0.5*st.E0,sup:3,money:50},
 {id:'coal0',t:'Coal power is gone',line:'The last coal plant on the board has closed, or the phase-out law has done its work.',ok:coalGone,sup:3},
 {id:'netzero',t:'Net zero CO₂',line:'The world now takes as much CO₂ out of the air as it puts in. Warming from CO₂ stops rising.',ok:st=>st.E<=0,sup:5,money:60},
 {id:'peakT',t:'Warming has peaked',line:'',ok:st=>st.peakT-st.T>=0.03,sup:5,card:1},
 {id:'down',t:'Warming is 0.1 °C below its peak',line:'Net removal is pulling the temperature back down.',ok:st=>st.peakT-st.T>=0.1,sup:3,money:40}];
// rules you switch on during a window of opportunity cost no support until two years after it closes
const winFree=(st,R)=>{const w=st.win,r=st.rules[R.id];return!!(w&&r.lvl&&r.since>=w.from&&r.since<=w.to&&st.year<=w.to+2)};
// support from things going right this year (parts for the support bridge)
function momSupport(st,y,HE,prevE){const parts=[];if(st.E0==null)return parts;
 if(st.E<prevE-0.1)parts.push(['Emissions falling',1]);
 const held=HE.filter(e=>e.k==='held').length;if(held)parts.push([`Sea walls held (${held})`,Math.min(2,held)]);
 const cl=st.proj.filter(p=>p.id==='retire'&&p.done===y).length;if(cl)parts.push(['Clean air where coal closed',Math.min(4,2*cl)]);
 const pt=POSTIP.filter(p=>st.pos&&st.pos[p.id]===y).length;if(pt)parts.push(['Clean technology took off',3*pt]);
 return parts}
// after the year: peak warming, milestones, the summit and its chapter, windows of opportunity, positive tipping moments
function momAfter(st,y,ev,HE,prevE){if(st.peakT==null||st.T>st.peakT){st.peakT=st.T;st.peakY=y}if(st.ghost)return;
 st.cards=st.cards||[];st.ms=st.ms||{};st.posH=st.posH||{};if(st.E0==null){st.E0=st.E;st.F0=fossilE(st)}
 const give=(sup,money,why)=>{if(sup)st.mandate=clamp(st.mandate+sup,-50,100);if(money){st.money+=money;st.inc.bonus=(st.inc.bonus||0)+money}};
 MILES.forEach(m=>{if(st.ms[m.id]!=null||!m.ok(st,prevE))return;st.ms[m.id]=y;give(m.sup,m.money);
  const rw=[m.sup?`support +${m.sup}`:'',m.money?`$${m.money}bn`:''].filter(Boolean).join(', ');
  st.cards.push(m.card?{k:'peak',y,T:st.peakT,py:st.peakY,sup:m.sup}:{k:'mile',y,id:m.id,t:m.t,line:m.line,rw});ev.push(`Milestone: ${m.t.toLowerCase()} (${rw}).`)});
 POSTIP.forEach(p=>{if(!p.idx)return;const t=st.pos[p.id];if(t==null||y-t<=10)(st.posH[p.id]=st.posH[p.id]||[]).push([y,Math.round(p.idx(st)*1000)/1000]);if(t===y)st.cards.push({k:'pos',id:p.id,y})});
 if(st._sum&&st._sum.y===y+1){const s=st._sum,ch=CHAPTERS.find(c=>c.to===y+1);s.lab=st.labs>s.lab0;s.fin1=st.finance;
  if(ch){const res=ch.goals.map(g=>!!g.ok(st)),n=res.filter(Boolean).length,all=n===res.length;give(2*n+(all?3:0),all?60:0);
   s.ch={id:ch.id,name:ch.name,from:ch.from,to:ch.to,goals:ch.goals.map((g,i)=>({t:g.t,ok:res[i]})),sup:2*n+(all?3:0),money:all?60:0};
   ev.push(`Chapter ${ch.name.toLowerCase()} closes: ${n} of ${res.length} goals met (support +${s.ch.sup}${all?', $60bn':''}).`)}
  st.cards.push(Object.assign({k:'summit'},s));if(s.ch)(st.chres=st.chres||{})[s.ch.id]=s.ch;st._sum=null}
 // a window of opportunity: disasters raise the appetite for action for two years
 const why=TIPEL.filter(e=>e.kind!=='good'&&e.id!=='coral'&&st.tip.at[e.id]===y).map(e=>e.name)[0]?'a tipping point':st._heat===y?'a record heatwave':HE.filter(e=>e.k==='flood').length>=2?'storm surges flooding cities':HE.filter(e=>e.k==='fire').length>=2?'forest fires':null;
 if(why&&!(st.win&&st.win.to>=y)){st.win={from:y+1,to:y+2,why};give(4);st.cards.push({k:'window',y,from:y+1,to:y+2,why});ev.push(`Window of opportunity after ${why}: rules switched on in ${y+1}–${y+2} cost no support until ${y+4}.`)}}
// standing orders: at the start of each year, build the same projects again on the best open spots you can afford
function spotVal(st,pid,i){return hexMult(pid,i,st)*powerMult(st,pid,i)}
function runOrders(st,ev){if(st.ghost||!st.orders||!st.orders.length||st.over)return;
 st.orders.forEach(o=>{const P=PJ[o.id],done=[];for(let k=0;k<o.n;k++){let b=null,bv=0;HEX.forEach(h=>{if(canBuild(st,o.id,null,h.i))return;const v=spotVal(st,o.id,h.i);if(v>bv){bv=v;b=h.i}});if(b==null)break;if(!build(st,o.id,null,b))break;done.push(hexName(HEX[b]))}
  o.last=done.length;if(done.length)ev.push(`Standing order: started ${done.length} ${P.name.toLowerCase().replace(/,.*$/,'')} (${done.join(', ')}).`);else ev.push(`Standing order for ${P.name.toLowerCase().replace(/,.*$/,'')}: nothing built this year (no money or no open spot).`)})}
function setOrder(st,id,n){st.orders=(st.orders||[]).filter(o=>o.id!==id);if(n>0)st.orders.push({id,n});return''}
