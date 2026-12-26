import * as pc from "playcanvas";
import {PLAYER_ORIGIN_Y} from "../player-dimensions.js";
import {BALLOON_RIDER,balloonShape} from "./campus-balloon-shape.js";
import {addVehicleMesh} from "./vehicle-mesh.js";
export function createCampusBalloon(parent,{rider=false}={}){
 const root=new pc.Entity(rider?"Rider_CampusBalloon":"Parked_CampusBalloon");parent.addChild(root);
 root.setLocalPosition(0,rider?-PLAYER_ORIGIN_Y:0,0);root.enabled=false;
 addVehicleMesh(root,"campus_balloon",balloonShape);
 root.riderFit=BALLOON_RIDER;
 return root;
}
