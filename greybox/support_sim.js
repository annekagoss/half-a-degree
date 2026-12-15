// ---- grey-box: workers and support (hex rules doc, "Workers and support", 10 Dec 2026).
// Support has teeth: running out locks a rule until support is back to 20, and the workers your choices
// displace drain support until they find work. Game numbers unless the doc gives a source.
// None of this runs in forecasts (st.ghost): it only moves support, money and the board.
const WK={coal:0.7,oil:1.2,eng:0.15};               // million workers per coal hex, oil hex and city
const SECT={coal:'coal',oil:'oil and gas',eng:'engine plant'};
const DIV=[0,0.5,1],FUND=[0,20,40],FUNDABS=[0,0.5,1.0],JOBS=0.5,RETIRE=0.05,DMG_YEARS=4;
const supportRegions=st=>st.coop?[st.coop.me]:REGIONS.map(R=>R.id);
function initWork(st){if(st.work)return;st.work={};st.from={};st.disp={};st.dmg={};st.locked={};
 HEX.forEach(h=>{if(!h.reg||!h.land)return;const w={coal:h.site==='coal'?WK.coal:0,oil:h.site==='oil'?WK.oil:0,eng:h.site==='city'?WK.eng:0};if(w.coal||w.oil||w.eng)st.work[h.i]=w});
 REGIONS.forEach(R=>{st.disp[R.id]=0})}
const dispMine=st=>supportRegions(st).reduce((s,r)=>s+(st.disp[r]||0),0);
const dmgMine=st=>{const mine=new Set(supportRegions(st));return Object.keys(st.dmg||{}).filter(i=>mine.has(HEX[i].reg))};
function fundCost(st){return st.rules.fund?FUND[st.rules.fund.lvl]:0}
// the predictable part of next year's change in support, as [label, points] (events add to it in step)
function supportBase(st){initWork(st);const parts=[['Recovery',2]];
 RULES.forEach(R=>{const u=R.upkeep[st.rules[R.id].lvl];if(u)parts.push([R.name,-u])});
 if(st.rules.air.lvl)parts.push(['Cleaner air',1]);
 if(st.rules.div&&st.rules.div.lvl){parts.push([st.rules.price.lvl?`Carbon dividend, ${RU.div.levels[st.rules.div.lvl].toLowerCase()}`:'Carbon dividend (needs the carbon tax on)',st.rules.price.lvl?st.rules.div.lvl:0])}
 const D=dispMine(st);if(D>0.05){parts.push([`Workers without a job (${D.toFixed(1)} million)`,-Math.min(5,Math.max(1,Math.round(D)))]);if(st.rules.fund&&st.rules.fund.lvl)parts.push(['Transition fund',st.rules.fund.lvl])}
 const dm=dmgMine(st).length;if(dm)parts.push([`Damage left unrepaired (${dm} hex${dm>1?'es':''})`,-Math.min(3,Math.ceil(dm/2))]);
 return parts}
function displace(st,i,sect,amt,why,ev){const w=st.work[i];if(!w)return 0;amt=Math.min(w[sect],amt);if(amt<=0.0005)return 0;w[sect]-=amt;const r=HEX[i].reg;st.disp[r]+=amt;st.from[i]=(st.from[i]||0)+amt;
 if(why&&ev)ev.push(why.replace('%',amt>=0.1?`${amt.toFixed(1)} million`:`${Math.round(amt*1000)} thousand`));return amt}
// whole world (no st.coop): a clean project takes on displaced workers from anywhere, its own (hidden) region first
function absorb(st,r,amt,near){if(!st.coop&&r!=null&&!near?.pool){let took=0;for(const x of[r,...REGIONS.map(R=>R.id).filter(x=>x!==r)]){if(amt-took<=1e-9)break;took+=absorb(st,x,amt-took,Object.assign(near||[],{pool:1}))}return took}
 let took=0;amt=Math.min(amt,st.disp[r]);if(amt<=0)return 0;st.disp[r]-=amt;took=amt;
 // take them off the hexes they came from, nearest first
 const order=Object.keys(st.from).filter(i=>HEX[i].reg===r&&st.from[i]>0).sort((a,b)=>(near&&near.includes(+b)?1:0)-(near&&near.includes(+a)?1:0));
 for(const i of order){if(amt<=0)break;const t=Math.min(st.from[i],amt);st.from[i]-=t;amt-=t}return took}
