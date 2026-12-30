// ---- the 11 Dec 2026 plan ("Half a Degree: research tree, carbon budget and tipping points plan"): tipping elements that
// really tip, the research tree with labs, learning by doing and positive tipping points, and the game run to 2100 with
// five-year turns after 2050. Numbers marked "game" are starting values to tune in playtests.

// ---------- tipping elements
// Central estimate and range in °C of global warming (Armstrong McKay et al. 2022, Science; table as given in the OECD's
// Climate Tipping Points report, 2022). Warm-water coral reefs: Global Tipping Points Report 2025 (central 1.2 °C, already
// crossed). Each world draws a hidden threshold inside every range (triangular, most likely near the central value), never
// below the warming the game starts at, so no two worlds tip the same way. la/ln = where the globe turns to.
const TIPEL=[
 {id:'coral',name:'Warm-water coral reefs',c:1.2,lo:1.0,hi:1.5,what:'die off',kind:'reef',la:-17,ln:147,
  title:'The warm-water coral reefs are dying',lines:['Bleaching now outpaces recovery on reefs around the world.','Reef coasts lose their wave break, so storm floods reach further. Fisheries shrink and the Biosphere wedge grows.']},
 {id:'greenland',name:'Greenland ice sheet',c:1.5,lo:0.8,hi:3,what:'collapse',kind:'ice',la:72,ln:-40,
  title:'The Greenland ice sheet has passed its tipping point',lines:['Melt now feeds more melt: the surface sinks into warmer air. Up to 7 m of sea level is committed over centuries to millennia.','Seas rise faster from now on, so storm floods on low coasts get likelier and sea walls hold less often.']},
 {id:'wais',name:'West Antarctic ice sheet',c:1.5,lo:1,hi:3,what:'collapse',kind:'ice',la:-78,ln:-110,
  title:'The West Antarctic ice sheet has begun to collapse',lines:['Warm water is eating the ice from below, where it sits on bedrock below sea level. Up to 3 m of sea level is committed over centuries.','Seas rise faster from now on, so storm floods on low coasts get likelier and sea walls hold less often.']},
 {id:'permafrost',name:'Boreal permafrost',c:1.5,lo:1,hi:2.3,what:'abrupt thaw',kind:'carbon',la:66,ln:125,
  title:'The permafrost is thawing abruptly',lines:['Frozen soils that held carbon for thousands of years are slumping and rotting, and the ground is giving way under Arctic towns.','They release CO₂ and methane every year from now on, growing over time, and no rule can stop it. Failing buildings and water systems, and old contaminants and germs washing out, harm health.']},
 {id:'barents',name:'Barents Sea ice',c:1.6,lo:1.5,hi:1.7,what:'abrupt loss',kind:'circ',la:76,ln:40,
  title:'The Barents Sea has lost its winter ice',lines:['Open water where the ice edge used to be warms the Arctic further.','Weather over Europe and Asia shifts: floods on their coasts get likelier, and harvests suffer a little.']},
 {id:'labrador',name:'Labrador Sea convection',c:1.8,lo:1.1,hi:3.8,what:'collapse',kind:'circ',la:57,ln:-53,
  title:'The Labrador Sea has stopped turning over',lines:['Surface water no longer sinks in winter, weakening one engine of the Atlantic circulation.','Colder winters and stronger storms in north-west Europe; harvests and health there suffer.']},
 {id:'glaciers',name:'Mountain glaciers',c:2,lo:1.5,hi:3,what:'loss',kind:'water',la:31,ln:86,
  title:'The mountain glaciers are disappearing',lines:['Glaciers that feed the great rivers in summer are past saving.','Hydro dams produce less, and river-fed farmland goes thirsty: Freshwater worsens and harvests fall.']},
 {id:'sahel',name:'Sahel',c:2.8,lo:2,hi:3.5,what:'greening',kind:'good',la:15,ln:5,
  title:'The Sahel is turning green',lines:['A wetter monsoon pushes grass and shrubs north into the desert edge.','The one good tip: more rain and better harvests across the Sahel, where desert becomes savanna.']},
 {id:'eab',name:'East Antarctic basins',c:3,lo:2,hi:6,what:'collapse',kind:'ice',la:-70,ln:120,
  title:'The East Antarctic basins are giving way',lines:['Ice in the deep basins of East Antarctica has begun an unstoppable retreat, committing metres more sea level over centuries.','Seas rise faster still: floods on low coasts get likelier and sea walls hold less often.']},
 {id:'amazon',name:'Amazon rainforest',c:3.5,lo:2,hi:6,what:'dieback',kind:'carbon',la:-4,ln:-60,
  title:'The Amazon is dying back',lines:['Drought and fire turn rainforest into dry savanna; the forest no longer makes its own rain.','Tropical forest hexes in the Amazon become savanna, releasing their carbon for decades. Biosphere and Freshwater worsen.']},
 {id:'amoc',name:'AMOC',c:4,lo:1.4,hi:8,what:'collapse',kind:'circ',la:40,ln:-35,
  title:'The Atlantic overturning circulation has collapsed',lines:['The current that carries heat north through the Atlantic has shut down.','Harsh winters and storms in north-west Europe, weaker monsoons in West Africa and South Asia, faster sea-level rise on the US east coast.']},
 {id:'boreal',name:'Boreal forest, south',c:4,lo:1.4,hi:5,what:'dieback',kind:'carbon',la:54,ln:90,
  title:'The southern boreal forest is dying back',lines:['Heat, drought, insects and fire are turning the southern edge of the northern forests into grassland.','Southern boreal hexes become grassland, releasing their carbon, and planted forests burn more often.']}];
