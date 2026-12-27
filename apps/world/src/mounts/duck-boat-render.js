import * as pc from "playcanvas";
import {box,surface} from "../campus-render-kit.js";
import {PLAYER_ORIGIN_Y} from "../player-dimensions.js";
import {INKYUNG_DOCK} from "./duck-boat-motion.js";
import {BOAT_CRANK,BOAT_RIDER,boatPedalShape,duckBoatShape} from "./duck-boat-shape.js";
import {addVehicleMesh} from "./vehicle-mesh.js";
export function createDuckBoat(parent,{rider=false}={}) {
 const root=new pc.Entity(rider?"Rider_DuckBoat":"Parked_DuckBoat");parent.addChild(root);
 root.setLocalPosition(0,rider?-PLAYER_ORIGIN_Y:0,0);root.enabled=false;
 addVehicleMesh(root,"duck_boat",duckBoatShape);
 const pedals=addVehicleMesh(root,"duck_boat_pedals",boatPedalShape);
 pedals.setLocalPosition(0,BOAT_CRANK.y,BOAT_CRANK.z);
 root.riderFit={...BOAT_RIDER,pedal:turn=>pedals.setLocalEulerAngles(turn,0,0)};
 return root;
}
export function createInkyungDockMarker(parent) {
 const root=new pc.Entity("INKYUNG_DOCK");parent.addChild(root);
 root.setLocalPosition(INKYUNG_DOCK.shore.x,.04,INKYUNG_DOCK.shore.z);
 box(root,"dock-marker",[0,0,0],[1.5,.06,1.2],surface("#9c7549"));
 return root;
}
