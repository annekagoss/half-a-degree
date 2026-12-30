"""Build prototype/greybox.html: the hex grey-box on the final game's screens (v11 layouts), in plain shapes.

1. make_greybox.py patches the M0 prototype's sim with the hex rules (written to /tmp, not the repo).
2. This takes that page's SIM and GFX scripts and the GISTEMP history, and puts them under the new
   screens: ui.html (markup), ui.css (palette and base styles) and ui.js (all screen logic).
"""
import os, re, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.join(HERE, '..', 'prototype') + os.sep
stage = '/tmp/gb_m0.html'
subprocess.run([sys.executable, os.path.join(HERE, 'make_greybox.py')], env={**os.environ, 'GB_OUT': stage}, check=True)
m0 = open(stage, encoding='utf8').read()
scripts = re.findall(r'<script>(.*?)</script>', m0, re.S)
assert len(scripts) == 3, len(scripts)
sim, gfx, ui0 = scripts
assert 'window.SIM' in sim and 'GFX' in gfx
COOP = [  # co-op patches: each is a no-op unless st.coop is set
    ("REGIONS.forEach(R=>{const s=st.reg[R.id];let g=R.g+rfx(st,'price','g',y),ei=R.ei+rfx(st,'eff','ei',y),ci=R.ci+rfx(st,'price','ci',y)-(store?0.005:0);",
     "REGIONS.forEach(R=>{const s=st.reg[R.id],mine=!st.coop||R.id===st.coop.me?1:0;let g=R.g+mine*rfx(st,'price','g',y),ei=R.ei+mine*rfx(st,'eff','ei',y),ci=R.ci+mine*rfx(st,'price','ci',y)-(store?0.005:0)-(mine?0:0.012*st.coop.reg[R.id].commit);"),
    ("  if(R.coal)ci+=rfx(st,'coal','ciCoal',y);", "  if(R.coal)ci+=mine*rfx(st,'coal','ciCoal',y);"),
    ("  if(airOn)unmask+=0.0025*R.so2;", "  if(airOn&&mine)unmask+=0.0025*R.so2;"),
    ("let methCut=rfx(st,'meth','meth',y)+rfx(st,'fert','n2o',y)", "const myK=st.coop?st.coop.reg[st.coop.me].eshare:1;let methCut=myK*(rfx(st,'meth','meth',y)+rfx(st,'fert','n2o',y))"),
    ("st.rest*=1+REST.g+0.7*rfx(st,'price','ci',y)", "st.rest*=1+REST.g+(st.coop?0:0.7)*rfx(st,'price','ci',y)"),
    ("rfx(st,'fert','np',y)", "myK*rfx(st,'fert','np',y)"),
    ("rfx(st,'chem','ne',y)", "myK*rfx(st,'chem','ne',y)"),
    ("if(b.freshRetire&&b.retire>b.clean){spikes++;", "if(b.freshRetire&&b.retire>b.clean){if(!st.coop||R.id===st.coop.me)spikes++;"),
    ("if(fresh){jobs++;", "if(fresh){if(!p.ai)jobs++;"),
    ("contrib:contrib(st.mandate,st),tax:taxRev(st),finance:st.finance,", "contrib:Math.round(contrib(st.mandate,st)*coopShare(st)),tax:taxRev(st),finance:Math.round(st.finance*coopShare(st)),"),
    ("*fossil(st)*CFG.taxShare", "*(st.coop?st.reg[st.coop.me].E:fossil(st))*CFG.taxShare"),
    ("h:i==null?null:i,m:i==null?null:hexMult(pid,i)});", "h:i==null?null:i,m:i==null?null:hexMult(pid,i),ai:!!st._ai,fin:!!(st.coop&&!st._ai&&i!=null&&HEX[i].reg!==st.coop.me)});"),
    ("const y=st.year,ev=[],prevE=st.E,HE=[];st.solarMult=1;st.solarBan=false;", "const y=st.year,ev=[],prevE=st.E,HE=[];st.solarMult=1;st.solarBan=false;if(st.coop)coopAct(st,ev);"),
    (" ev.forEach(t=>st.log.push({y,t,e:1}));", " if(st.coop)coopNext(st);\n ev.forEach(t=>st.log.push({y,t,e:1}));"),
    # climate finance: building on another region's land costs a quarter more
    ("function costOf(st,P,i){let c=P.cost,b=P.build;", "function costOf(st,P,i){let c=P.cost,b=P.build;if(st.coop&&!st._ai&&i!=null&&HEX[i].reg&&HEX[i].reg!==st.coop.me)c*=1.25;"),
    ("function step(st){", open(os.path.join(HERE, 'coop_sim.js'), encoding='utf8').read() + "function step(st){"),
    ("return{CFG,REGIONS,RG,RULES,RU,", "return{setupCoop,rollWorld,regionTraits,coopShare,aiPlan,CFG,REGIONS,RG,RULES,RU,"),
]
for a, b in COOP:
    assert sim.count(a) == 1, a
    sim = sim.replace(a, b)
# workers and support (hex rules doc, 10 Dec 2026): applied after the co-op patches
i0 = sim.index("const note=[];let dm=2;note.push('+2 recovery');")
i1 = sim.index("st.mnote=note;", i0)
sim = sim[:i0] + """const note=[];let dm=0;const parts=supportBase(st);parts.push(...workYear(st,y,ev,HE,st.proj.filter(p=>p.done===y&&!p.fires)));
 if(jobs)parts.push(['Jobs from finished projects',Math.min(4,jobs)]);
 if(burned)parts.push(['Forest fires',-5*burned]);
 if(spikes)parts.push(['Power-price spikes',-6*spikes]);
 parts.forEach(([t,v])=>{if(v){dm+=v;note.push(`${v>0?'+':'\u2212'}${Math.abs(v)} ${t.charAt(0).toLowerCase()+t.slice(1)}`)}});
 st.mandate=clamp(st.mandate+dm,-50,100);supportFloor(st,y,ev);
 """ + sim[i1:]