// how each is named in a sentence, and whether it takes a plural verb
const THE={coral:['the warm-water coral reefs',1],greenland:['the Greenland ice sheet',0],wais:['the West Antarctic ice sheet',0],permafrost:['the permafrost',0],barents:['the Barents Sea ice',0],labrador:['the Labrador Sea convection',0],glaciers:['the mountain glaciers',1],sahel:['the Sahel',0],eab:['the East Antarctic basins',1],amazon:['the Amazon rainforest',0],amoc:['the AMOC',0],boreal:['the southern boreal forest',0]};
TIPEL.forEach(e=>{e.the=THE[e.id][0];e.pl=!!THE[e.id][1]});
const TEL=Object.fromEntries(TIPEL.map(e=>[e.id,e]));
const nearHex=(la,ln)=>{let b=0,bd=1e9;HEX.forEach(h=>{let d=Math.abs(h.lo-ln);if(d>180)d=360-d;const q=(h.la-la)**2+(d*Math.cos(la*Math.PI/180))**2;if(q<bd){bd=q;b=h.i}});return b};
TIPEL.forEach(e=>e.h=nearHex(e.la,e.ln));
// the places each tip changes (the board is coarse: one hex is roughly 1,000 km across)
const TIPHEX={
 amazon:HEX.filter(h=>h.g==='tropical'&&h.lo>-85&&h.lo<-30).map(h=>h.i),
 boreal:HEX.filter(h=>h.g==='boreal'&&h.la<=53).map(h=>h.i),
 sahel:HEX.filter(h=>h.g==='desert'&&h.la>=8&&h.la<=20&&h.lo>-20&&h.lo<42).map(h=>h.i),
 reef:HEX.filter(h=>h.site==='city'&&h.coast&&Math.abs(h.la)<25).map(h=>h.i),
 europe:HEX.filter(h=>h.site==='city'&&h.coast&&h.la>=40&&h.lo>-15&&h.lo<32).map(h=>h.i),
 eurasia:HEX.filter(h=>h.site==='city'&&h.coast&&h.la>=30&&h.lo>-15&&h.lo<150).map(h=>h.i),
 useast:HEX.filter(h=>h.site==='city'&&h.coast&&h.la>=30&&h.lo>-82&&h.lo<-60).map(h=>h.i)};
const TIPGND={amazon:'savanna',boreal:'prairie',sahel:'savanna'};
// responses offered when an element tips (the decision card after the full-screen moment); 'none' = carry on
const TIPOPT={
 ice:[['def','Coastal defence programme','$60bn: flood odds from rising seas grow half as fast',60,0],['ret','Managed retreat from the lowest coasts','support −4: floods no longer cut incomes much',0,4]],
 carbon:[['meth','Emergency methane push','$40bn: cancels a third of the release for ten years',40,0]],
 amazon:[['save','Fire brigades and replanting','$50bn: halves the carbon released',50,0]],
 boreal:[['save','Fire crews and replanting','$30bn: halves the carbon released and the extra fire risk',30,0]],
 circ:[['food','Grain reserves and crop insurance','$40bn: halves the food losses',40,0]],
 water:[['water','Reservoirs and water storage','$40bn: halves the freshwater and food losses',40,0]],
 good:[['farm','Back the Sahel’s farmers','$20bn: doubles the harvest gain',20,0]],
 reef:[]};
