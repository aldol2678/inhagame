import { EVERY_PART } from './campus-parts.js';
import { fillCampusRoadBatch } from './campus-road-geometry.js';
import { fillHawaiiJunction } from './hawaii-park-geometry.js';

import { buildNorthWalkwayRoads } from './north-walkway-renderer.js';
import { fillBackGatePaving, fillBackGateStructure } from './back-gate-geometry.js';
import { fillBackStreetBase, fillBackStreetPaving, fillBackStreetSignals, fillBackStreetNear, fillBackStreetDetail } from './back-street-geometry.js';
import { fillBackApproaches, fillIIACWayfinding, iiacWayfindingRecords } from './back-approach-geometry.js';
import { fillBackAlleyBase, fillBackAlleyNear, fillBackAlleyDetail } from './back-alley-geometry.js';
import { fillBackWestBase, fillBackWestNear, fillBackWestDetail } from './back-west-geometry.js';
import { fillNorthSideGate } from './north-side-gate-geometry.js';
import { fillBackFurnitureBase, fillBackFurnitureDetail } from './back-furniture-geometry.js';
import { fillBackRoadside } from './back-roadside-geometry.js';
import { fillCulturePaving, fillCultureBase, fillCultureNear, fillCultureDetail } from './culture-street-geometry.js';
import { buildCultureSigns } from './culture-street-signs.js';
import { fillMarketBase, fillMarketNear, fillMarketDetail } from './back-market-geometry.js';
import { MARKET_SIGNS } from './back-market-layout.js';
import { fillInteriorBase, fillInteriorNear, fillInteriorDetail } from './market-interior-geometry.js';
import { buildStreetSigns } from './street-sign-renderer.js';
import { fillMainGateRoads } from './main-gate-road-geometry.js';
import { fillBackgateTransit, backgateTransitSignRecords } from './transit/backgate-transit-geometry.js';

export function buildCampusRoads(root,parts=EVERY_PART) {
  const add=(name,fill,options)=>parts.add(root,name,fill,options);
  add('main_gate_dorm1_roads',fillMainGateRoads,{castShadows:false});
  add('campus_roads',fillCampusRoadBatch,{castShadows:false});
  add('hawaii_junction',fillHawaiiJunction,{castShadows:false});
  if(parts.has('north_campus_roads'))buildNorthWalkwayRoads(root);
  add('back_gate_roads',fillBackGatePaving,{castShadows:false});
  add('back_gate_structure',fillBackGateStructure);
  add('back_street_paving',fillBackStreetPaving,{castShadows:false});
  add('back_street_base',fillBackStreetBase);
  add('back_street_signals',fillBackStreetSignals);
  add('back_street_approaches',fillBackApproaches,{castShadows:false});
  add('iiac_park_wayfinding',fillIIACWayfinding);
  if(parts.has('iiac_park_wayfinding_text'))buildStreetSigns(root,iiacWayfindingRecords(),'iiac_park_wayfinding_text');
  add('culture_street_paving',fillCulturePaving,{castShadows:false});
  add('culture_street_base',fillCultureBase);
  if(parts.has('culture_street_lettering'))buildCultureSigns(root,[],{canopy:true});
  add('back_market_base',fillMarketBase);
  add('market_interior_base',fillInteriorBase);
  add('back_alley_base',fillBackAlleyBase);
  add('back_west_base',fillBackWestBase);
  add('north_side_gate',fillNorthSideGate);
  add('back_furniture',fillBackFurnitureBase);
  add('back_roadside',fillBackRoadside);
  add('backgate_transit_anchor',fillBackgateTransit);
  if(parts.has('backgate_transit_signs'))buildStreetSigns(root,backgateTransitSignRecords(),'backgate_transit_signs');
}

export function buildBackStreetDetails(root,ids=[],tier,parts=EVERY_PART){
  if(!ids.length)return;
  const near=tier==='NEAR',add=(name,fill)=>parts.add(root,`${name}_${tier.toLowerCase()}`,batch=>fill(batch,ids));
  add('market_interior',near?fillInteriorNear:fillInteriorDetail);
  add('back_market',near?fillMarketNear:fillMarketDetail);
  if(near&&parts.has('back_market_signs'))buildStreetSigns(root,MARKET_SIGNS.filter(q=>ids.includes(q.id)),'back_market_signs');
  add('culture_street',near?fillCultureNear:fillCultureDetail);
  if(near&&parts.has('culture_shop_signs'))buildCultureSigns(root,ids);
  add('back_street',near?fillBackStreetNear:fillBackStreetDetail);
  add('back_alley',near?fillBackAlleyNear:fillBackAlleyDetail);
  add('back_west',near?fillBackWestNear:fillBackWestDetail);
  if(!near)add('back_furniture',fillBackFurnitureDetail);
}