SUPPORT = [
    ("fx:[{},{ne:-0.03}]}];", """fx:[{},{ne:-0.03}]},
 {id:'div',name:'Carbon dividend',levels:['Off','Half back','All back'],upkeep:[0,0,0],text:'Returns carbon-tax money to households as a yearly cheque. Only works while the carbon tax is on.',aff:'Wins support every year (+1 half back, +2 all back), but the tax adds less to your budget, or nothing.',fx:[{},{},{}]},
 {id:'fund',name:'Transition fund for workers',levels:['Off','$20bn a year','$40bn a year'],upkeep:[0,0,0],text:'Retraining, pensions and new local industry for workers whose jobs end as fossil fuels decline.',aff:'Takes 0.5 or 1 million displaced workers a year back into work, and adds support while anyone is displaced. Paid from your budget every year.',fx:[{},{},{}]}];"""),
    ("Output doubles with each later tech stage.'}];", """Output doubles with each later tech stage.'},
 {id:'repair',name:'Repair storm or fire damage',sector:'Adaptation',cost:10,build:1,upfront:0,repair:1,regions:['north','petro','rising'],catch:'Clears flood or fire damage on one hex and wins back support. Cuts no emissions, and doesn\u2019t count against one project per hex.'}];"""),
    ("if(!h.reg)return[0,'Outside the three regions'];", "if(!h.reg)return[0,'Outside the three regions'];\n if(pid==='repair')return h.land||h.site==='city'?[1,'Damaged hexes']:[0,'Nothing to repair at sea'];"),
    ("if(occupied(st,i))return'Already built on';", "if(pid==='repair'){if(!(st.dmg&&st.dmg[i]))return'Nothing damaged here';if(st.coop&&HEX[i].reg!==st.coop.me)return'Only in your own region';if(st.proj.some(p=>p.h===i&&p.id==='repair'))return'Already being repaired'}else if(occupied(st,i))return'Already built on';"),
    ("function occupied(st,i){return st.proj.some(p=>p.h===i)}", "function occupied(st,i){return st.proj.some(p=>p.h===i&&p.id!=='repair')}"),
    ("function costOf(st,P,i){let c=P.cost,b=P.build;", "function costOf(st,P,i){let c=P.cost,b=P.build;if(P.id==='repair'&&i!=null&&st.dmg&&st.dmg[i])c=st.dmg[i].k==='fire'?6:10;"),
    ("*(st.coop?st.reg[st.coop.me].E:fossil(st))*CFG.taxShare", "*(st.coop?st.reg[st.coop.me].E:fossil(st))*CFG.taxShare*(1-DIV[st.rules.div?st.rules.div.lvl:0])"),
    ("function setRule(st,id,lvl){if(st.over||st.rules[id].lvl===lvl)return;", "function setRule(st,id,lvl){if(st.over||st.rules[id].lvl===lvl)return;if(lvl>0&&st.locked&&st.locked[id])return'Locked until public support is back to 20';"),
    ("pen:st.pen,carry:Math.min(CFG.bankCap,st.money)};st.money=st.inc.carry+st.inc.contrib+st.inc.tax+st.inc.finance-st.inc.pen;",
     "pen:st.pen,fund:fundCost(st),carry:Math.min(CFG.bankCap,st.money)};st.money=st.inc.carry+st.inc.contrib+st.inc.tax+st.inc.finance-st.inc.pen-st.inc.fund;"),
    ("function step(st){", open(os.path.join(HERE, 'support_sim.js'), encoding='utf8').read() + "function step(st){"),
    ("return{setupCoop,", "return{supportBase,workers,jobsPreview,initWork,fundCost,WK,setupCoop,"),
]
for a, b in SUPPORT:
    assert sim.count(a) == 1, a
    sim = sim.replace(a, b)
# local power grids and the whole world without regions (hex rules doc, "Whole world", 10 Dec 2026)
for a in ("a free grid slot in the region",):
    assert sim.count(a) >= 1, a
    sim = sim.replace(a, "a free grid slot")
WORLD = [
    ("if(!h.reg)return[0,'Outside the three regions'];", "if(!h.reg)return[0,h.g==='icesheet'?'Not on the ice sheet':h.g==='seaice'?'Not on sea ice':'Too far out at sea'];"),
    ("case'grid':return[1,'Anywhere in the region'];", "case'grid':return[1,'Anywhere on land'];"),
    ("'Only where people lack power (Rising Giant)'", "'Only where many people still lack power'"),
    ("m:i==null?null:hexMult(pid,i),ai:", "m:i==null?null:hexMult(pid,i)*powerMult(st,pid,i),g:i==null?null:gridG(st,i),ai:"),
    ("t:`Started ${P.name} in ${i==null?RG[rid].name:hexName(HEX[i])+' ('+RG[rid].name+')'}", "t:`Started ${P.name} ${i==null?'in '+RG[rid].name:'on '+hexName(HEX[i])+(st.coop?' ('+RG[rid].name+')':'')}"),
    ("function slotsFree(st,rid){", "function slotsFree(st,rid){if(!st.coop)return worldSlotsFree(st);"),
    ("if(P.slots&&y>=p.done)B[p.r].slots+=P.slots});", "if(P.slots&&y>=p.done)B[p.r].slots+=P.slots});const WG={vre:0,slots:REGIONS.reduce((s,R)=>s+B[R.id].slots,0)};"),
    ("if(P.vre){b.vre++;const eff=b.vre<=b.slots?1:0.5;if(fresh&&eff<1)ev.push(`${P.name} in ${R.name} connects",
     "if(P.vre){b.vre++;WG.vre++;const eff=(st.coop?b.vre<=b.slots:WG.vre<=WG.slots)?1:0.5;if(fresh&&eff<1)ev.push(`${P.name} ${st.coop||p.h==null?'in '+R.name:'on '+hexName(HEX[p.h])} connects"),
    ("if(b.freshRetire&&b.retire>b.clean){if(!st.coop||R.id===st.coop.me)spikes++;ev.push(`Power prices spike in ${R.name}: coal closed faster than clean power was built.`)}});",
     "if(st.coop&&b.freshRetire&&b.retire>b.clean){if(R.id===st.coop.me)spikes++;ev.push(`Power prices spike in ${R.name}: coal closed faster than clean power was built.`)}});\n if(!st.coop){const t=k=>REGIONS.reduce((s,R)=>s+B[R.id][k],0);if(t('freshRetire')&&t('retire')>t('clean')){spikes++;ev.push('Power prices spike: coal closed faster than clean power was built.')}}"),
    ("ev.push(`Hydro reservoirs fill in ${R.name}:", "ev.push(`Hydro reservoirs fill ${p.h!=null&&!st.coop?'on '+hexName(HEX[p.h]):'in '+R.name}:"),
    ("function step(st){", open(os.path.join(HERE, 'world_sim.js'), encoding='utf8').read() + "function step(st){"),
    ("return{supportBase,", "return{gridG,powerMult,GBASE,GFROM,GWORLD,worldSlotsFree,supportBase,"),
    # wording a whole-world player sees: no region names
    ("CO₂ per unit of energy falls faster in every region;", "CO₂ per unit of energy falls faster;"),
    ("Coal power in the Rich North and Rising Giant shuts down faster.", "Coal power shuts down faster."),
    ("Mature: 2 more grid slots in every region,", "Mature: more grid slots for wind and solar (6 on the world grid, 2 per region in co-op),"),
    ("ev.push(`Forever chemicals are found in drinking water across the ${R.name}.", "ev.push(`Forever chemicals are found in drinking water ${st.coop?'across the '+R.name:'around '+hexName((C=>C[st.year%C.length])(HEX.filter(h=>h.reg===R.id&&h.site==='city')))}."),
]
if os.environ.get('NOWORLD'):  # for before/after checks only: no local grids, no world pool
    WORLD = [("function step(st){", "function powerMult(){return 1}function gridG(){return null}function worldSlotsFree(st){return 99}function step(st){")]