const tipOpts=id=>{const e=TEL[id];return(TIPOPT[id]||TIPOPT[e.kind]||[]).concat(e.kind==='carbon'&&id!=='permafrost'?TIPOPT.carbon:[])};
const triInv=(u,lo,c,hi)=>u<(c-lo)/(hi-lo)?lo+Math.sqrt(u*(hi-lo)*(c-lo)):hi-Math.sqrt((1-u)*(hi-lo)*(hi-c));
const triCdf=(x,lo,c,hi)=>x<=lo?0:x>=hi?1:x<=c?(x-lo)**2/((hi-lo)*(c-lo)):1-(hi-x)**2/((hi-lo)*(hi-c));
// draw hidden thresholds for every element that hasn't tipped, from what is visible (narrowed by monitoring), above the
// warming of the moment. Called when a world is made, and by each forecast run (which mustn't know the real ones).
function tipDraw(st,seed,floorT){const k=st.tip.know||0;TIPEL.forEach((e,i)=>{if(e.id==='coral'||st.tip.at[e.id]!=null)return;
  const[lo,c,hi]=tipRange(st,e),a=Math.min(hi-0.01,Math.max(lo,floorT+0.02)),Fa=triCdf(a,lo,c,hi),u=Fa+(1-Fa)*h01((seed|0)^Math.imul(i+11,0x2545F491));
  st.tip.thr[e.id]=triInv(Math.min(0.999999,u),lo,c,hi)})}
// the range the player sees: the published one, narrowed toward the hidden value by ocean and ice monitoring (know 0–0.8)
function tipRange(st,e){const k=st.tip?st.tip.know||0:0,t=st.tip&&st.tip.real?st.tip.real[e.id]:null;if(!k||t==null)return[e.lo,e.c,e.hi];
 return[e.lo+(t-e.lo)*k,e.c+(t-e.c)*k,e.hi-(e.hi-t)*k]}
function planInit(st,seed){st.tip={thr:{},at:{coral:CFG.start-1},know:0,sl:0,ask:[],resp:{},warned:{},real:{}};st.gnd={};st.pos={};st.labs=3;st.sai=0;st.built={};
 tipDraw(st,seed,CFG.T0+0.03);st.tip.real=Object.assign({},st.tip.thr);POSTIP.forEach(p=>{if(p.start)st.pos[p.id]=CFG.start-1})}
const tipped=(st,id)=>!!(st.tip&&st.tip.at[id]!=null);
const tipAge=(st,id,y)=>tipped(st,id)?y-st.tip.at[id]:-1;
const resp=(st,id)=>st.tip&&st.tip.resp[id]||'none';
// a year of tipping: check thresholds (and early warnings), move sea level, and return the extra emissions it adds
function tipYear(st,y,ev,HE){if(!st.tip)return 0;let extra=0;
 // sea level, cm since 2027: about 0.4 cm a year now, faster with warming and with each ice sheet that has tipped (game)
 const ice={greenland:0.3,wais:0.45,eab:0.3};let rate=0.35+0.25*Math.max(0,st.T-1.2);
 Object.entries(ice).forEach(([id,r])=>{const a=tipAge(st,id,y);if(a>=0)rate+=r*Math.min(1,(a+1)/15)});
 if(tipped(st,'amoc'))rate+=0.1;st.tip.sl+=rate;
 const pf=tipAge(st,'permafrost',y);if(pf>=0)extra+=Math.min(1,0.3+0.03*pf)*(resp(st,'permafrost')==='meth'&&pf<10?0.67:1);
 const am=tipAge(st,'amazon',y);if(am>=0&&am<30)extra+=1.5*Math.min(1,(am+1)/5)*(resp(st,'amazon')==='save'?0.5:1)*(resp(st,'amazon')==='meth'&&am<10?0.67:1);
 const bo=tipAge(st,'boreal',y);if(bo>=0&&bo<20)extra+=0.6*Math.min(1,(bo+1)/5)*(resp(st,'boreal')==='save'?0.5:1)*(resp(st,'boreal')==='meth'&&bo<10?0.67:1);
 return extra}
