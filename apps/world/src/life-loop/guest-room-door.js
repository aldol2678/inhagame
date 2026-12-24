// A guest has no room of their own on the server, so the lobby door only asks them to sign in. For the trial
// it opens the same room without an account: nothing is created, joined or saved there.
import { DORM_1_LOBBY_MY_ROOM, DORM_1_LOBBY_MY_ROOM_RETURN } from "../rooms/dorm1-lobby-layout.js";

export const GUEST_DOOR_ACTION_ID = "life-guest-room-door";
const PRIORITY = 155; // just before the door's own action, which would ask for a sign-in

export function guestRoomDoor({ rooms, hasAccount, position, blocked }) {
  if (hasAccount || blocked || rooms.currentSpace !== "ROOM_DORM1_LOBBY") return null;
  const { x, z } = DORM_1_LOBBY_MY_ROOM.position, distance = Math.hypot(position.x - x, position.z - z);
  if (distance > DORM_1_LOBBY_MY_ROOM.radius) return null;
  return { id: GUEST_DOOR_ACTION_ID, icon: "🚪", label: "내 방 들어가기 (시험)", compactLabel: "내 방 (시험)", shortcut: "F", priority: PRIORITY, distance, pressed: false,
    trigger: () => rooms.enterNested("ROOM_PERSONAL_BASIC", { fromRoomId: "ROOM_DORM1_LOBBY", returnPosition: DORM_1_LOBBY_MY_ROOM_RETURN.position, returnYaw: DORM_1_LOBBY_MY_ROOM_RETURN.yaw }) };
}
