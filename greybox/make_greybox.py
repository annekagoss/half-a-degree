"""Build prototype/greybox.html: the M0 prototype with the hex rules (hex rules doc, 6 Dec 2026) on plain coloured hexes.

Copies prototype/index.html, adds the 576 hexes from painted/hexdata.json to the sim, and swaps the Build tab's
region buttons for a board you place projects on. M0 itself (index.html) is left as it is.
Usage: python3 make_greybox.py
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.join(HERE, '..', 'prototype') + os.sep
src = open(REPO + 'index.html', encoding='utf8').read()
hexdata = open(os.path.join(HERE, 'hexdata.json')).read()  # the 576 hexes, from the painted board (painted/hexdata.json)
out = src


def sub(old, new, count=1):
    global out
    n = out.count(old)
    if n != count:
        sys.exit(f'expected {count} of {old[:80]!r}, found {n}')
    out = out.replace(old, new)


# ---------------------------------------------------------------- the sim
sub("{id:'grid',max:4,", "{id:'owind',max:6,name:'Offshore wind, 100 GW',sector:'Power',cost:220,build:3,upfront:0.1,cut:0.2,vre:1,regions:['north','rising','petro'],catch:'New in the grey-box. Steadier winds than on land, built at sea next to a coast. Needs a free grid slot in the region.'},\n {id:'grid',max:4,")

SIMHEX = r"""
// ---- grey-box: hexes are places to build (hex rules doc, 6 Dec 2026). The sim still counts by region;
// the hex sets how well a project works and what its neighbours do to it.
const HXD=__HEXDATA__;
const HEX=HXD.hex.map(([c,r,g,reg,f,site,k,la,lo],i)=>({i,c,r,g:HXD.grounds[g],reg:reg<0?null:HXD.regions[reg],land:!!(f&1),coast:!!(f&2),river:!!(f&4),snow:!!(f&8),site,k,la,lo,name:HXD.names[i]||'',rivers:HXD.rivers[i]||[]}));
const HAT={};HEX.forEach(h=>HAT[h.c+','+h.r]=h.i);
// neighbours in edge order: north-east, east, south-east, south-west, west, north-west (odd rows sit half a hex right)
HEX.forEach(h=>{const d=h.r%2===0?[[0,-1],[1,0],[0,1],[-1,1],[-1,0],[-1,-1]]:[[1,-1],[1,0],[1,1],[0,1],[-1,0],[0,-1]];h.edge=d.map(([a,b])=>HAT[(h.c+a)+','+(h.r+b)]);h.nb=h.edge.filter(x=>x!=null)});
const GN={sea:'Sea',seaice:'Sea ice',icesheet:'Ice sheet',tundra:'Tundra',boreal:'Boreal forest',tropical:'Tropical forest',prairie:'Prairie',savanna:'Savanna',farm:'Farmland',desert:'Desert',mountain:'Mountains'};
const FOREST=['boreal','tropical'],CLEAN=['solar','wind','owind','nuclear','geo','hydro'],FITM=[0,1,1.25];
const COASTCITY=HEX.filter(h=>h.site==='city'&&h.coast).map(h=>h.i);
const SMOKEHEX=HEX.filter(h=>h.site==='coal'&&h.nb.some(j=>HEX[j].site==='city')).map(h=>h.i);
function hexName(h){return h.name||`a ${GN[h.g].toLowerCase()} hex at ${Math.abs(Math.round(h.la))}°${h.la>=0?'N':'S'} ${Math.abs(Math.round(h.lo))}°${h.lo>=0?'E':'W'}`}
// how well each project fits a hex: [0 no | 1 works | 2 best, why]
function fitOf(pid,i){const h=HEX[i],g=h.g,s=h.site,land=h.land&&g!=='icesheet',trop=Math.abs(h.la)<25;
 if(!h.reg)return[0,'Outside the three regions'];
 if(pid==='retire')return s==='coal'?[2,'Coal plants']:[0,'Only on a coal site'];
 if(pid==='methcap')return s==='oil'?[2,'Oil and gas field']:[0,'Only on an oil field'];
 if(pid==='heat'||pid==='steelp')return s==='city'?[pid==='heat'&&Math.abs(h.la)>35?2:1,pid==='heat'&&Math.abs(h.la)>35?'Cold city':'City']:[0,'Only in a city'];
 if(pid==='walls')return s==='city'&&h.coast?[2,'Coastal city']:land&&h.coast&&!s?[1,'Low coast']:[0,'Only on a coast'];
 if(s)return[0,'Already a city, field or plant here'];
 if(pid==='owind')return g==='sea'?[2,'Sea next to a coast']:[0,'Only at open sea next to a coast'];
 if(!land)return[0,g==='icesheet'?'Not on the ice sheet':'Only on land'];
 switch(pid){
  case'solar':return g==='desert'?[2,'Desert sun']:['prairie','savanna','farm'].includes(g)?[1,g==='farm'?'Takes farmland':'Open grassland']:[0,'Not on '+GN[g].toLowerCase()];
  case'wind':return h.coast||g==='prairie'?[2,h.coast?'Coastal winds':'Open plains']:FOREST.includes(g)?[0,'Not in forest']:[1,'Inland'];
  case'grid':return[1,'Anywhere in the region'];
  case'nuclear':return g==='mountain'?[0,'Not in mountains']:h.coast||h.river?[2,'Cooling water']:[1,'Water piped in'];
  case'geo':return g==='mountain'?[2,'Hot rock near the surface']:[1,'Deep drilling'];
  case'hydro':return!h.river?[0,'Only on a river']:g==='mountain'||h.nb.some(j=>HEX[j].g==='mountain')?[2,'River below mountains']:[1,'Lowland river'];
  case'refor':return!trop?[0,'Only in the tropics']:g==='savanna'?[2,'Cleared tropical land']:g==='farm'?[1,'Takes farmland']:[0,g==='tropical'?'Forest still stands here: protect it':'Not on '+GN[g].toLowerCase()];
  case'boreal':return g==='tundra'?[2,'Tundra edge']:['prairie','farm'].includes(g)&&Math.abs(h.la)>45?[1,'Northern grassland']:[0,g==='boreal'?'Forest still stands here: protect it':'Only in the far north'];
  case'protect':return g==='tropical'?[2,'Standing rainforest']:g==='boreal'?[1,'Standing boreal forest']:[0,'Only where forest stands'];
  case'mini':return h.reg!=='rising'?[0,'Only where people lack power (Rising Giant)']:['savanna','farm'].includes(g)?[2,'Villages off the grid']:[1,'Rural land'];
  case'dacp':return g==='desert'?[2,'Cheap land and sun']:[1,'Any land'];}
 return[0,'']}