function tipCheck(st,y,ev,HE){if(!st.tip)return;const warn=st.tech.warn&&st.tech.warn.stage>=2;
 TIPEL.forEach(e=>{if(tipped(st,e.id))return;const t=st.tip.thr[e.id];if(t==null)return;
  if(st.T>=t){st.tip.at[e.id]=y;if(TIPGND[e.id])TIPHEX[e.id].forEach(i=>st.gnd[i]=TIPGND[e.id]);
   if(e.id==='amazon')st.proj.forEach(p=>{if(p.h!=null&&TIPHEX.amazon.includes(p.h)&&p.id==='protect')p.m=Math.min(p.m||1,0.05)});
   if(!st.ghost){HE.push({h:e.h,k:'tip'});ev.push(`Tipping point at ${st.T.toFixed(2)} °C: ${e.title.replace(/^The /,'the ')}.`);st.tip.ask.push(e.id);if(e.kind!=='good')st.mandate=clamp(st.mandate+2,-50,100)}}
  else if(warn&&!st.ghost&&!st.tip.warned[e.id]&&st.T>=t-0.05){st.tip.warned[e.id]=y;
   if(!st.pending&&!st._multi&&e.kind!=='good')st.pending={text:`Early warning: ${e.the} ${e.pl?'are':'is'} showing the slowing-down that comes before a tip. It could go within a year or two.`,opts:[['Emergency methane push ($40bn): about 0.03 °C less warming over the next few years',`warn:${e.id}:delay`],[`Prepare now ($30bn): when it tips, its first response comes free`,`warn:${e.id}:prep`],['Watch and wait',`warn:${e.id}:wait`]]};
   else ev.push(`Early warning: ${e.the} ${e.pl?'are':'is'} close to tipping.`)}})}
// effects on harvests, health, the wedges and floods (all game numbers)
function tipFood(st,y){if(!st.tip)return 0;let d=0;const h=k=>k==='food'||k==='water'?0.5:1;
 if(tipped(st,'coral'))d-=0.0002;
 if(tipped(st,'barents'))d-=0.0005*(resp(st,'barents')==='food'?0.5:1);
 if(tipped(st,'labrador'))d-=0.0005*(resp(st,'labrador')==='food'?0.5:1);
 if(tipped(st,'amoc'))d-=0.003*(resp(st,'amoc')==='food'?0.5:1);
 if(tipped(st,'glaciers'))d-=0.0012*(resp(st,'glaciers')==='water'?0.5:1);
 if(tipped(st,'sahel'))d+=0.0015*(resp(st,'sahel')==='farm'?2:1);
 return d}
// thawing permafrost harms health: buildings, roads, pipelines and water systems fail as the ground slumps, and old
// mercury, contaminants and dormant pathogens wash out (game: −0.05 points a year, growing to −0.15 over 20 years)
function tipHealth(st){if(!st.tip)return 0;const pf=tipAge(st,'permafrost',st.year);return(tipped(st,'labrador')?-0.0003:0)+(tipped(st,'amoc')?-0.0008:0)+(pf>=0?-0.0005*Math.min(3,1+pf/10):0)}
function tipWedge(st){if(!st.tip)return{fw:0,bio:0};let fw=0,bio=0;if(tipped(st,'coral'))bio+=0.03;
 if(tipped(st,'glaciers'))fw+=0.08*(resp(st,'glaciers')==='water'?0.5:1);if(tipped(st,'amazon')){bio+=0.15;fw+=0.05}if(tipped(st,'boreal'))bio+=0.06;if(tipped(st,'amoc')){fw+=0.04;bio+=0.04}if(tipped(st,'sahel'))fw-=0.02;
 return{fw,bio}}