for a, b in WORLD:
    assert sim.count(a) == 1, a
    sim = sim.replace(a, b)
# the year in review: the year's located events stay on the state (st.hexEv) so the planet can pin them
REVIEWP = [("const y=st.year,ev=[],prevE=st.E,HE=[];", "const y=st.year,ev=[],prevE=st.E,HE=[];st.hexEv=HE;")]
for a, b in REVIEWP:
    assert sim.count(a) == 1, a
    sim = sim.replace(a, b)
# the 11 Dec 2026 plan: tipping elements that tip, the research tree (labs, forks, unlocks, learning by doing, positive
# tipping points, Earth science, moonshots) and the game to 2100 with five-year turns after 2050 (greybox/plan_sim.js)
NEWTECHS = """const TECHS=[
 {id:'perov',lane:'power',name:'Perovskite solar',stage:1,minY:[0,3,3,4],note:'Early adoption: solar works on cloudier ground (tundra and mountains), so more hexes light up. Mature: solar 15% cheaper.'},
 {id:'fwind',lane:'power',name:'Floating offshore wind',stage:1,minY:[0,3,4,4],needs:['perov',2],note:'Early adoption: offshore wind on deep sea hexes, one ring further out than fixed turbines can stand.'},
 {id:'egs',lane:'power',name:'Enhanced geothermal',stage:2,minY:[0,3,3,4],needs:['fwind',2],note:'Already buildable. Mature: 30% cheaper.'},
 {id:'smr',lane:'power',name:'Small modular reactors',stage:1,minY:[0,5,5,6],needs:['egs',2],note:'Mature: nuclear builds in 5 years instead of 8, at $120bn.'},
 {id:'smart',lane:'grid',name:'Smart grids',stage:2,minY:[0,3,3,3],note:'Mature: one more grid slot per region (3 on the world grid), and grid upgrades 25% cheaper.'},
 {id:'battery',lane:'grid',fork:'storage',name:'Battery fleet',stage:2,minY:[0,2,2,2],needs:['smart',2],note:'One side of the storage fork: fast and cheap, covers hours. Mature: 2 more grid slots per region (6 on the world grid).'},
 {id:'storage',lane:'grid',fork:'storage',name:'Long-duration storage',stage:2,minY:[0,4,4,5],needs:['smart',2],note:'The other side of the storage fork: slower, covers dark, windless weeks. Mature: 2 more grid slots per region (6 on the world grid), clean power spreads faster, and grids can go nearly all clean.'},
 {id:'supergrid',lane:'grid',name:'Supergrids',stage:1,minY:[0,3,4,4],any:[['battery',3],['storage',3]],note:'Early adoption: neighbouring grids share power, so a clean grid pulls down a dirty neighbour\\u2019s g/kWh (Power lens), and one more grid slot per region.'},
 {id:'protein',lane:'food',name:'Alternative proteins',stage:2,minY:[0,3,3,5],note:'Mature: its positive tipping point. Less land and methane from farming worldwide.'},
 {id:'steel',lane:'food',name:'Hydrogen green steel',stage:1,minY:[0,4,4,6],needs:['protein',2],note:'Early adoption or later: green steel plants can be built. Mature plus a plant or two: its positive tipping point, and steel decarbonises on its own.'},
 {id:'ccsmon',lane:'removal',name:'CO\\u2082 storage monitoring',stage:1,minY:[0,2,3,3],note:'Checks what really stays underground. Twelve large stores have opened in thirty years and most fell short, though the oil and gas industry long backed capture as a fix that lets the burning go on. At that scale it cannot stand in for cutting emissions. Early adoption: weathering and biochar count in full, and both removal tracks open. Mature: finds failing wells early, so air capture plants lose only half as much of what they promised.'},
 {id:'dac',lane:'removal',fork:'removal',name:'Direct air capture',stage:1,minY:[0,4,6,8],needs:['ccsmon',2],note:'One side of the removal fork: plants work on any hex, but need a clean grid and an underground store that works. More than half fall short of their promise, and you only find out once they run. Each later stage doubles their output.'},
 {id:'weather',lane:'removal',fork:'removal',name:'Enhanced weathering and biochar',stage:1,minY:[0,2,3,4],needs:['ccsmon',2],note:'The other side of the removal fork. Early adoption: weathering-and-biochar projects on farmland, cheaper and quicker than capture plants, but they take farmland and are harder to verify.'},
 {id:'remscale',lane:'removal',name:'Removal at scale',stage:0,minY:[3,3,4,4],any:[['dac',2],['weather',2]],note:'Early adoption: every removal project takes out twice as much. Mature: removal projects 30% cheaper.'},
 {id:'monitor',lane:'earth',name:'Ocean and ice monitoring',stage:1,minY:[0,2,3,3],note:'Early adoption: the tipping ranges on the bar narrow halfway toward this world\\u2019s real thresholds. Mature: 80% of the way.'},
 {id:'warn',lane:'earth',name:'Early-warning systems',stage:0,minY:[2,2,3,3],needs:['monitor',2],note:'Early adoption: a year or two of notice before an element tips, as a decision.'},
 {id:'crops',lane:'earth',name:'Heat-tolerant crops',stage:1,minY:[0,3,3,4],needs:['warn',2],note:'Early adoption: harvests lose 40% less to warming. Mature: half as much.'},
 {id:'fusion',lane:'moon',name:'Fusion power',stage:0,minY:[6,6,6,6],speculative:true,note:'A long shot. Mature: fusion power plants can be built. Unlikely before the 2070s even with a lab on it, but it counts in the 2100 ending.'},
 {id:'sai',lane:'moon',solo:true,name:'Solar geoengineering',stage:0,minY:[3,3,3,3],note:'A moonshot with heavy downsides. Early adoption: a rule to spray reflective particles into the stratosphere. It cools within a few years but does nothing for ocean acidity, may disturb monsoons, and once started must be kept up: stopping brings the hidden warming back fast.'}];"""