// output multiplier on a hex: best ground +25%; protecting forest cuts that hex's share of land emissions
function hexMult(pid,i){if(pid==='protect')return HEX[i].g==='tropical'?0.4:0.05;if(['retire','methcap'].includes(pid))return 1;return FITM[fitOf(pid,i)[0]]}
function occupied(st,i){return st.proj.some(p=>p.h===i)}
function nbClean(st,i,running){return HEX[i].nb.some(j=>HEX[j].site==='solar'||HEX[j].site==='wind'||st.proj.some(p=>p.h===j&&CLEAN.includes(p.id)&&(!running||st.year>=p.done)))}
// neighbour effects (hex rules doc, "Neighbours"); c = cost multiplier
function nbMods(st,pid,i){const P=PJ[pid],h=HEX[i],m=[];
 if(P.vre&&nbClean(st,i))m.push({k:'grid',t:'Shared grid with clean power next door: 10% cheaper',c:0.9});
 if(pid==='dacp'&&!h.nb.some(j=>HEX[j].site==='oil'))m.push({k:'store',t:'No oil field next door to store the CO₂: 20% dearer',c:1.2,bad:1});
 if(pid==='dacp'||pid==='steelp')m.push(nbClean(st,i)?{k:'clean',t:'Clean power next door: full output'}:{k:'dirty',t:pid==='dacp'?'No clean power next door: removes much less while the grid is dirty':'No clean power next door: 20% less effective',bad:1});
 if(['refor','boreal','protect'].includes(pid)&&h.nb.some(j=>FOREST.includes(HEX[j].g)))m.push({k:'corridor',t:'Forest corridor: counts double for the Biosphere'});
 if(pid==='boreal'&&h.snow)m.push({k:'albedo',t:'Next to snow or ice: dark trees add twice the warming',bad:1});
 if(pid==='retire'&&h.nb.some(j=>HEX[j].site==='city'))m.push({k:'smoke',t:'Next to a city: closing it lifts Health'});
 if(['refor','boreal'].includes(pid)&&h.nb.some(j=>st.proj.some(p=>p.h===j&&PJ[p.id].sink)))m.push({k:'fire',t:'Next to other planted forest: a fire can spread',bad:1});
 return m}