// extra yearly flood odds for a coastal city, from sea level and shifted storms
function floodExtra(st,i){if(!st.tip)return 0;const sl=Math.max(0,st.tip.sl-8);let x=0.0006*sl*(resp(st,'greenland')==='def'||resp(st,'wais')==='def'||resp(st,'eab')==='def'?0.5:1);
 if(tipped(st,'coral')&&TIPHEX.reef.includes(i))x+=0.01;if(tipped(st,'barents')&&TIPHEX.eurasia.includes(i))x+=0.01;
 if(tipped(st,'labrador')&&TIPHEX.europe.includes(i))x+=0.02;if(tipped(st,'amoc')&&(TIPHEX.europe.includes(i)||TIPHEX.useast.includes(i)))x+=0.03;return x}
const wallHolds=st=>!st.tip||st.tip.sl<30?1:clamp(1-0.01*(st.tip.sl-30),0.5,1);
const floodHit=st=>['greenland','wais','eab'].some(id=>resp(st,id)==='ret')?0.3:1;
const hydroK=st=>tipped(st,'glaciers')?0.7:1;
const fireK=st=>tipped(st,'boreal')&&resp(st,'boreal')!=='save'?1.5:1;
// a decision on a tip, or on an early warning; ghosts carry on
function tipRespond(st,id,key){const o=tipOpts(id).find(x=>x[0]===key);st.tip.ask=st.tip.ask.filter(x=>x!==id);
 if(!o||key==='none'){st.log.push({y:st.year,t:`${TEL[id].name}: carried on.`});return''}
 const free=st.tip.prep&&st.tip.prep[id];if(!free&&st.money<o[3]){st.tip.ask.unshift(id);return`Needs $${o[3]}bn`}
 if(!free)st.money-=o[3];st.mandate=clamp(st.mandate-o[4],-50,100);st.tip.resp[id]=key;
 st.log.push({y:st.year,t:`${TEL[id].name}: ${o[1].toLowerCase()}${free?' (prepared in advance)':''}.`});return''}

// ---------- research: the tree, labs, learning by doing, positive tipping points
// needs = [tech, stage] that must be reached before a lab can work on it; any = any one of those will do
const STAGEF=[1.6,1.3,1.1,0.95];
// learning by doing (Wright's law): each doubling of the amount built cuts the cost by the learning rate.
// [rate, projects' worth already built worldwide when the game starts]. Solar, wind and batteries use observed rates
// (US utility solar 24% and wind 15%, Bolinger et al. 2022; lithium-ion cells 19%, Our World in Data); the others are
// game assumptions. A project is one board project (solar 300 GW, wind 200 GW, …).
const LRN={solar:[0.24,7],wind:[0.15,5.5],owind:[0.15,1],grid:[0.19,4],heat:[0.10,3],geo:[0.10,1],steelp:[0.15,0.5],dacp:[0.12,0.5],weathp:[0.12,0.5],fusionp:[0.10,0.5]};
function learn(st,pid){const L=LRN[pid];if(!L||!st.built)return 1;const n=st.built[pid]||0;return Math.pow((L[1]+n)/L[1],Math.log2(1-L[0]))}
// positive tipping points (Global Tipping Points Report 2025): once a clean option is cheaper than the fossil one it
// spreads on its own, in every region and the rest of the world. idx = its cost against the fossil option (1 = parity).
const POSTIP=[
 {id:'solarwind',name:'Solar and wind power',start:'world',note:'Already cheaper than new fossil power almost everywhere.'},
 {id:'evs',name:'Electric cars and batteries',start:'leading',note:'Past the tipping point in leading markets.'},
 {id:'heatp',name:'Heat pumps',idx:st=>1.08*learn(st,'heat'),note:'Past it in leading markets; heat-pump programmes on the board push it worldwide.',fx:{ei:-0.002}},
 {id:'protein',name:'Alternative proteins',idx:st=>1.05*STAGEF[st.tech.protein.stage]*(st.tech.protein.open?0.9:1),note:'Tips when the research is mature: less land and methane from farming.'},
 {id:'steel',name:'Green steel',idx:st=>1.2*STAGEF[st.tech.steel.stage]*learn(st,'steelp')*(st.tech.steel.open?0.9:1),note:'Needs mature research and a plant or two built.',fx:{ci:-0.004}},
 {id:'fwind',name:'Floating offshore wind',idx:st=>1.5*STAGEF[st.tech.fwind.stage]*learn(st,'owind')*(st.tech.fwind.open?0.9:1),note:'Needs the research and several offshore farms built.',fx:{ci:-0.002}},
 {id:'storage',name:'Long-duration storage',idx:st=>1.3*STAGEF[st.tech.storage.stage]*learn(st,'grid')*(st.tech.storage.open?0.9:1),note:'Needs mature research and grid upgrades built.',fx:{ci:-0.003}}];
