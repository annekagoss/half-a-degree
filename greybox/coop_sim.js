// ---- grey-box co-op ("one region"): you run one region, the AI runs the other two.
// Only active when st.coop is set (S.setupCoop); solo games never touch any of this.
// Each AI region has four numbers (claude/hex-board.md): budget, commitment, fossil income and exposure.
// Budgets and commitments are rolled from the world seed; fossil income and exposure come from the region's hexes.
// All values are game numbers, to tune in playtests.
const COOPR={north:{bud:[120,180],com:[-0.15,0.40]},petro:{bud:[70,120],com:[-0.45,-0.05]},rising:{bud:[35,75],com:[-0.25,0.35]}};
const AIMENU=['solar','wind','owind','nuclear','geo','hydro','grid','refor','boreal','protect','methcap','retire'];
const ch01=x=>{x|=0;x=Math.imul(x^x>>>16,0x45d9f3b);x=Math.imul(x^x>>>16,0x45d9f3b);return((x^x>>>16)>>>0)/4294967296};
function regionTraits(rid){const H=HEX.filter(h=>h.reg===rid&&h.land),n=H.length||1,c=k=>H.filter(k).length;
 const oil=c(h=>h.site==='oil'),coal=c(h=>h.site==='coal'),desert=c(h=>h.g==='desert'),trop=c(h=>h.g==='tropical'),coastCities=c(h=>h.site==='city'&&h.coast),cities=c(h=>h.site==='city'),hot=c(h=>Math.abs(h.la)<25);
 // fossil income: oil and gas fields earn exports (per city, as a stand-in for the rest of the economy); coal mostly burns at home
 // exposure: heat in the tropics and deserts, and coastal cities in the way of storm surges
 return{hexes:H.length,oil,coal,desert,trop,cities,coastCities,fossil:clamp(0.05+oil/(oil+cities+1)+0.02*coal,0.05,0.85),expo:clamp(Math.round(1+2.5*hot/n+1.5*desert/n+0.12*coastCities),1,5)}}
function archetype(a){const rich=a.budget>=100,com=a.commit>=0.1;return com?(rich?'Leader':'Willing but broke'):(rich?'Extractor':'Growth first')}
function rollWorld(seed){const tot0=REGIONS.reduce((s,R)=>s+R.e0,0)+REST.fossil,reg={};
 REGIONS.forEach((R,k)=>{const c=COOPR[R.id],t=regionTraits(R.id);
  reg[R.id]=Object.assign(t,{budget:Math.round(c.bud[0]+(c.bud[1]-c.bud[0])*ch01(seed^Math.imul(k+1,0x9E3779B1))),commit:Math.round((c.com[0]+(c.com[1]-c.com[0])*ch01(seed^Math.imul(k+11,0x85EBCA6B)))*20)/20,e0:R.e0,eshare:R.e0/tot0})});
 const tot=REGIONS.reduce((s,R)=>s+reg[R.id].budget,0);
 REGIONS.forEach(R=>{const a=reg[R.id];a.share=a.budget/tot;a.money=a.budget;a.arch=archetype(a)});
 return reg}
function setupCoop(st,me,seed){const reg=rollWorld(seed);st.coop={me,reg,plans:[]};const k=reg[me].share;
 st.money=Math.round(st.money*k);st.inc.contrib=Math.round(st.inc.contrib*k);st.coop.plans=aiPlan(st);return st}
const coopShare=st=>st.coop?st.coop.reg[st.coop.me].share:1;
let AIFITS=null;
function aiFits(){if(AIFITS)return AIFITS;AIFITS={};REGIONS.forEach(R=>{AIFITS[R.id]={};AIMENU.forEach(pid=>{AIFITS[R.id][pid]=HEX.filter(h=>h.reg===R.id&&fitOf(pid,h.i)[0]).sort((a,b)=>fitOf(pid,b.i)[0]-fitOf(pid,a.i)[0]).map(h=>h.i)})});return AIFITS}
const aiValue=(P,m)=>((P.cut||0)+(P.landCut||0)+(P.sink||0)*0.8+(P.methCut?0.5:0))*(m||1);
// The rule each year: a region spends part of its money on clean projects, more the more committed it is,
// and more as clean power spreads (it gets cheaper and more familiar). It picks the most CO₂ cut per dollar.
function aiPlan(st){const out=[];if(!st.coop)return out;const F=aiFits(),used=new Set(st.proj.map(p=>p.h));st._ai=true;
 const nClean=st.proj.filter(p=>PJ[p.id].vre).length,s2=Object.assign({},st,{money:1e9});
 REGIONS.forEach(R=>{if(R.id===st.coop.me)return;const a=st.coop.reg[R.id];let left=a.money*clamp(0.2+1.1*a.commit+0.02*Math.min(15,nClean),0,0.85);
  for(let k=0;k<4;k++){let best=null;
   AIMENU.forEach(pid=>{if(pid==='retire'&&a.commit<0.15)return;if(pid==='grid'&&slotsFree(st,R.id)>0)return;const P=PJ[pid];
    const i=F[R.id][pid].find(i=>!used.has(i)&&!canBuild(s2,pid,null,i));if(i==null)return;const{cost}=costOf(st,P,i);if(cost>left)return;
    const v=(pid==='grid'?0.6:aiValue(P,hexMult(pid,i)*powerMult(st,pid,i)))/cost;if(!best||v>best.v)best={r:R.id,pid,h:i,cost,v}});
   if(!best)break;out.push(best);used.add(best.h);left-=best.cost}});
 st._ai=false;return out}
// at the start of the Earth's turn the AI regions build what they planned, if the place is still free
function coopAct(st,ev){st._ai=true;const keep=st.money;
 (st.coop.plans||[]).forEach(pl=>{const a=st.coop.reg[pl.r],P=PJ[pl.pid];st.money=a.money;
  if(build(st,pl.pid,null,pl.h)){a.money=st.money;st.log.pop();if(!st.ghost)ev.push(`${RG[pl.r].name} builds ${P.name.split(',')[0].toLowerCase()} on ${hexName(HEX[pl.h])}.`)}});
 st.money=keep;st._ai=false;st.coop.plans=[]}
// after the year: AI income, commitment drifts at the summits with damage and exposure, then next year's plans
function coopNext(st){const sum=st.year%5===0;REGIONS.forEach(R=>{if(R.id===st.coop.me)return;const a=st.coop.reg[R.id];
  a.money=Math.min(a.budget*3,a.money+Math.round(a.budget*econ(st)));
  if(sum){const c0=a.commit;a.commit=clamp(Math.round((a.commit+0.015*(a.expo-2)+(st.T>1.6?0.03:0))*100)/100,-0.6,0.6);a.arch=archetype(a);
   if(!st.ghost&&a.commit!==c0)st.log.push({y:st.year-1,t:`${R.name}'s commitment ${a.commit>c0?'rises':'falls'} to ${a.commit>0?'+':''}${Math.round(a.commit*100)}% after the summit.`,e:1})}});
 st.coop.plans=aiPlan(st)}