"""
sub("const PJ=Object.fromEntries(PROJ.map(p=>[p.id,p]));", "const PJ=Object.fromEntries(PROJ.map(p=>[p.id,p]));" + SIMHEX.replace('__HEXDATA__', hexdata))

sub("function costOf(st,P){let c=P.cost,b=P.build;", "function costOf(st,P,i){let c=P.cost,b=P.build;if(i!=null)nbMods(st,P.id,i).forEach(m=>{if(m.c)c*=m.c});")
sub("""function canBuild(st,pid,rid){const P=PJ[pid],{cost}=costOf(st,P);
 if(st.over)return'The game is over';
 if(!P.regions.includes(rid))return'Not available here';""", """function canBuild(st,pid,rid,i){const P=PJ[pid],{cost}=costOf(st,P,i);
 if(st.over)return'The game is over';
 if(i!=null){const f=fitOf(pid,i);if(!f[0])return f[1];if(occupied(st,i))return'Already built on';rid=HEX[i].reg}
 else if(!P.regions.includes(rid))return'Not available here';""")
sub("if(P.coalRetire&&n>=RG[rid].coal)", "if(i==null&&P.coalRetire&&n>=RG[rid].coal)")
sub("if(P.max&&n>=P.max)", "if(i==null&&P.max&&n>=P.max)")
sub("""function build(st,pid,rid){if(canBuild(st,pid,rid))return false;const P=PJ[pid],{cost,build}=costOf(st,P);
 st.money-=cost;st.proj.push({id:pid,r:rid,y:st.year,done:st.year+build,stored:0,meth:null,fires:0});
 st.log.push({y:st.year,t:`Started ${P.name} in ${RG[rid].name} ($${cost}bn, ready ${st.year+build}).`});return true}""",
    """function build(st,pid,rid,i){if(canBuild(st,pid,rid,i))return false;if(i!=null)rid=HEX[i].reg;const P=PJ[pid],{cost,build}=costOf(st,P,i);
 st.money-=cost;st.proj.push({id:pid,r:rid,y:st.year,done:st.year+build,stored:0,meth:null,fires:0,h:i==null?null:i,m:i==null?null:hexMult(pid,i)});
 st.log.push({y:st.year,t:`Started ${P.name} in ${i==null?RG[rid].name:hexName(HEX[i])+' ('+RG[rid].name+')'} ($${cost}bn, ready ${st.year+build}).`});return true}""")

# the yearly step
sub("const y=st.year,ev=[],prevE=st.E;", "const y=st.year,ev=[],prevE=st.E,HE=[];")
sub("if(P.hydro&&p.meth==null){p.meth=p.r==='rising'?", "if(P.hydro&&p.meth==null){p.meth=(p.h!=null?Math.abs(HEX[p.h].la)<25:p.r==='rising')?")
sub("b.cut+=P.cut*eff*(p.id==='solar'&&R.solarBoost?R.solarBoost:1);", "b.cut+=P.cut*eff*(p.m!=null?p.m:(p.id==='solar'&&R.solarBoost?R.solarBoost:1));")
sub("  else if(P.cut){b.cut+=P.cut;", "  else if(P.cut){b.cut+=P.cut*(p.m!=null?p.m:1)*(p.h!=null&&p.id==='steelp'&&!nbClean(st,p.h,true)?0.8:1);")
sub("if(P.sink){const s=P.sink*Math.min(1,(age+1)/P.ramp);sink+=s;p.stored+=s;if(P.albedo)albedo+=P.albedo;",
    "if(P.sink){const s=P.sink*Math.min(1,(age+1)/P.ramp)*(p.m||1);sink+=s;p.stored+=s;if(P.albedo)albedo+=P.albedo*(p.h!=null&&HEX[p.h].snow?2:1);")
sub("""   const ch=P.fire[0]+P.fire[1]*Math.max(0,st.T-1.5);
   if(rand(st)<ch){const rel=0.5*p.stored;extra+=rel;p.stored-=rel;p.done=y+1;p.fires++;burned++;ev.push(`Wildfire burns the ${P.name.toLowerCase()} in ${R.name}, releasing ${rel.toFixed(2)} Gt of CO₂. It will regrow.`)}}""",
    """   const ch=P.fire[0]+P.fire[1]*(p.h!=null?HEX[p.h].k:1)*Math.max(0,st.T-1.5);
   if(p.burnY!==y&&rand(st)<ch){const rel=0.5*p.stored;extra+=rel;p.stored-=rel;p.done=y+1;p.fires++;p.burnY=y;burned++;ev.push(`Wildfire burns the ${P.name.toLowerCase()} in ${p.h!=null?hexName(HEX[p.h]):R.name}, releasing ${rel.toFixed(2)} Gt of CO₂. It will regrow.`);
    // fire runs along continuous fuel: planted forest next door can catch
    if(p.h!=null){HE.push({h:p.h,k:'fire'});st.proj.forEach(q=>{if(q!==p&&q.h!=null&&PJ[q.id].sink&&y>=q.done&&q.burnY!==y&&HEX[p.h].nb.includes(q.h)&&rand(st)<0.35){const r2=0.5*q.stored;extra+=r2;q.stored-=r2;q.done=y+1;q.fires++;q.burnY=y;burned++;HE.push({h:q.h,k:'fire'});ev.push(`The fire spreads to the ${PJ[q.id].name.toLowerCase()} next door, releasing ${r2.toFixed(2)} Gt.`)}})}}}""")
sub("if(P.remove)remove+=P.remove*2**Math.max(0,st.tech.dac.stage-1)*(st.reg.petro.ciI>0.7?0.4:1)});",
    "if(P.remove)remove+=P.remove*(p.m||1)*2**Math.max(0,st.tech.dac.stage-1)*((p.h!=null&&nbClean(st,p.h,true))||st.reg[p.r].ciI<=0.7?1:0.4)});")
sub("st.landOS+=0.004*(st.land/REST.land)-0.002*act('refor')-0.001*act('boreal');",
    "const cor=id=>st.proj.filter(p=>p.id===id&&y>=p.done).reduce((s,p)=>s+(p.h!=null&&HEX[p.h].nb.some(j=>FOREST.includes(HEX[j].g))?2:1),0);\n st.landOS+=0.004*(st.land/REST.land)-0.002*cor('refor')-0.001*cor('boreal')-0.001*(cor('protect')-act('protect'));")
sub("so.health=clamp(so.health+0.0005-0.002*d", "so.health=clamp(so.health+0.0005+0.0003*SMOKEHEX.filter(i=>st.proj.some(p=>p.h===i&&p.id==='retire'&&y>=p.done)).length-0.002*d")
sub("st.crisis=crisis>0;", """st.crisis=crisis>0;
 // grey-box: storm surges hit coastal cities, more often where it is warmer; sea walls on the city or next to it hold
 COASTCITY.forEach(i=>{const h=HEX[i],ch=0.01+0.04*Math.max(0,h.k*st.T-1.3);if(h01((st.tb|0)^Math.imul(i+7,0x27D4EB2F)^Math.imul(y,0x165667B1))<ch){const held=[i,...h.nb].some(j=>st.proj.some(p=>p.h===j&&p.id==='walls'&&y>=p.done));HE.push({h:i,k:held?'held':'flood'});if(!held)so.income=clamp(so.income-0.001,0,1);if(!st.ghost)ev.push(held?`Sea walls hold back a storm surge in ${hexName(h)}.`:`A storm surge floods ${hexName(h)}. Incomes there take a hit.`)}});""")
sub("if(P.landCut)landCut+=P.landCut*Math.min(1,(age+1)/P.ramp);", "if(P.landCut)landCut+=P.landCut*Math.min(1,(age+1)/P.ramp)*(p.m!=null?p.m:1);")
sub(" st.year++;st.hist.push(", " st.hexEv=HE;st.year++;st.hist.push(")
sub("ghostRun,forecast}})();", "ghostRun,forecast,HEX,GN,fitOf,nbMods,occupied,hexName,hexMult,FITM,FOREST,CLEAN}})();")

# ---------------------------------------------------------------- the page
sub("<title>Half a Degree prototype</title>", "<title>Half a Degree grey-box: hexes</title>")
sub("Prototype · a planet-scale climate simulator, 2027 to 2050. Numbers are approximate and meant to be argued with.",
    "Grey-box · the M0 prototype with hexes as places to build. Plain colours on purpose: this tests the rules, not the look. Numbers are approximate and meant to be argued with.")
sub("and spend your budget on projects in the regions. Read each card's catch: upfront emissions, grid slots, fire risk, reservoir methane.",
    "then pick a project and click a lit hex on the board to build it there. Brighter hexes are better ground (+25%), and some neighbours help or hurt: hover a hex to see why.")
sub("then build solar in the Petro Bloc, protect standing forest in the Rising Giant, and methane capture in the Petro Bloc.",
    "then build solar on a desert hex, protect a rainforest hex, and put methane capture on an oil field.")
sub("""  <h2 style="margin-top:24px">Build</h2>
  <p class="note" id="buildhint"></p>
  <div class="cards" id="projects"></div>""", """  <h2 style="margin-top:24px">Build on the board</h2>
  <p class="note" id="buildhint"></p>
  <div class="boardwrap">
    <div class="panel boardpanel">
      <div class="bctl" role="group" aria-label="Board view"><button data-bv="all" class="primary">Whole world</button><button data-bv="north">Rich North</button><button data-bv="petro">Petro Bloc</button><button data-bv="rising">Rising Giant</button><span class="sp"></span><button data-bz="in" aria-label="Zoom in">+</button><button data-bz="out" aria-label="Zoom out">−</button></div>
      <svg id="hexboard" role="img" aria-label="The board: 576 hexes coloured by their ground, with cities, oil fields, coal plants and your projects"></svg>
      <div class="bkey" id="bkey"></div>
    </div>
    <aside class="panel pick" id="pick" aria-label="Pick a project"></aside>
  </div>""")

CSS = """
/* grey-box board */
.boardwrap{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:12px;align-items:start}
@media(max-width:900px){.boardwrap{grid-template-columns:1fr}}
.boardpanel{padding:10px}
#hexboard{width:100%;aspect-ratio:2/1;display:block;background:#07101e;border-radius:8px;touch-action:none;cursor:grab;user-select:none}
#hexboard.picking{cursor:pointer}
.bctl{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px}.bctl .sp{flex:1}
.bctl button{min-height:32px;padding:4px 10px;font-size:13px}
.bkey{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:12px;color:var(--muted);margin-top:8px;align-items:center}
.bkey i{display:inline-block;width:11px;height:11px;border-radius:2px;margin-right:5px;vertical-align:-1px}
.pick{position:sticky;top:calc(var(--hh,0px) + 10px);max-height:calc(100vh - var(--hh,0px) - 20px);overflow:auto}
.pick h3{margin:2px 0 6px}
.pick .selp{border:1px solid var(--acc);border-radius:10px;padding:10px;margin-bottom:12px;background:#0b1d33}
.pick .selp header{display:flex;justify-content:space-between;align-items:center;font-size:12px;color:var(--muted)}
.pick .selp header button{min-height:28px;padding:2px 10px;font-size:12px}
.pick .selp p{margin:6px 0;font-size:13px}
.plist h4{margin:10px 0 4px;font-size:12px;color:var(--muted);font-weight:600}
.plist button{display:flex;justify-content:space-between;gap:8px;width:100%;text-align:left;margin:0 0 4px;min-height:34px;padding:5px 10px;font-size:13px}
.plist button.sel{border-color:var(--acc);background:#10324a}
.plist button:disabled{opacity:.45;cursor:not-allowed}
#hexboard text{font:700 .42px Inter,system-ui,sans-serif;fill:#e7ecf6;stroke:none}
#tip div.htip{display:block;max-width:300px;line-height:1.45}
.htip b.ok{color:var(--safe)}.htip b.no{color:var(--over)}.htip .g{color:var(--safe)}.htip .r{color:var(--over)}
"""
sub("</style>", CSS + "</style>")

PROJECTS_JS = r"""function projects(){const st=G.st;
 $('buildhint').textContent=`You have $${Math.round(st.money)}bn. Grid slots free: ${REGIONS.map(R=>`${R.name} ${S.slotsFree(st,R.id)}`).join(', ')}. ${BSEL?'Click a lit hex to build there.':'Pick a project on the right, then a hex.'}`;
 boardDraw();pickPanel();
 const mine=st.proj.map(p=>{const P=PJ[p.id];let s=st.year<p.done?`Building, ready ${p.done}`:'Running';if(p.fires&&st.year<p.done)s=`Regrowing after fire`;
  let x='';if(p.meth!=null)x=`reservoir methane ${p.meth.toFixed(2)} Gt/yr`;if(P.sink)x=`stored ${p.stored.toFixed(2)} Gt${p.fires?`, ${p.fires} fire${p.fires>1?'s':''}`:''}`;if(p.id==='protect')x=`cuts ${p.m} Gt/yr of land emissions`;else if(p.m>1)x=(x?x+' · ':'')+'best ground +25%';
  return`<tr><td>${P.name}</td><td>${p.h!=null?S.hexName(S.HEX[p.h]):''} (${RG[p.r].name})</td><td>${s}</td><td>${x}</td></tr>`}).join('');
 $('mine').innerHTML=mine?`<table><thead><tr><th>Project</th><th>Where</th><th>Status</th><th>Notes</th></tr></thead><tbody>${mine}</tbody></table>`:'<p class="note">Nothing built yet.</p>'}
// ---- the grey-box board
let BSEL=null,BHOV=null,BDRAG=null,BREADY=false;
const S3=Math.sqrt(3),HPT=[[0,-1],[S3/2,-.5],[S3/2,.5],[0,1],[-S3/2,.5],[-S3/2,-.5]],hc=h=>[(h.c+0.5*(h.r%2))*S3,h.r*1.5];
const WORLD={x:-1.7,y:-1.8,w:58,h:29};let BVIEW={...WORLD};
const BCOL={sea:'#21324a',seaice:'#8399ad',icesheet:'#d3dce5',tundra:'#7a6b53',boreal:'#39543a',tropical:'#2a6036',prairie:'#979255',savanna:'#a99656',farm:'#b4a064',desert:'#c38e55',mountain:'#7b7772'};
const BREG={north:'#a98bff',petro:'#30b04a',rising:'#d7e35a'};
const BCODE={solar:'SO',wind:'WI',owind:'OW',grid:'GR',retire:'CL',nuclear:'NU',geo:'GE',hydro:'HY',refor:'RF',boreal:'BF',protect:'PF',methcap:'MC',heat:'HP',mini:'MG',walls:'SW',steelp:'ST',dacp:'DA'};
const BEST={solar:'Best on desert; also prairie, savanna and farmland',wind:'Best on coasts and open plains; not in forest',owind:'At open sea next to a coast',grid:'Anywhere in a region: adds 2 grid slots there',retire:'On a coal site',nuclear:'Best by a coast or a river',geo:'Best in mountains',hydro:'On a river; best below mountains',refor:'In the tropics: best on savanna, also farmland',boreal:'In the far north: best on tundra',protect:'Where forest stands: best rainforest',methcap:'On an oil field',heat:'In a city; best in cold ones',mini:'In the Rising Giant: best on savanna and farmland',walls:'Coastal cities and low coasts; also guards the hexes next door',steelp:'In a city; clean power next door for full effect',dacp:'Best in desert, with an oil field and clean power next door'};
const pts=(x,y,s)=>HPT.map(([a,b])=>(x+a*s).toFixed(2)+','+(y+b*s).toFixed(2)).join(' ');
function setView(v){const w=clamp(v.w,7,WORLD.w),h=w/2;BVIEW={w,h,x:clamp(v.x,WORLD.x-w*.25,WORLD.x+WORLD.w-w*.75),y:clamp(v.y,WORLD.y-h*.25,WORLD.y+WORLD.h-h*.75)};$('hexboard').setAttribute('viewBox',`${BVIEW.x.toFixed(2)} ${BVIEW.y.toFixed(2)} ${BVIEW.w.toFixed(2)} ${BVIEW.h.toFixed(2)}`)}
function zoomAt(px,py,f){const w=clamp(BVIEW.w*f,7,WORLD.w),k=w/BVIEW.w;setView({w,x:px-(px-BVIEW.x)*k,y:py-(py-BVIEW.y)*k})}
function viewRegion(r){if(r==='all'){setView(WORLD);return}const c=S.HEX.filter(h=>h.reg===r&&h.land).map(hc),xs=c.map(p=>p[0]),ys=c.map(p=>p[1]);
 let x0=Math.min(...xs)-2,x1=Math.max(...xs)+2,y0=Math.min(...ys)-2,y1=Math.max(...ys)+2,w=Math.max(x1-x0,(y1-y0)*2);setView({w,x:(x0+x1)/2-w/2,y:(y0+y1)/2-w/4})}
function siteGlyph(h,x,y){const s=h.site,Y=y-.3;
 if(s==='city')return`<g fill="#ece4cf"><rect x="${(x-.42).toFixed(2)}" y="${(Y-.05).toFixed(2)}" width=".22" height=".42"/><rect x="${(x-.14).toFixed(2)}" y="${(Y-.32).toFixed(2)}" width=".26" height=".69"/><rect x="${(x+.18).toFixed(2)}" y="${(Y+.05).toFixed(2)}" width=".22" height=".32"/></g>`;
 if(s==='oil')return`<path d="M${(x-.3).toFixed(2)} ${(Y+.36).toFixed(2)}L${x.toFixed(2)} ${(Y-.36).toFixed(2)}L${(x+.3).toFixed(2)} ${(Y+.36).toFixed(2)}Z" fill="#141414" stroke="#d9a441" stroke-width=".06"/><circle cx="${x.toFixed(2)}" cy="${(Y-.45).toFixed(2)}" r=".12" fill="#ffb347"/>`;
 if(s==='coal')return`<circle cx="${x.toFixed(2)}" cy="${Y.toFixed(2)}" r=".3" fill="#1d1d1d" stroke="#8a8a8a" stroke-width=".06"/><circle cx="${(x+.25).toFixed(2)}" cy="${(Y-.4).toFixed(2)}" r=".16" fill="#8a8a8a" fill-opacity=".7"/>`;
 if(s==='solar')return`<rect x="${(x-.32).toFixed(2)}" y="${(Y-.18).toFixed(2)}" width=".64" height=".36" fill="#2b4a7a" stroke="#ffd166" stroke-width=".05"/>`;
 if(s==='wind')return`<path d="M${x.toFixed(2)} ${(Y+.4).toFixed(2)}V${(Y-.1).toFixed(2)}M${x.toFixed(2)} ${(Y-.1).toFixed(2)}l-.3 -.18M${x.toFixed(2)} ${(Y-.1).toFixed(2)}l.3 -.18M${x.toFixed(2)} ${(Y-.1).toFixed(2)}v-.34" stroke="#f2f2f2" stroke-width=".07" fill="none"/>`;
 return''}
function boardInit(){const s=$('hexboard');let g='',rv='',rb='',si='';
 S.HEX.forEach(h=>{const[x,y]=hc(h);g+=`<polygon points="${pts(x,y,.985)}" fill="${BCOL[h.g]}"/>`;
  if(h.river)rv+=`<path d="M${(x-.55).toFixed(2)} ${(y+.45).toFixed(2)}q.14 -.2 .28 0t.28 0t.28 0t.28 0"/>`;
  if(h.site)si+=siteGlyph(h,x,y);
  // region outline: an edge where the next hex is in another region, sea or off the board
  if(h.reg&&h.land)h.edge.forEach((j,k)=>{const n=j==null?null:S.HEX[j];if(n&&n.land&&n.reg===h.reg)return;const a=HPT[k],b=HPT[(k+1)%6],f=.86;rb+=`<path d="M${(x+a[0]*f).toFixed(2)} ${(y+a[1]*f).toFixed(2)}L${(x+b[0]*f).toFixed(2)} ${(y+b[1]*f).toFixed(2)}" stroke="${BREG[h.reg]}"/>`})});
 s.innerHTML=`<g>${g}</g><g fill="none" stroke="#6fb3ff" stroke-width=".07" stroke-opacity=".8">${rv}</g><g stroke-width=".11" stroke-linecap="round" stroke-opacity=".85">${rb}</g><g>${si}</g><g id="b-hl" pointer-events="none"></g><g id="b-pr" pointer-events="none"></g><g id="b-ev" pointer-events="none"></g><g id="b-hov" pointer-events="none"></g>`;
 setView(BVIEW);
 const toSvg=e=>{const r=s.getBoundingClientRect(),k=Math.min(r.width/BVIEW.w,r.height/BVIEW.h),ox=(r.width-BVIEW.w*k)/2,oy=(r.height-BVIEW.h*k)/2;return[BVIEW.x+(e.clientX-r.left-ox)/k,BVIEW.y+(e.clientY-r.top-oy)/k]};
 const hexAt=e=>{const[x,y]=toSvg(e);let best=null,bd=1e9;const r0=Math.round(y/1.5);for(let r=r0-1;r<=r0+1;r++){const c0=Math.round(x/S3-0.5*((r%2+2)%2));for(let c=c0-1;c<=c0+1;c++){const i=S.HEX.findIndex(h=>h.c===c&&h.r===r);if(i<0)continue;const[hx,hy]=hc(S.HEX[i]),d=(hx-x)**2+(hy-y)**2;if(d<bd){bd=d;best=i}}}return bd<1.05?best:null};
 s.addEventListener('wheel',e=>{e.preventDefault();const[px,py]=toSvg(e);zoomAt(px,py,e.deltaY>0?1.15:1/1.15)},{passive:false});
 s.addEventListener('pointerdown',e=>{BDRAG={x:e.clientX,y:e.clientY,v:{...BVIEW},moved:false};s.setPointerCapture(e.pointerId);s.style.cursor='grabbing'});
 s.addEventListener('pointermove',e=>{if(BDRAG){const dx=e.clientX-BDRAG.x,dy=e.clientY-BDRAG.y;if(!BDRAG.moved&&Math.hypot(dx,dy)>5)BDRAG.moved=true;
   if(BDRAG.moved){const r=s.getBoundingClientRect(),k=Math.min(r.width/BDRAG.v.w,r.height/BDRAG.v.h);setView({...BDRAG.v,x:BDRAG.v.x-dx/k,y:BDRAG.v.y-dy/k});tipHide();return}}
  const i=hexAt(e);if(i!==BHOV){BHOV=i;boardHover()}if(i==null)tipHide();else tipShow(e,hexTip(i))});
 s.addEventListener('pointerup',e=>{const d=BDRAG;BDRAG=null;s.style.cursor='';if(d&&!d.moved){const i=hexAt(e);if(i!=null)boardClick(i,e)}});
 s.addEventListener('pointerleave',()=>{if(BDRAG)return;BHOV=null;boardHover();tipHide()});
 $('bkey').innerHTML=Object.entries(S.GN).map(([k,n])=>`<span><i style="background:${BCOL[k]}"></i>${n}</span>`).join('')+
  Object.entries(BREG).map(([k,c])=>`<span><i style="background:none;border:2px solid ${c}"></i>${RG[k].name}</span>`).join('')+
  `<span><i style="background:none;border:2px solid #ff7a1a;border-radius:50%"></i>Fire last year</span><span><i style="background:none;border:2px solid #4c9cf0;border-radius:50%"></i>Flood</span><span><i style="background:none;border:2px solid #3fd18a;border-radius:50%"></i>Sea walls held</span><span>Dashed label: still building</span>`;
 BREADY=true}
function boardDraw(){if(!BREADY)boardInit();const st=G.st;let hl='',pr='',ev='';$('hexboard').classList.toggle('picking',!!BSEL);
 if(BSEL)S.HEX.forEach(h=>{const f=S.fitOf(BSEL,h.i)[0];if(!f||S.occupied(st,h.i))return;const why=S.canBuild(st,BSEL,null,h.i),[x,y]=hc(h);
  hl+=`<polygon points="${pts(x,y,.93)}" fill="#4cc9f0" fill-opacity="${why?(f===2?.16:.07):(f===2?.6:.3)}" stroke="#bfefff" stroke-opacity="${why?.2:.9}" stroke-width=".06"/>`});
 st.proj.forEach(p=>{if(p.h==null)return;const h=S.HEX[p.h],[x,y]=hc(h),bld=st.year<p.done,burnt=p.burnY===st.year-1,Y=h.site?y+.38:y;
  pr+=`<rect x="${(x-.52).toFixed(2)}" y="${(Y-.3).toFixed(2)}" width="1.04" height=".6" rx=".14" fill="#0d1424" stroke="${burnt?'#ff6b5b':bld?'#93a0bd':'#3fd18a'}" stroke-width=".07" ${bld?'stroke-dasharray=".14 .1"':''}/><text x="${x.toFixed(2)}" y="${(Y+.15).toFixed(2)}" text-anchor="middle">${BCODE[p.id]}</text>`});
 (st.hexEv||[]).forEach(e=>{const[x,y]=hc(S.HEX[e.h]);ev+=`<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r=".86" fill="none" stroke="${{fire:'#ff7a1a',flood:'#4c9cf0',held:'#3fd18a'}[e.k]}" stroke-width=".12"/>`});
 $('b-hl').innerHTML=hl;$('b-pr').innerHTML=pr;$('b-ev').innerHTML=ev;boardHover()}
function boardHover(){const g=$('b-hov');if(!g)return;if(BHOV==null){g.innerHTML='';return}const[x,y]=hc(S.HEX[BHOV]);g.innerHTML=`<polygon points="${pts(x,y,.98)}" fill="none" stroke="#fff" stroke-width=".1"/>`}
function hexTip(i){const st=G.st,h=S.HEX[i],p=st.proj.find(q=>q.h===i),bits=[S.GN[h.g]];if(h.coast)bits.push('coast');if(h.river)bits.push(h.rivers.length?h.rivers.join(' and ')+' river':'river');if(h.snow)bits.push('next to ice');
 let t=`<div class="htip"><b>${h.name||S.GN[h.g]}</b> · ${h.reg?RG[h.reg].name:'no region'}<br>${bits.join(' · ')} · local warming about +${(h.k*st.T).toFixed(1)} °C`;
 if(p)t+=`<br>${PJ[p.id].name}: ${st.year<p.done?'building, ready '+p.done:'running'}`;
 (st.hexEv||[]).filter(e=>e.h===i).forEach(e=>t+=`<br><span class="${e.k==='held'?'g':'r'}">${{fire:'Burned last year',flood:'Flooded last year',held:'Sea walls held last year'}[e.k]}</span>`);
 if(BSEL){const f=S.fitOf(BSEL,i),why=S.canBuild(st,BSEL,null,i);
  if(!f[0])t+=`<br><b class="no">${PJ[BSEL].name}: no</b> · ${f[1]}`;
  else{const{cost}=S.costOf(st,PJ[BSEL],i);const mm=S.hexMult(BSEL,i);t+=`<br><b class="${why?'no':'ok'}">${PJ[BSEL].name}: ${BSEL==='protect'?`cuts about ${mm} Gt/yr here`:f[0]===2&&mm>1?'best ground, +25%':f[0]===2?'right place':'works here'}</b> · ${f[1]} · $${cost}bn`;
   S.nbMods(st,BSEL,i).forEach(m=>t+=`<br><span class="${m.bad?'r':'g'}">${m.t}</span>`);if(why)t+=`<br><span class="r">${why}</span>`;else t+='<br>Click to build here.'}}
 return t+'</div>'}
function boardClick(i,e){const st=G.st;if(!BSEL)return;const why=S.canBuild(st,BSEL,null,i);if(why){tipShow(e,`<div class="htip"><b class="no">Can't build here</b><br>${why}</div>`);return}
 const before=plan(),P=PJ[BSEL];if(S.build(st,BSEL,null,i)){GFX.sfx('build');noteChange(`Started ${P.name.toLowerCase()} in ${S.hexName(S.HEX[i])}`,before)}render();tipShow(e,hexTip(i))}
function pickPanel(){const st=G.st,P=BSEL&&PJ[BSEL];let h='';
 if(P){const{cost,build}=S.costOf(st,P);h+=`<div class="selp"><header><span>${P.sector}</span><button id="bcancel">Cancel</button></header><h3>${P.name}</h3><p class="note">$${cost}bn before neighbours · ${build} yr to build</p><div class="nums">${effectLine(P,st)}</div><p>${P.catch}</p><p class="note"><b>${BEST[P.id]}.</b> Click a lit hex to start it there; the brightest are best ground (+25%).</p></div>`}
 else h+=`<p class="note" style="margin-top:0">Pick a project, then click a lit hex. Drag to pan, scroll to zoom. Esc cancels.</p>`;
 const sec={};PROJ.forEach(p=>(sec[p.sector]=sec[p.sector]||[]).push(p));
 h+=`<div class="plist">`+Object.entries(sec).map(([s,ps])=>`<h4>${s}</h4>`+ps.map(p=>{const need=p.needs&&st.tech[p.needs[0]].stage<p.needs[1],{cost}=S.costOf(st,p);
  return`<button data-pick="${p.id}" class="${BSEL===p.id?'sel':''}" ${need?`disabled title="Needs ${TC[p.needs[0]].name.toLowerCase()} at ${STAGES[p.needs[1]].toLowerCase()}"`:''}><span>${p.name}</span><span>$${cost}bn</span></button>`}).join('')).join('')+`</div>`;
 $('pick').innerHTML=h}
"""
m = re.search(r"function projects\(\)\{const st=G\.st;\n.*?\n(?=function regions\(\)\{)", out, re.S)
if not m:
    sys.exit('projects() not found')
out = out[:m.start()] + PROJECTS_JS + out[m.end():]

sub(" if(d.build){const[p,r]=d.build.split(':');", """ if(d.pick){BSEL=BSEL===d.pick?null:d.pick;projects();return}
 if(b.id==='bcancel'){BSEL=null;projects();return}
 if(d.bv){document.querySelectorAll('[data-bv]').forEach(x=>x.className=x===b?'primary':'');viewRegion(d.bv);return}
 if(d.bz){zoomAt(BVIEW.x+BVIEW.w/2,BVIEW.y+BVIEW.h/2,d.bz==='in'?1/1.4:1.4);return}
 if(d.build){const[p,r]=d.build.split(':');""")
sub("document.addEventListener('keydown',e=>{if(e.key==='Escape')$('pop').hidden=true});",
    "document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('pop').hidden=true;if(BSEL){BSEL=null;if(G)projects()}}});")

import os
open(os.environ.get('GB_OUT', REPO + 'greybox.html'), 'w', encoding='utf8').write(out)
print('wrote greybox.html', len(out))