const posFx=(st,k)=>POSTIP.reduce((s,p)=>s+(st.pos&&st.pos[p.id]!=null&&p.fx&&p.fx[k]||0),0);
function posCheck(st,y,ev){if(!st.pos)return;POSTIP.forEach(p=>{if(st.pos[p.id]!=null||!p.idx)return;if(p.idx(st)<=1){st.pos[p.id]=y;if(!st.ghost)ev.push(`Positive tipping point: ${p.name.toLowerCase()} ${p.id==='steel'||p.id==='storage'?'is':'are'} now cheaper than the fossil option and ${p.id==='steel'||p.id==='storage'?'spreads':'spread'} on ${p.id==='steel'||p.id==='storage'?'its':'their'} own.`)}})}
// extra grid slots for wind and solar, per region (the world grid gets three times this)
function slotBonusR(st){const T=st.tech;return(T.smart.stage>=3?1:0)+(T.battery.stage>=3?2:0)+(T.storage.stage>=3?2:0)+(T.supergrid.stage>=2?1:0)}
const techOk=(st,T)=>{const n=T.needs?[T.needs]:T.any||[];if(!n.length)return true;return T.any?n.some(([id,s])=>st.tech[id].stage>=s):n.every(([id,s])=>st.tech[id].stage>=s)};
const techNeedText=T=>{const n=T.needs?[T.needs]:T.any||[];return n.map(([id,s])=>`${TC[id].name.toLowerCase()} at ${STAGES[s].toLowerCase()}`).join(T.any?' or ':' and ')};
const cropK=st=>st.tech.crops?(st.tech.crops.stage>=3?0.5:st.tech.crops.stage>=2?0.6:1):1;
// CO₂ storage falls short (30 Dec 2026). Air capture plants depend on an underground store, and each plant's store is drawn
// when it opens. Odds follow the record of large storage projects: 12 built in three decades, at least 7 of them
// underperforming or failed (ProPublica, 21 Nov 2026). The shares within each group are game numbers. That record is
// mostly CO₂ from gas processing, so for air capture it stands in as the best evidence on the storage half.
// The draw uses st.tb, which each forecast run replaces, so a forecast shows the spread and never the real result.
const STORE=[[5/12,0.9,1],[5/12,0.3,0.8],[2/12,0,0.2]]; // [odds, lowest share, highest share of the promise]
const STOREAVG=STORE.reduce((s,[o,a,b])=>s+o*(a+b)/2,0);
const storeFix=(st,s)=>st.tech.ccsmon.stage>=3?(1+s)/2:s; // mature monitoring wins back half of what is lost
const storeExp=st=>storeFix(st,STOREAVG);
function dacShare(st,p,y,ev){if(p.st==null){let u=h01((st.tb|0)^Math.imul((p.h==null?0:p.h)+31,0x27D4EB2F)^Math.imul(p.y,0x165667B1));
  for(const[o,a,b]of STORE){if(u<o||a===0){p.st=a+(b-a)*Math.min(1,u/o);break}u-=o}
  if(ev&&!st.ghost){const s=Math.round(100*storeFix(st,p.st)),w=p.h!=null?hexName(HEX[p.h]):RG[p.r].name;
   ev.push(p.st>=0.9?`The CO₂ store for the air capture plant on ${w} works: it takes in ${s}% of what was promised.`:p.st>0.2?`The CO₂ store for the air capture plant on ${w} falls short: wells clog and pressure builds, so it takes in only ${s}% of what was promised.`:`The CO₂ store for the air capture plant on ${w} fails: it takes in only ${s}% of what was promised.`)}}
 return storeFix(st,p.st)}
