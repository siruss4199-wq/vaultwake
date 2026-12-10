export const SIZE=8;
export const CELL_COUNT=64;
export const MAX_TIER=9;
export const PRODUCER_MAX_LEVEL=5;

// Stable family IDs preserve V4 inventories. Art keys are owned vector assets.
const chain=(id,name,names)=>({id,name,items:names.split('|').map((name,tier)=>({name,tier,art:`${id}-${tier}`,emoji:'',rarity:tier>=8?'heirloom':tier>=5?'rare':'common'}))});
export const CHAINS={
 leaf:chain('leaf','Metalworking','Metal blank|Gear|Gear pair|Gearbox|Drive shaft|Transmission|Differential|Drive assembly|Powertrain|Industrial drive'),
 wood:chain('wood','Fasteners','Steel pin|Bolt|Bearing|Coupling|Piston|Actuator|Hydraulic ram|Press assembly|Forging head|Heavy press'),
 water:chain('water','Fluid systems','Pipe|Elbow|Valve|Manifold|Pump|Twin pump|Compressor|Cooling module|Fluid station|Hydraulic plant'),
 crystal:chain('crystal','Electronics','Copper pad|Terminal|Circuit board|Relay|Controller|Drive controller|Power module|Control cabinet|Automation rack|Control center'),
 magic:chain('magic','Electric motors','Copper wire|Coil|Rotor|Stator|Motor|Servo motor|Motor assembly|Generator|Drive unit|Industrial engine'),
 relic:chain('relic','Machine frames','Steel plate|Bracket|Frame|Housing|Chassis|Enclosure|Machine base|Workstation|Assembly cell|Factory module')
};
export const COLLECTION_TOTAL=Object.values(CHAINS).reduce((n,c)=>n+c.items.length,0);

export const CHAIN_MARKS={leaf:'FG',wood:'WD',water:'WT',crystal:'CR',magic:'MG',relic:'RL'};

export const PRODUCERS={
 ancientTree:{
  id:'ancientTree',name:'Metal Press',emoji:'🌳',unlockAt:0,
  chains:['leaf','wood'],
  cycle:[['leaf',0],['wood',0],['leaf',0],['wood',0],['leaf',1],['wood',0],['leaf',0],['wood',1]]
 },
 moonSpring:{
  id:'moonSpring',name:'Fluid Workshop',emoji:'⛲',unlockAt:3,
  chains:['water','crystal'],
  cycle:[['water',0],['water',0],['crystal',0],['water',1],['crystal',0],['water',0],['crystal',1],['water',0]]
 },
 wispNest:{
  id:'wispNest',name:'Assembly Line',emoji:'🪺',unlockAt:8,
  chains:['magic','relic'],
  cycle:[['magic',0],['magic',0],['relic',0],['magic',1],['relic',0],['magic',0],['relic',1],['magic',0]]
 }
};

// Each workshop evolves independently with restoration, while upgrades improve yield.
export const PRODUCER_FORMS={
 ancientTree:['Bench Press','Metal Press','Precision Press'],
 moonSpring:['Pipe Bench','Fluid Workshop','Hydraulic Works'],
 wispNest:['Coil Bench','Assembly Line','Motor Works']
};
export function producerStage(s,id){
 const p=PRODUCERS[id];
 return Math.max(0,Math.min(2,Math.floor((s.milestoneIndex-p.unlockAt)/4)));
}
export function producerForm(s,id){return PRODUCER_FORMS[id][producerStage(s,id)];}
export function producerDrop(s,id,tap=s.producerTapCounts[id]??0){
 const p=PRODUCERS[id],level=s.producerLevels[id]??1,stage=producerStage(s,id);
 const specialEvery=[16,14,12][stage];
 const special=(tap+1)%specialEvery===0;
 const [chain,tier]=special?[p.chains[1],2+stage]:p.cycle[tap%p.cycle.length];
 return {chain,tier:Math.min(MAX_TIER,tier+Math.floor((level-1)/2)+(level%2===0&&tap%4===3?1:0)),special};
}

const M=(id,title,icon,coinCost,lightRequired,requirements,unlock=null)=>({id,title,icon,coinCost,lightRequired,requirements,unlock});
export const MILESTONES=[
 M('garden','Open the Loading Bay','🌱',45,2,[['leaf',2,1],['wood',1,1]]),
 M('path','Fit the Supply Rack','🪵',80,4,[['leaf',3,1],['wood',1,1]]),
 M('well','Install the Fluid Workshop','🪣',120,6,[['leaf',3,1],['wood',2,1]],'moonSpring'),
 M('bridge','Install the Conveyor','🌉',280,14,[['leaf',4,1],['wood',3,1],['water',2,1]]),
 M('lanterns','Wire the Control Panel','🏮',390,19,[['water',3,1],['crystal',2,1]]),
 M('workshop','Upgrade the Workshop','🛠️',520,25,[['wood',4,1],['crystal',3,1]]),
 M('pond','Build the Pump Station','🌙',680,32,[['water',4,1],['crystal',3,1]]),
 M('shrine','Install the Assembly Line','⛩️',650,34,[['leaf',4,1],['water',3,1],['crystal',3,1]],'wispNest'),
 M('archive','Commission the Motor Bench','📚',1100,49,[['magic',2,1],['relic',2,1],['wood',4,1]]),
 M('observatory','Build the Test Station','🔭',1380,59,[['magic',3,1],['crystal',4,1],['relic',2,1]]),
 M('cottage','Install the Drive Line','🏡',1710,70,[['leaf',5,1],['wood',5,1],['magic',3,1]]),
 M('gate','Open the Export Dock','🚪',2100,82,[['magic',4,1],['relic',3,1],['water',5,1]]),
 M('grove','Expand the Machine Hall','🌲',2550,95,[['leaf',6,1],['magic',4,1],['crystal',4,1]]),
 M('library','Fit the Control Cabinet','📖',3050,110,[['relic',4,1],['wood',5,1],['crystal',5,1]]),
 M('sanctuary','Build the Power Plant','🕯️',3650,126,[['magic',5,1],['water',5,1],['leaf',6,1]]),
 M('mivra','Install the Heavy Press','💜',4350,144,[['relic',5,1],['leaf',6,1],['wood',6,1]]),
 M('heartpath','Commission the Final Line','🛤️',5150,163,[['magic',6,1],['crystal',6,1],['water',6,1]]),
 M('heart','Open the Mega Factory','🌳',6100,184,[['leaf',9,1],['magic',8,1],['relic',8,1]])
];

export const STORAGE_UPGRADES=[6,8,10,13,16];
export function itemDef(chainId,tier){return CHAINS[chainId]?.items?.[tier]??null;}
export function producerForChain(chainId){return Object.values(PRODUCERS).find(p=>p.chains.includes(chainId))??null;}