import re as _re
m = _re.search(r"const TECHS=\[.*?\}\];", sim, _re.S)
assert m and 'fusion' in m.group(0)
sim = sim[:m.start()] + NEWTECHS + sim[m.end():]
PLAN = [
    ("const PJ=Object.fromEntries(PROJ.map(p=>[p.id,p]));", """PROJ.splice(PROJ.findIndex(p=>p.id==='dacp')+1,0,{id:'weathp',max:5,name:'Enhanced weathering and biochar',sector:'Removal',cost:50,build:2,upfront:0.01,remove:0.06,needs:['weather',2],regions:['rising','north','petro'],catch:'Rock dust and biochar spread on farmland lock CO\\u2082 away. Cheaper and quicker than capture plants, but it takes farmland (Food) and counts at 70% until CO\\u2082 storage monitoring is at early adoption.'});
PROJ.splice(PROJ.findIndex(p=>p.id==='nuclear')+1,0,{id:'fusionp',max:4,name:'Fusion power plant, 50 GW',sector:'Power',cost:250,build:6,upfront:0.03,cut:0.4,needs:['fusion',3],regions:['north','rising','petro'],catch:'Firm clean power from fusion, once the moonshot comes in.'});
PROJ.find(p=>p.id==='dacp').catch='Can only mop up what is left after deep cuts. It needs a lot of clean power, and the CO\\u2082 store may take in far less than promised: you find out once it runs. Output doubles with each later tech stage.';
const PJ=Object.fromEntries(PROJ.map(p=>[p.id,p]));"""),
    ("const RU=Object.fromEntries(RULES.map(r=>[r.id,r]));", """RULES.push({id:'sai',name:'Solar geoengineering',levels:['Off','On'],upkeep:[0,3],needs:['sai',2],text:'Planes spray reflective particles into the stratosphere to cool the planet. Costs $20bn a year.',aff:'Cools up to 0.5 \\u00b0C within five years, but does nothing for ocean acidity and may weaken monsoons (Food). Switched off, the hidden warming comes back fast.',fx:[{},{}]});
const RU=Object.fromEntries(RULES.map(r=>[r.id,r]));"""),
    ("const FOREST=['boreal','tropical'],CLEAN=['solar','wind','owind','nuclear','geo','hydro'],", "const FOREST=['boreal','tropical'],CLEAN=['solar','wind','owind','nuclear','geo','hydro','fusionp'],"),
    ("function fitOf(pid,i){const h=HEX[i],g=h.g,s=h.site,land=h.land&&g!=='icesheet',trop=Math.abs(h.la)<25;",
     "function fitOf(pid,i,st){const h=HEX[i],g=(st&&st.gnd&&st.gnd[i])||h.g,s=h.site,land=h.land&&g!=='icesheet',trop=Math.abs(h.la)<25;\n if(pid==='owind'&&DEEP.has(i))return st&&st.tech.fwind.stage>=2?[1,'Deep water: floating turbines']:[0,'Too deep for fixed turbines: needs floating offshore wind'];"),
    (":[0,'Not on '+GN[g].toLowerCase()];\n  case'wind'", ":st&&st.tech.perov.stage>=2&&(g==='tundra'||g==='mountain')?[1,'Perovskite: works under cloud']:[0,'Not on '+GN[g].toLowerCase()];\n  case'wind'"),
    ("  case'dacp':", "  case'weathp':return g==='farm'?[2,'Farmland: rock dust and biochar']:['prairie','savanna'].includes(g)?[1,'Grassland']:[0,'Only on farmland or grassland'];\n  case'fusionp':return g==='mountain'?[0,'Not in mountains']:h.coast||h.river?[2,'Cooling water']:[1,'Water piped in'];\n  case'dacp':"),
    ("function hexMult(pid,i){if(pid==='protect')return HEX[i].g==='tropical'?0.4:0.05;if(['retire','methcap'].includes(pid))return 1;return FITM[fitOf(pid,i)[0]]}",
     "function hexMult(pid,i,st){const g=(st&&st.gnd&&st.gnd[i])||HEX[i].g;if(pid==='protect')return g==='tropical'?0.4:0.05;if(['retire','methcap'].includes(pid))return 1;return FITM[fitOf(pid,i,st)[0]]}"),
    ("if(i!=null){const f=fitOf(pid,i);", "if(i!=null){const f=fitOf(pid,i,st);"),
    ("else if(occupied(st,i))return'Already built on';rid=HEX[i].reg}", "else if(occupied(st,i))return'Already built on';rid=regOf(i)}"),
    ("function build(st,pid,rid,i){if(canBuild(st,pid,rid,i))return false;if(i!=null)rid=HEX[i].reg;", "function build(st,pid,rid,i){if(canBuild(st,pid,rid,i))return false;if(i!=null)rid=regOf(i);"),
    ("st.money-=cost;st.proj.push({id:pid,r:rid,y:st.year,done:st.year+build,stored:0,meth:null,fires:0,h:i==null?null:i,m:i==null?null:hexMult(pid,i)*powerMult(st,pid,i),",
     "st.money-=cost;if(st.built&&pid!=='repair')st.built[pid]=(st.built[pid]||0)+1;st.proj.push({id:pid,r:rid,y:st.year,done:st.year+build,stored:0,meth:null,fires:0,h:i==null?null:i,m:i==null?null:hexMult(pid,i,st)*powerMult(st,pid,i),"),
    ("if(P.id==='geo'&&st.tech.egs.stage>=3)c*=0.7;", "if(P.id==='geo'&&st.tech.egs.stage>=3)c*=0.7;\n c*=learn(st,P.id);if(P.id==='solar'&&st.tech.perov.stage>=3)c*=0.85;if(P.id==='grid'&&st.tech.smart.stage>=3)c*=0.75;if((P.id==='dacp'||P.id==='weathp')&&st.tech.remscale.stage>=3)c*=0.7;"),
    ("function setRule(st,id,lvl){if(st.over||st.rules[id].lvl===lvl)return;", "function setRule(st,id,lvl){if(st.over||st.rules[id].lvl===lvl)return;if(lvl>0&&RU[id].needs&&st.tech[RU[id].needs[0]].stage<RU[id].needs[1])return'Needs '+TC[RU[id].needs[0]].name.toLowerCase()+' at early adoption';"),
    ("function toggleFund(st,id){const t=st.tech[id];if(st.over||t.stage>=3)return;\n if(!t.funded){",
     "function toggleFund(st,id){const t=st.tech[id];if(st.over||t.stage>=3)return;\n if(!t.funded){const T=TC[id];if(!techOk(st,T))return'Needs '+techNeedText(T)+' first';const busy=TECHS.filter(X=>st.tech[X.id].funded).length;if(busy>=(st.labs||3))return`All ${st.labs||3} labs are busy: stop a track first`;t.since=st.year;"),
    ("t.funded=true}\n else{if(!st.ghost&&t.paid){st.money+=CFG.fundCost;t.paid=false;st.inc.research=Math.max(0,(st.inc.research||0)-CFG.fundCost)}t.funded=false}",
     "t.funded=true}\n else{if(!st.ghost&&t.paid){st.money+=CFG.fundCost;t.paid=false;st.inc.research=Math.max(0,(st.inc.research||0)-CFG.fundCost)}if(t.since!==st.year)t.yrs=Math.floor(t.yrs/4);t.funded=false}"),
    ("function resolve(st,key){const p=st.pending;if(!p)return;let t='';", """function resolve(st,key){const p=st.pending;if(!p)return;let t='';
 if(key.startsWith('warn:')){const[,id,a]=key.split(':'),n=TEL[id].the;if(a==='delay'){if(st.money>=40){st.money-=40;st.tip.cool={until:st.year+5};t=`Emergency methane push to hold off ${n} ($40bn).`}else t='Could not afford the methane push.'}else if(a==='prep'){if(st.money>=30){st.money-=30;st.tip.prep=st.tip.prep||{};st.tip.prep[id]=true;t=`Prepared for ${n} to tip ($30bn).`}else t='Could not afford to prepare.'}else t=`Watching ${n}.`}
 if(key.startsWith('lic:')){const[,a,id]=key.split(':');st.tech[id].lic=a;if(a==='open'){st.tech[id].open=true;t=`Licensed ${TC[id].name.toLowerCase()} openly: it gets cheaper faster everywhere.`}else{st.money+=40;t=`Kept the ${TC[id].name.toLowerCase()} patent: $40bn in fees.`}}"""),
    ("st.E=REGIONS.reduce((s,r)=>s+r.e0,0)+st.rest+st.land;\n st.hist.push(", "st.E=REGIONS.reduce((s,r)=>s+r.e0,0)+st.rest+st.land;planInit(st,seed);\n st.hist.push("),
    # gridG: the world_sim version becomes the per-hex base; plan_sim adds supergrids on top
    ("function gridG(st,i){const b=GBASE[i];", "function gridG0(st,i){const b=GBASE[i];"),
    ("let slots=REGIONS.reduce((s,R)=>s+R.slots,0)+(st.tech.storage.stage>=3?2*REGIONS.length:0),vre=0;", "let slots=REGIONS.reduce((s,R)=>s+R.slots,0)+slotBonusR(st)*REGIONS.length,vre=0;"),
    ("let slots=RG[rid].slots+(st.tech.storage.stage>=3?2:0),vre=0;", "let slots=RG[rid].slots+slotBonusR(st),vre=0;"),
    # the year
    ("if(t.yrs>=T.minY[t.stage]){const p=T.speculative?(t.funded?0.05:0.01):(t.funded?0.35:0.12);", "if(t.yrs>=T.minY[t.stage]){const nl=t.n||1,p=T.speculative?(t.funded?1-Math.pow(0.88,nl):0.01):T.solo?(t.funded?1-Math.pow(0.65,nl):0.01):!t.funded&&!techOk(st,T)?0:(t.funded?1-Math.pow(0.65,nl):0.12);"),
    ("ci=R.ci+mine*rfx(st,'price','ci',y)-(store?0.005:0)-(mine?0:0.012*st.coop.reg[R.id].commit);", "ci=R.ci+mine*rfx(st,'price','ci',y)-(store?0.005:0)-(mine?0:0.012*st.coop.reg[R.id].commit);ei+=posFx(st,'ei');ci+=posFx(st,'ci');if(y>2050)g*=GSLOW;"),
    ("B[R.id]={cut:0,vre:0,slots:R.slots+(store?2:0),", "B[R.id]={cut:0,vre:0,slots:R.slots+slotBonusR(st),"),
    ("else if(P.cut){b.cut+=P.cut*(p.m!=null?p.m:1)*(p.h!=null&&p.id==='steelp'&&!nbClean(st,p.h,true)?0.8:1);", "else if(P.cut){b.cut+=P.cut*(p.m!=null?p.m:1)*(p.h!=null&&p.id==='steelp'&&!nbClean(st,p.h,true)?0.8:1)*(p.id==='hydro'?hydroK(st):1);"),
    ("const ch=P.fire[0]+P.fire[1]*(p.h!=null?HEX[p.h].k:1)*Math.max(0,st.T-1.5);", "const ch=(P.fire[0]+P.fire[1]*(p.h!=null?HEX[p.h].k:1)*Math.max(0,st.T-1.5))*fireK(st);"),
    ("if(P.remove)remove+=P.remove*(p.m||1)*2**Math.max(0,st.tech.dac.stage-1)*((p.h!=null&&nbClean(st,p.h,true))||st.reg[p.r].ciI<=0.7?1:0.4)});",
     "if(p.id==='dacp')dacR+=dacOut(st,p,dacShare(st,p,y,ev));else if(P.remove)remove+=P.remove*(p.m||1)*removeK(st)*(st.tech.ccsmon.stage>=2?1:0.7)});\n const cap=storeCap(y);if(dacR>cap){if(!st.capFull&&!st.ghost)ev.push(`The world’s CO₂ stores are full: capture plants could take ${dacR.toFixed(1)} Gt this year, but even with a new store opening every month there is room for only ${cap.toFixed(1)}.`);st.capFull=true;dacR=cap}else st.capFull=false;remove+=dacR;"),
    ("extra=0,sink=0,remove=0,", "extra=0,sink=0,remove=0,dacR=0,"),
    (" if(P.id==='solar'&&st.solarBan)return'Solar paused this year';", " if(pid==='dacp'){const y=st.year+costOf(st,P,i).build,cap=storeCap(y);if(dacPlanned(st)>=cap)return`CO₂ stores are full: even one new store a month makes room for only ${cap.toFixed(1)} Gt a year by ${y}`}\n if(P.id==='solar'&&st.solarBan)return'Solar paused this year';"),
    ("s.E=Math.max(s.base*0.15,s.base-b.cut);", "s.E=Math.max(s.base*(store?0.05:0.15),s.base-b.cut);"),
    ("st.rest*=1+REST.g+(st.coop?0:0.7)*rfx(st,'price','ci',y)-(store?0.005:0);", "st.rest*=(1+REST.g*(y>2050?GSLOW:1)+(st.coop?0:0.7)*rfx(st,'price','ci',y)-(store?0.005:0)+0.7*posFx(st,'ci')+0.5*posFx(st,'ei'));"),
    ("st.land=Math.max(0,REST.land-landCut-(st.tech.protein.stage>=3?0.5:0));", "st.land=Math.max(0,REST.land-landCut-(st.tech.protein.stage>=3?0.5:0));extra+=tipYear(st,y,ev,HE);"),
    ("methCut=Math.min(methCut,CFG.nonco2+0.002);", "methCut=Math.min(methCut+coolNow(st,y),nonCO2(st,y)+0.002+coolNow(st,y));"),
    ("st.E=E;st.T+=CFG.tcre*E+CFG.nonco2-methCut+unmask+albedo;", "st.E=E;st.T+=CFG.tcre*E+nonCO2(st,y)-methCut+unmask+albedo+saiYear(st,y,ev);tipCheck(st,y,ev,HE);posCheck(st,y,ev);"),
    ("so.food=clamp(so.food+0.001-0.004*d*dmg-", "so.food=clamp(so.food+0.001+tipFood(st,y)-0.0005*act('weathp')-(st.rules.sai.lvl?0.0015:0)-0.004*d*dmg*cropK(st)-"),
    ("so.health=clamp(so.health+0.0005+", "so.health=clamp(so.health+0.0005+tipHealth(st)+"),
    ("ch=0.01+0.04*Math.max(0,h.k*st.T-1.3);", "ch=0.01+0.04*Math.max(0,h.k*st.T-1.3)+floodExtra(st,i);"),
    ("const held=[i,...h.nb].some(j=>st.proj.some(p=>p.h===j&&p.id==='walls'&&y>=p.done));", "const held=[i,...h.nb].some(j=>st.proj.some(p=>p.h===j&&p.id==='walls'&&y>=p.done))&&h01((st.tb|0)^Math.imul(i+3,0x6C8E9CF5)^Math.imul(y,0x1B873593))<wallHolds(st);"),
    ("if(!held)so.income=clamp(so.income-0.001,0,1);", "if(!held)so.income=clamp(so.income-0.001*floodHit(st),0,1);"),
    ("Climate finance set at $${st.finance}bn a year.`)}", "Climate finance set at $${st.finance}bn a year.`);if(st.finance>=100&&st.labs<4){st.labs=4;ev.push('The summit funds a fourth research lab.')}}"),
    ("carry:Math.min(CFG.bankCap,st.money)};st.money=st.inc.carry+st.inc.contrib+st.inc.tax+st.inc.finance-st.inc.pen-st.inc.fund;",
     "sai:saiCost(st),carry:Math.min(CFG.bankCap*(st.turnN||1),st.money)};st.money=st.inc.carry+st.inc.contrib+st.inc.tax+st.inc.finance-st.inc.pen-st.inc.fund-st.inc.sai;"),
    ("else if(r<0.26){if(coalNow)st.pending=", "else if(r<0.26){if(coalNow&&!st._multi)st.pending="),
    ("else if(r<0.33){if(st.proj.some(p=>p.id==='solar'))st.pending=", "else if(r<0.33){if(st.proj.some(p=>p.id==='solar')&&!st._multi)st.pending="),
    ("else if(r<0.44){const c=TECHS.filter(T=>!T.speculative&&st.tech[T.id].stage<3);", "else if(r<0.44){const c=TECHS.filter(T=>!T.speculative&&!T.solo&&techOk(st,T)&&st.tech[T.id].stage<3);"),
    ("  if(rand(st)<0.03*st.ne){", "  labYear(st,y,ev);if(rand(st)<0.03*st.ne){"),
    ("function wedgeVals(st){const T=st.T;return{fw:0.35+0.25*Math.max(0,T-1.4),bio:1+0.3*Math.max(0,T-1.4)+0.5*(st.landOS-0.33),acid:(st.ppm-410)/410*3}}",
     "function wedgeVals(st){const T=st.T,tw=tipWedge(st);return{fw:0.35+0.25*Math.max(0,T-1.4)+tw.fw,bio:1+0.3*Math.max(0,T-1.4)+0.5*(st.landOS-0.33)+tw.bio,acid:(st.ppm-410)/410*3}}"),
    ("const W0=wedgeVals({T:CFG.T0,ppm:CFG.ppm0,landOS:0.33});", "const W0=wedgeVals({T:CFG.T0,ppm:CFG.ppm0,landOS:0.33,tip:{at:{coral:0},resp:{}}});"),
    ("['Ozone',-0.4]]", "['Ozone',st.sai>0?-0.25:-0.4]]"),
    ("function endYear(st){if(st.over||st.pending)return null;return step(st)}", "function endYear(st){return endTurn(st)}"),
    ("const CFG={start:2027,end:2050,", "const CFG={start:2027,end:2100,"),
    ("TECHS.forEach((T,ti)=>{const t=st.tech[T.id];if(t.stage>=3){t.funded=false;return}t.yrs++;", "TECHS.forEach((T,ti)=>{const t=st.tech[T.id];if(t.stage>=3){t.funded=false;t.n=0;return}t.yrs+=1+0.5*Math.max(0,(t.funded?t.n||1:0)-1);"),
    ("t.paid=false;if(t.stage>=3){t.funded=false;return}if(t.funded){if(st.money>=CFG.fundCost){st.money-=CFG.fundCost;t.paid=true}else{t.funded=false;cut.push(T.name)}}});", "t.paid=false;t.paidN=0;if(t.stage>=3){t.funded=false;t.n=0;return}if(t.funded){const want=t.n||1;let k=0;while(k<want&&st.money>=CFG.fundCost){st.money-=CFG.fundCost;k++}if(k<want)cut.push(T.name);t.n=k;t.paidN=k;t.paid=k>0;t.funded=k>0}});"),
    ("st.inc.research=TECHS.filter(T=>st.tech[T.id].paid).length*CFG.fundCost;", "st.inc.research=TECHS.reduce((a,T)=>a+(st.tech[T.id].paidN||0),0)*CFG.fundCost;"),
    ("function researchCost(st){return TECHS.filter(T=>st.tech[T.id].funded).length*CFG.fundCost}", "function researchCost(st){return labsUsed(st)*CFG.fundCost}"),
    # crisis levels for all four inner wedges (game): a third of people without modern energy, or 40% short of a decent
    # income. Past them: energy poverty harms health (no refrigerated medicine, smoky cooking); income crisis costs support
    ("foodCrisis:0.18,healthCrisis:0.20", "foodCrisis:0.18,healthCrisis:0.20,energyCrisis:0.3,incomeCrisis:0.4"),
    ("if(crisis>0&&!st.crisis&&!st.ghost)ev.push(", "so.health=clamp(so.health-0.1*Math.max(0,1-so.energy-CFG.energyCrisis),0,0.97);const icr=1-so.income>CFG.incomeCrisis;if(icr){st.mandate=clamp(st.mandate-1,-50,100);if(!st.icr&&!st.ghost)ev.push('Incomes have fallen past crisis level: 40% of people are short of a decent income. Public support falls every year this lasts.')}st.icr=icr;\n if(crisis>0&&!st.crisis&&!st.ghost)ev.push("),
    ("const r=HEX[p.h].reg,near=", "const r=HEX[p.h].reg||p.r,near="),
    ("function step(st){", open(os.path.join(HERE, 'plan_sim.js'), encoding='utf8').read() + "function step(st){"),
    ("return{gridG,", "return{setLabs,labsUsed,LICENSABLE,nbClean,dacShare,storeExp,storeCap,dacPlanned,removeK,floodExtra,COASTCITY,TIPEL,TEL,TIPHEX,tipRange,tipOpts,tipRespond,tipped,POSTIP,learn,LRN,STAGEF,slotBonusR,techOk,techNeedText,turnLen,regOf,DEEP,cropK,GROSS0,gridG,"),
]
for a, b in PLAN:
    assert sim.count(a) == 1, (sim.count(a), a[:120])
    sim = sim.replace(a, b)