// How much all the world's stores together can take in a year (30 Dec 2026, second pass). Twelve large stores have opened
// since 1996, about one every two and a half years, and the most any of them has put away in a year is 2.7 Mt (Gorgon,
// 2019); climate models would need a new one every four days for 25 years (ProPublica, 'False Promises', 25 Jun 2026).
// The game allows one new store a month, each as good as that best year: about 30 times the pace so far. That pace is a
// game number. It is far below the upper limit in Kazlou et al. 2024 (0.37 Gt a year by 2030, about 600 Gt by 2100).
const STORES={mt:2.7,perYear:12,start:0.01};
const storeCap=y=>STORES.start+Math.max(0,y-CFG.start)*STORES.perYear*STORES.mt/1000;
// what one capture plant takes out a year, for a given share of its promise
const dacOut=(st,p,s)=>PJ.dacp.remove*(p.m||1)*removeK(st)*s*2**Math.max(0,st.tech.dac.stage-1)*((p.h!=null&&nbClean(st,p.h,true))||st.reg[p.r].ciI<=0.7?1:0.4);
// every plant open or being built, at today's output; unopened ones count at the average, so nothing is given away
const dacPlanned=st=>st.proj.filter(p=>p.id==='dacp').reduce((s,p)=>s+dacOut(st,p,p.st==null?storeExp(st):storeFix(st,p.st)),0);
const removeK=st=>(st.tech.remscale&&st.tech.remscale.stage>=2?2:1);
// Labs: several can work on one track. Each extra lab adds half a year of progress a year (so two labs clear a
// stage's minimum years 1.5 times as fast) and raises the yearly chance of passing the stage (1 − 0.65^labs). Each
// lab costs the research fee, paid up front each year. Game numbers.
const labsUsed=st=>TECHS.reduce((a,T)=>a+(st.tech[T.id].funded?(st.tech[T.id].n||1):0),0);
function setLabs(st,id,n){const t=st.tech[id],T=TC[id];if(st.over||t.stage>=3)return;const cur=t.funded?(t.n||1):0;n=clamp(n|0,0,4);if(n===cur)return;
 if(n>cur){if(!cur&&!techOk(st,T))return'Needs '+techNeedText(T)+' first';if(labsUsed(st)+(n-cur)>(st.labs||3))return`All ${st.labs||3} labs are busy: free one first`;
  const add=n-cur;if(!st.ghost){if(st.money<add*CFG.fundCost)return`Needs $${add*CFG.fundCost}bn`;st.money-=add*CFG.fundCost;t.paidN=(t.paidN||0)+add;st.inc.research=(st.inc.research||0)+add*CFG.fundCost}if(!cur)t.since=st.year}
 else{const back=Math.min(cur-n,t.paidN||0);if(!st.ghost&&back){st.money+=back*CFG.fundCost;t.paidN-=back;st.inc.research=Math.max(0,(st.inc.research||0)-back*CFG.fundCost)}if(n===0&&t.since!==st.year)t.yrs=Math.floor(t.yrs/4)}
 t.n=n;t.funded=n>0;t.paid=(t.paidN||0)>0;st.log.push({y:st.year,t:n?`${n} lab${n>1?'s':''} on ${T.name}.`:`Stopped research on ${T.name}.`})}
// a licence decision matters only where others would build the technology: tracks with a positive tipping point
const LICENSABLE=['protein','steel','fwind','storage'];
// a year in the labs: research events (a breakthrough, a setback, or a choice) for the tracks being worked on
function labYear(st,y,ev){if(st.ghost)return;const run=TECHS.filter(T=>st.tech[T.id].funded&&st.tech[T.id].stage<3);if(!run.length)return;
 if(rand(st)<0.16){const T=run[Math.floor(rand(st)*run.length)],t=st.tech[T.id],r=rand(st);
  if(r<0.4){t.stage++;t.yrs=0;ev.push(`Lab breakthrough: ${T.name} jumps to ${STAGES[t.stage].toLowerCase()}.`)}
  else if(r<0.75){t.yrs=Math.max(0,t.yrs-2);ev.push(`Lab setback: a ${T.name.toLowerCase()} pilot plant failed. Two years of work lost at this stage.`)}
  else if(!st.pending&&!st._multi&&!t.lic&&LICENSABLE.includes(T.id))st.pending={text:`Your ${T.name.toLowerCase()} lab has a patentable advance. With an open licence, companies everywhere can build it without paying you, so it costs 10% less against the fossil option from now on and reaches its positive tipping point sooner. After that point, the rest of the world adopts it on its own and cuts emissions you don't pay for. Or keep the patent and earn fees.`,opts:[['Open licence: 10% cheaper everywhere, tips sooner',`lic:open:${T.id}`],['Keep the patent: $40bn in fees now, tips later',`lic:keep:${T.id}`]]};else{t.stage++;t.yrs=0;ev.push(`Lab breakthrough: ${T.name} jumps to ${STAGES[t.stage].toLowerCase()}.`)}}
 if(st.labs<4&&y>=2035&&rand(st)<0.03){st.labs=4;ev.push('A foundation endows a fourth research lab.')}}