// once a year, after the projects and the Earth have moved (not in forecasts)
function workYear(st,y,ev,HE,fresh){initWork(st);const parts=[],mine=new Set(supportRegions(st)),law=st.rules.coal.lvl,eff=st.rules.eff.lvl;
 // 1. closures and rules displace workers
 fresh.filter(p=>p.id==='retire').forEach(p=>{const i=p.h!=null?p.h:+Object.keys(st.work).find(k=>HEX[k].reg===p.r&&st.work[k].coal>0.01);if(!(i>=0))return;   // region-level builds (old tests) close the first coal hex left
  displace(st,i,'coal',WK.coal,`Coal closes on ${hexName(HEX[i])}: % workers need new jobs.`,ev);
  if(mine.has(HEX[i].reg)&&HEX[i].nb.some(j=>HEX[j].site==='city'))parts.push([`Cleaner air next to a city`,2])});
 Object.keys(st.work).forEach(k=>{const i=+k,h=HEX[i],w=st.work[i],ruled=!st.coop||h.reg===st.coop.me;
  if(law&&ruled&&w.coal>0)displace(st,i,'coal',0.05*WK.coal);
  if(eff&&ruled&&w.eng>0)displace(st,i,'eng',0.02*eff*WK.eng)});
 REGIONS.forEach(R=>{const ratio=Math.min(1,st.reg[R.id].E/R.e0),hx=Object.keys(st.work).filter(i=>HEX[i].reg===R.id&&st.work[i].oil>0);
  hx.forEach(i=>{const target=WK.oil*ratio,over=st.work[i].oil-target;if(over>0.02)displace(st,+i,'oil',over)})});
 // 2. clean projects, the transition fund and retirement take them on
 fresh.filter(p=>!['retire','repair'].includes(p.id)).forEach(p=>{if(p.h==null){absorb(st,p.r,JOBS);return}const r=HEX[p.h].reg,near=[p.h,...HEX[p.h].nb],nx=near.some(i=>(st.from[i]||0)>0.01);absorb(st,r,nx?2*JOBS:JOBS,near)});
 if(st.rules.fund&&st.rules.fund.lvl){let amt=FUNDABS[st.rules.fund.lvl];const regs=[...mine].filter(r=>st.disp[r]>0),tot=regs.reduce((s,r)=>s+st.disp[r],0);regs.forEach(r=>absorb(st,r,amt*st.disp[r]/tot))}
 REGIONS.forEach(R=>absorb(st,R.id,RETIRE*st.disp[R.id]));
 // 3. damage: floods and fires leave hexes to repair
 HE.forEach(e=>{if(e.k==='flood'||e.k==='fire')st.dmg[e.h]={k:e.k,y}});
 Object.keys(st.dmg).forEach(i=>{if(y-st.dmg[i].y>=DMG_YEARS)delete st.dmg[i]});   // towns and forests slowly recover on their own
 st.proj.filter(p=>p.id==='repair'&&y>=p.done).forEach(p=>{if(st.dmg[p.h]){delete st.dmg[p.h];if(mine.has(HEX[p.h].reg))parts.push([`Repaired ${hexName(HEX[p.h])}`,1])}});
 st.proj=st.proj.filter(p=>!(p.id==='repair'&&y>=p.done));
 return parts}
// support can't fall below 0: the rule using the most support switches off and stays locked until support is back to 20
function supportFloor(st,y,ev){if(st.mandate<0){const on=RULES.filter(R=>st.rules[R.id].lvl&&R.upkeep[st.rules[R.id].lvl]>0).sort((a,b)=>b.upkeep[st.rules[b.id].lvl]-a.upkeep[st.rules[a.id].lvl]);
  if(on.length){st.rules[on[0].id]={lvl:0,since:y+1};st.locked[on[0].id]=true;ev.push(`Public support ran out: pressure forces the ${on[0].name.toLowerCase()} off. It stays off until support is back to 20.`)}st.mandate=0}
 else if(st.mandate>=20){const un=Object.keys(st.locked).filter(k=>st.locked[k]);un.forEach(k=>{delete st.locked[k];ev.push(`Support is back to ${Math.round(st.mandate)}: the ${RU[k].name.toLowerCase()} can be switched on again.`)})}}
function workers(st){initWork(st);const out={};REGIONS.forEach(R=>{out[R.id]={coal:0,oil:0,eng:0,disp:st.disp[R.id]}});Object.keys(st.work).forEach(i=>{const w=st.work[i],o=out[HEX[i].reg];o.coal+=w.coal;o.oil+=w.oil;o.eng+=w.eng});return out}
// what one choice would do to jobs, for the cards before you commit
function jobsPreview(st,pid,i){initWork(st);const h=HEX[i];if(!h||!h.reg)return null;
 if(pid==='retire')return{lost:(st.work[i]&&st.work[i].coal)||0,sect:'coal'};
 if(pid==='repair')return null;const near=[i,...h.nb],nx=near.some(j=>(st.from[j]||0)>0.01);
 const pool=st.coop?(st.disp[h.reg]||0):Object.values(st.disp).reduce((a,b)=>a+b,0);
 return{gained:Math.min(nx?2*JOBS:JOBS,pool),near:nx,disp:pool}}