# the forecast: runs to the horizon (2050 while the game is before it, then 2100), or to 2100 for trajectories, and
# re-draws the hidden tipping thresholds for each run so a projection never knows this world's real ones
m = _re.search(r"function forecast\(st,mutate,n,traj\)\{.*?return r\}", sim, _re.S)
assert m
sim = sim[:m.start()] + r"""function forecast(st,mutate,n,traj,hz){n=n||8;hz=hz||(st.year>2050?CFG.end:2050);const U=traj?CFG.end:hz,BK=[CFG.cb0,CFG.cb17,CFG.cb20],ycs=BK.map(()=>[]);const r={T:0,E35:0,E50:0,health:0,y15:0,hz,tips:{},D:{outer:Array(9).fill(0),inner:Array(4).fill(0)}};let yc=0;const TT={},EE={},CC={},FF={};
 for(let i=0;i<n;i++){const c=JSON.parse(JSON.stringify(Object.assign({},st,{log:[],hist:st.hist.slice(-1)})));c.ghost=true;c.pending=null;c.over=false;c.rs=(st.rs+Math.imul(i+1,0x9E3779B1))|0;c.tb=c.rs;if(c.tip){c.tip.ask=[];tipDraw(c,c.rs,c.T)}if(mutate)mutate(c);
  let y15=c.cum>=CFG.cb0?c.year:null,snap=null;const yb=BK.map(B=>c.cum>=B?c.year:null),take=()=>{snap={T:c.T,E:c.E,health:c.soc.health,D:doughnut(c)}};if(c.year>hz)take();
  while(!c.over&&c.year<=U){step(c);BK.forEach((B,k)=>{if(yb[k]==null&&c.cum>=B)yb[k]=c.year-1});if(traj){TT[c.year]=(TT[c.year]||0)+c.T;EE[c.year]=(EE[c.year]||0)+c.E;CC[c.year]=(CC[c.year]||0)+c.cum;FF[c.year]=(FF[c.year]||0)+fossilE(c)}if(c.year===2036)r.E35+=c.E;if(y15==null&&c.cum>=CFG.cb0)y15=c.year-1;if(c.year===hz+1)take()}
  if(!snap)take();if(c.tip)TIPEL.forEach(e=>{const y=c.tip.at[e.id];if(y!=null&&!(st.tip&&st.tip.at[e.id]!=null)){const q=r.tips[e.id]=r.tips[e.id]||{p:0,ys:[]};q.p+=1/n;q.ys.push(y)}});
  r.T+=snap.T;r.E50+=snap.E;r.health+=snap.health;if(y15!=null){r.y15+=y15;yc++}
  yb.forEach((v,k)=>{if(v!=null)ycs[k].push(v)});
  snap.D.outer.forEach(([,v],k)=>r.D.outer[k]+=v/n);snap.D.inner.forEach(([,v],k)=>r.D.inner[k]+=v/n)}
 r.T/=n;r.E35/=n;r.E50/=n;r.health/=n;r.y15=yc>n/2?Math.round(r.y15/yc):null;r.yb=ycs.map(a=>a.length>n/2?Math.round(a.reduce((x,y)=>x+y,0)/a.length):null);if(st.year>2035)r.E35=null;
 Object.values(r.tips).forEach(q=>{q.ys.sort((a,b)=>a-b);q.y=q.ys[Math.floor(q.ys.length/2)]});if(traj)r.traj=Object.keys(TT).map(y=>({year:+y,T:TT[y]/n,E:EE[y]/n,cum:CC[y]/n,F:FF[y]/n}));return r}""" + sim[m.end():]