// ---------- 2027 to 2100
// one-year turns to 2050, then five-year turns: 2051–55 … 2096–2100
const turnLen=st=>st.year>2050?Math.max(1,Math.min(5,CFG.end-st.year+1)):1;
// after 2050 economies grow more slowly (game: growth rates scaled by GSLOW), so emissions with no action level off
const GSLOW=0.3;
const GROSS0=REGIONS.reduce((s,r)=>s+r.e0,0)+REST.fossil+REST.land;
// after 2050 the non-CO₂ warming follows what the world still emits, so warming stops when emissions stop (the IPCC's
// best estimate of the warming left after net zero is about zero). Before 2050 it is the calibrated constant.
function nonCO2(st,y){if(y<=2050)return CFG.nonco2;const g=REGIONS.reduce((s,R)=>s+st.reg[R.id].E,0)+st.rest+st.land;return CFG.nonco2*clamp(g/GROSS0,0,1.3)}
// solar geoengineering: masking ramps up 0.1 °C a year to 0.5 °C while the rule is on; switched off, it fades 0.15 °C a
// year, so the warming it hid comes back fast. Returns this year's change to warming.
function saiYear(st,y,ev){const on=st.rules.sai&&st.rules.sai.lvl>0;let d=0;
 if(on){const n=Math.min(0.5,st.sai+0.1);d=-(n-st.sai);st.sai=n}else if(st.sai>0){const n=Math.max(0,st.sai-0.15);d=st.sai-n;st.sai=n;if(!st.ghost)ev.push(`Solar geoengineering has stopped: ${d.toFixed(2)} °C of hidden warming came back this year${n>0?', and more is still coming':''}.`)}
 return d}
const saiCost=st=>st.rules.sai&&st.rules.sai.lvl?20:0;
function endTurn(st){if(st.over||st.pending||(st.tip&&st.tip.ask.length))return null;const n=turnLen(st),all=[];st.turnN=n;
 for(let k=0;k<n;k++){st._multi=k<n-1;const ev=step(st);all.push(...ev);if(st.over||st.pending)break}st._multi=false;return all}
const coolNow=(st,y)=>st.tip&&st.tip.cool&&y<st.tip.cool.until?0.006:0;
// floating offshore wind: sea hexes one ring further out than the coastal waters (the board has no bathymetry, so
// "deep" means the second ring from land; fixed-bottom turbines stop at about 60 m). They take the nearest region's books
// and the grid of the coastal water next to them.
const DEEP=new Set(HEX.filter(h=>h.g==='sea'&&!h.reg&&h.nb.some(j=>HEX[j].g==='sea'&&HEX[j].reg)).map(h=>h.i));
const regOf=i=>HEX[i].reg||(DEEP.has(i)?HEX[HEX[i].nb.find(j=>HEX[j].reg)].reg:null);
DEEP.forEach(i=>{const L=HEX[i].nb.filter(j=>GBASE[j]!=null);if(L.length){GBASE[i]=Math.round(L.reduce((s,j)=>s+GBASE[j],0)/L.length);GFROM[i]=GFROM[L[0]]}});
// supergrids: a hex's grid is pulled toward its cleanest neighbour
function gridG(st,i){const g=gridG0(st,i);if(g==null||!st.tech.supergrid||st.tech.supergrid.stage<2)return g;const n=HEX[i].nb.map(j=>gridG0(st,j)).filter(x=>x!=null);if(!n.length)return g;return Math.max(10,Math.round(0.6*g+0.4*Math.min(g,...n)))}
