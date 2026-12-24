import test from "node:test";
import assert from "node:assert/strict";
import { createWorldSocialPanelBindings, lobbyMenuTargets, lobbyPlayerSummaryTargets, lobbyPresenceSummaryTargets } from "../src/social/world-social-panels.js";

test("world social surfaces resolve late peers and hand off ownership in the original order", async () => {
  const events = [];
  const elements = new Map();
  const document = { body: { dataset: {} }, getElementById(id) {
    if (!elements.has(id)) elements.set(id, { id, click: () => events.push(["click", id]) });
    return elements.get(id);
  } };
  const focus = name => ({ acquire: () => events.push([name, "acquire"]), release: () => events.push([name, "release"]) });
  let online = null, rooms = null;
  let card, guestbook;
  const d = {
    document, playerCardInput: focus("card"), nearbyPanelInput: focus("nearby"),
    friendPanelInput: focus("friend"), guestbookInput: focus("guestbook"),
    online: () => online, rooms: () => rooms,
    player: { getLocalPosition: () => ({ x: 1, z: 2 }) },
    social: { isBlocked: id => id === "blocked", relationshipOf: id => id },
    playerCard: () => card, guestbookPanel: () => guestbook,
    chatPanel: () => ({ setOpen: (...args) => events.push(["chat", ...args]) }),
    emoteMenu: () => ({ setOpen: (...args) => events.push(["emote", ...args]) }),
    requestEmote: (...args) => events.push(["requestEmote", ...args])
  };
  const ui = createWorldSocialPanelBindings(d);
  const player = ui.playerCard(), nearby = ui.nearby(), friends = ui.friend(),
    book = ui.guestbook(), accompany = ui.accompany();
  assert.deepEqual([player.getRemote("s"), player.getPlaceZoneId(), player.getSelfUserId(), nearby.getRemotes(), nearby.getAvailability(), accompany.getSelfUserId()], [null,null,null,[],"guest",null]);
  online = { userId: "a", remotePlayer: sessionId => ({sessionId}), status: () => ({placeZone: "p"}), nearbyRemotes: () => [{sessionId:"s"}], network: {placeZoneId: "z"} };
  assert.equal(nearby.getAvailability(), "connecting");
  online.network.state = "OFFLINE";
  assert.equal(nearby.getAvailability(), "offline");
  online.network.zoneSynced = true;
  assert.equal(nearby.getAvailability(), "online");
  rooms = { insideRoom: true };
  assert.equal(nearby.getAvailability(), "indoor");
  assert.deepEqual([player.getRemote("s"), player.getPlaceZoneId(), player.getSelfUserId(), nearby.getRemotes(), nearby.getZoneId(), accompany.getSelfUserId(), nearby.getPosition(), nearby.isBlocked("blocked"), nearby.relationshipOf("a")], [{sessionId:"s"},"p","a",[{sessionId:"s"}],"z","a",{x:1,z:2},true,"a"]);
  assert.equal(friends.fallbackFocus().id, "open-friends");
  document.body.dataset.lobbyShell = "true";
  assert.equal(friends.fallbackFocus().id, "lobby-friends-summary");
  card = { close: () => events.push(["cardClose"]), open: id => events.push(["inspect",id]), openUser: (id,name) => {events.push(["openUser",id,name]); return Promise.resolve("result");} };
  guestbook = { setOpen: async open => {events.push(["bookOpen",open]);} };
  for (const panel of [player, nearby, friends, book]) {panel.onOpenChange(true); panel.onOpenChange(false);}
  nearby.onOpen(); nearby.onInspect("s"); nearby.onWave();
  assert.equal(await book.onOpenProfile({mine:false,userId:"a",nickname:"AA"}), "result");
  assert.equal(await book.onOpenProfile({mine:true,userId:"a",nickname:"AA"}), true);
  assert.deepEqual(events, [
    ["card","acquire"],["card","release"],["nearby","acquire"],["nearby","release"],["friend","acquire"],["friend","release"],["guestbook","acquire"],["guestbook","release"],
    ["cardClose"],["chat",false,{focus:false}],["emote",false],["inspect","s"],["requestEmote","wave"],
    ["openUser","a","AA"],["bookOpen",false],["click","open-profile"],["bookOpen",false]
  ]);
});

test("lobby target bindings preserve DOM lookup order and absent elements", () => {
  const calls = [];
  const doc = { getElementById: id => {calls.push(id); return id === "open-settings" ? null : {id};} };
  assert.equal(lobbyMenuTargets(doc).existingSettingsButton, null);
  assert.equal(lobbyPlayerSummaryTargets(doc).walletElement.id, "lobby-player-wallet");
  assert.equal(lobbyPresenceSummaryTargets(doc).friendsButton.id, "lobby-friends-summary");
  assert.deepEqual(calls, ["lobby-menu-toggle","lobby-menu","lobby-open-profile","lobby-open-settings","open-profile","open-settings","lobby-player-name","lobby-player-look","lobby-player-progression","lobby-player-wallet","lobby-player-account","lobby-zone-presence","lobby-friends-summary"]);
});