i = sim.index("function toggleFund(st,id){"); j = sim.index("TC[id].name}.`})}", i) + len("TC[id].name}.`})}")
sim = sim[:i] + "function toggleFund(st,id){const t=st.tech[id];return setLabs(st,id,t.funded?0:1)}" + sim[j:]
# workers: a deep-sea project has no region of its own
# 11 Dec 2026, second brainstorm: momentum (greybox/momentum_sim.js): support from success, milestones and decade
# chapters with rewards, summit and positive-tipping moments, windows of opportunity, standing orders, peak warming
MOMENT = [
    ("function step(st){", open(os.path.join(HERE, 'momentum_sim.js'), encoding='utf8').read() + "function step(st){"),
    ("if(spikes)parts.push(['Power-price spikes',-6*spikes]);", "if(spikes)parts.push(['Power-price spikes',-6*spikes]);parts.push(...momSupport(st,y,HE,prevE));"),
    ("RULES.forEach(R=>{const u=R.upkeep[st.rules[R.id].lvl];if(u)parts.push([R.name,-u])});", "RULES.forEach(R=>{const u=winFree(st,R)?0:R.upkeep[st.rules[R.id].lvl];if(u)parts.push([R.name,-u])});"),
    ("st.finance=Math.round(clamp(30+fell*30,0,150));", "const fin0=st.finance,lab0=st.labs;st.finance=Math.round(clamp(30+fell*30,0,150));st._fell=fell;st._sum={y:y+1,fell,fin0,lab0,E,T:st.T};"),
    ("if(r<0.14){if(st.T>1.45){st.mandate+=5;", "if(r<0.14){if(st.T>1.45){st.mandate+=5;st._heat=y;"),
    ("st.hexEv=HE;st.year++;st.hist.push(", "momAfter(st,y,ev,HE,prevE);st.hexEv=HE;st.year++;st.hist.push("),
    ("if(st.coop)coopNext(st);", "if(st.coop)coopNext(st);runOrders(st,ev);"),
    ("+(st.T>1.6?0.03:0))*100)/100,-0.6,0.6)", "+(st.T>1.6?0.03:0)+(st._fell>0?0.03:st._fell<0?-0.01:0))*100)/100,-0.6,0.6)"),
    ("return{setLabs,", "return{CHAPTERS,chapterOf,MILES,winFree,setOrder,fossilE,FOSSIL_DEATHS,CLEANPOWER,coalGone,setLabs,"),
]
for a, b in MOMENT:
    assert sim.count(a) == 1, (sim.count(a), a[:120])
    sim = sim.replace(a, b)
obs = '\n'.join(re.search(r'^\s*const %s\b.*$' % k, ui0, re.M).group(0).strip() for k in ('obsT0', 'obsE'))
rd = lambda f: open(os.path.join(HERE, f), encoding='utf8').read()
ui = rd('ui.js')
assert ui.count('__OBST__') == 1
assert ui.count('__BOARDGEO__') == 1
ui = ui.replace('__BOARDGEO__', open(os.path.join(HERE, 'board_geo.json')).read())
ui = ui.replace('__OBST__', obs)
for bad in ('</script', '<!--'):
    assert bad not in sim + gfx + ui, bad
out = f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Half a Degree grey-box</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700&family=Lora:wght@500;600&display=swap" rel="stylesheet">
<style>
{rd('ui.css')}
</style>
</head>
<body>
{rd('ui.html')}
<script>{sim}</script>
<script>{gfx}</script>
<script>{ui}</script>
</body>
</html>
'''
open(REPO + 'greybox.html', 'w', encoding='utf8').write(out)
print('wrote', REPO + 'greybox.html', len(out) // 1024, 'KB')
