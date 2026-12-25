// World scene composition. Keep the existing synchronous registration order and
// leave the shared clock creation/await and player/region authority in main.
type UpdateEventSource = { on(event: "update", listener: (dt: number) => void): unknown };
type EntityComponentConfig<C> =
  | { type: "directional"; color: C; intensity: number; castShadows: boolean; shadowIntensity: number; shadowBias: number; normalOffsetBias: number; shadowResolution: number; shadowDistance: number }
  | { clearColor: C; nearClip: number; farClip: number; fov: number };
type SceneEntity<C, Tone> = {
  addComponent(name: "light" | "camera", config: EntityComponentConfig<C>): unknown;
  setEulerAngles(x: number, y: number, z: number): unknown;
  light: unknown;
  camera: { toneMapping: Tone };
};
type SceneApp<E, S> = UpdateEventSource & { root: { addChild(entity: E): unknown }; scene: S; on(event: "destroy", listener: () => void): unknown };
type Viewport = { width: number; height: number; dpr: number; mobile: boolean; maxTextureSize: number };
type Graphics = { readonly tier: string; destroy(): unknown };
type PageTarget = Pick<Window, "innerWidth" | "innerHeight" | "devicePixelRatio"> & {
  addEventListener(type: "pagehide", fn: (event: { persisted: boolean }) => void): unknown;
};
export function createWorldEnvironmentScene<C, Tone, E extends SceneEntity<C, Tone>, S, A extends SceneApp<E, S>, D extends {maxTextureSize?: number}, G extends Graphics, Env, Time, Weather>(d: {
  pc: { Entity: new(name: string) => E; Color: new(r: number, g: number, b: number) => C; TONEMAP_NEUTRAL: Tone };
  app: A; device: D; target: PageTarget; matchMedia(query: "(pointer: coarse)"): { matches: boolean };
  createGraphicsPresetController(opts: { app: A; device: D; light: E["light"]; viewport: Viewport }): G;
  createEnvironmentDirector(opts: { scene: S; lightEntity: E; camera: E; initialTime: Time; initialWeather: Weather }): Env;
  resolveEnvironmentRuntimeTime(params: URLSearchParams, opts: { previewHost: boolean }): Time;
  resolveEnvironmentRuntimeWeather(params: URLSearchParams, opts: { previewHost: boolean }): Weather;
  startupParams: URLSearchParams; previewHost: boolean;
}) {
  const light = new d.pc.Entity("Sun");
  light.addComponent("light", {
    type: "directional",
    color: new d.pc.Color(1, 0.94, 0.81),
    intensity: 1.15,
    castShadows: true,
    shadowIntensity: 0.48,
    shadowBias: 0.3,
    normalOffsetBias: 0.2,
    shadowResolution: 1024,
    shadowDistance: 75
  });
  light.setEulerAngles(55, 30, 0);
  d.app.root.addChild(light);
  const graphics = d.createGraphicsPresetController({
    app: d.app, device: d.device, light: light.light,
    viewport: {
      width: d.target.innerWidth, height: d.target.innerHeight,
      dpr: d.target.devicePixelRatio || 1,
      mobile: d.matchMedia("(pointer: coarse)").matches,
      maxTextureSize: d.device.maxTextureSize || 0
    }
  });
  d.target.addEventListener('pagehide', event => {
    if (!event.persisted) graphics.destroy();
  });
  d.app.on('destroy', () => graphics.destroy());

  const camera = new d.pc.Entity("Camera");
  camera.addComponent("camera", {
    clearColor: new d.pc.Color(0.52, 0.71, 0.84),
    // Preserve depth precision across the expanded campus, including thin roof caps.
    nearClip: 0.3,
    farClip: 700,
    fov: 62
  });
  camera.camera.toneMapping = d.pc.TONEMAP_NEUTRAL;
  d.app.root.addChild(camera);
  const environment = d.createEnvironmentDirector({
    scene: d.app.scene,
    lightEntity: light,
    camera,
    initialTime: d.resolveEnvironmentRuntimeTime(d.startupParams, { previewHost: d.previewHost }),
    initialWeather: d.resolveEnvironmentRuntimeWeather(d.startupParams, { previewHost: d.previewHost })
  });
  return { light, graphics, camera, environment };
}

type FrameEffect<S=unknown> = { update(dt: number): unknown; status(): S };
type PassiveEffect<S=unknown> = { update(): unknown; status(): S };
type EnvironmentPresentation<Out, S> = FrameEffect<S> & {
  copySkyVisualState(out: Out): unknown;
  setTimeOfDay(value: unknown, options?: { immediate?: boolean; worldDriven?: boolean }): unknown;
  setWeather(value: unknown, options?: { immediate?: boolean }): unknown;
};
type DebugTarget = Record<string, unknown>;
export function bindWorldEnvironmentPresentation<A extends UpdateEventSource, E, Out, S, W, H extends FrameEffect, Env extends EnvironmentPresentation<Out,S>>(d: {
  app: A; camera: E; light: E; graphics: Pick<Graphics,"tier">;
  worldTimeEl: HTMLElement | null; environmentWorldTime: PassiveEffect<W>; environment: Env;
  target: DebugTarget; previewHost: boolean;
  createWorldTimeHud(opts: {element: HTMLElement | null; getStatus: () => W}): H;
  createSkyVisuals(opts: {app:A; camera:E; lightEntity:E; copyEnvironmentSkyState(out:Out):unknown; getGraphicsTier():string}): FrameEffect;
}) {
  const { app, camera, light, graphics, worldTimeEl, environmentWorldTime, environment, target, previewHost } = d;
  const worldTimeHud = d.createWorldTimeHud({
    element: worldTimeEl,
    getStatus: () => environmentWorldTime.status()
  });
  app.on("update", dt => {
    environmentWorldTime.update();
    environment.update(dt);
    worldTimeHud.update(dt);
  });
  target.__INHAGAME_WORLD_TIME__ = Object.freeze({
    status: () => environmentWorldTime.status()
  });
  target.__INHAGAME_WORLD_TIME_HUD__ = Object.freeze({
    status: () => worldTimeHud.status()
  });
  target.__INHAGAME_ENVIRONMENT__ = Object.freeze({
    status: () => environment.status(),
    ...(previewHost ? {
      setTimeOfDay: (value: unknown, options?: { immediate?: boolean; worldDriven?: boolean }) => environment.setTimeOfDay(value, options),
      setWeather: (value: unknown, options?: { immediate?: boolean }) => environment.setWeather(value, options)
    } : {})
  });

  const skyVisuals = d.createSkyVisuals({
    app,
    camera,
    lightEntity: light,
    copyEnvironmentSkyState: out => environment.copySkyVisualState(out),
    getGraphicsTier: () => graphics.tier
  });
  app.on("update", dt => skyVisuals.update(dt));
  target.__INHAGAME_SKY__ = Object.freeze({
    status: () => skyVisuals.status()
  });
  return { worldTimeHud };
}
type CampusBase<A,R> = {root:R; app:A; getGraphicsTier():string};
type PlayerPosition<P> = {getPlayerPosition():P};
type ArtificialLight = {getArtificialLightFactor():number};
type RainState = {getRainIntensity():number; getWetnessFactor():number};
type SnowAccumulation = {getSnowAccumulation():number};
type SnowThaw = SnowAccumulation & {getSnowIntensity():number; getWetnessFactor():number};
type SnowEffect<S> = FrameEffect<S> & {getAccumulation():number};
export function bindWorldCampusWeather<A extends UpdateEventSource, R, P, SnowStatus, ObjectsStatus, DepthStatus, ThawStatus, MeltwaterStatus>(d: {
  app:A; campusRoot:R; player:{getLocalPosition():P}; target:DebugTarget; graphics:Pick<Graphics,"tier">;
  environment:{artificialLightFactor():number; rainIntensity():number; wetnessFactor():number; snowIntensity():number};
  // These read live main references, including their existing initialization guards.
  getController():{mounted:boolean}; getRooms():{insideRoom:boolean}|null|undefined; getBiryongRealm():{inBiryong?:boolean}|null|undefined;
  createNightStreetLights(opts:CampusBase<A,R> & PlayerPosition<P> & ArtificialLight):FrameEffect;
  createTrafficSignals(opts:{root:R}):FrameEffect;
  createNightBuildingWindows(opts:CampusBase<A,R> & ArtificialLight):PassiveEffect;
  createRainWeatherEffects(opts:CampusBase<A,R> & PlayerPosition<P> & RainState):FrameEffect;
  createSnowWeatherEffects(opts:CampusBase<A,R> & PlayerPosition<P> & {getSnowIntensity():number; getFootprintsEnabled():boolean}):SnowEffect<SnowStatus>;
  createSnowObjectEffects(opts:CampusBase<A,R> & SnowAccumulation):PassiveEffect<ObjectsStatus>;
  createSnowDepthEffects(opts:CampusBase<A,R> & SnowAccumulation):PassiveEffect<DepthStatus>;
  createSnowThawEffects(opts:CampusBase<A,R> & SnowThaw):PassiveEffect<ThawStatus>;
  createMeltwaterEffects(opts:CampusBase<A,R> & SnowThaw):FrameEffect<MeltwaterStatus>;
  winterPerformanceSnapshot(opts:{tier:string;snow:SnowStatus;objects:ObjectsStatus;depth:DepthStatus;thaw:ThawStatus;meltwater:MeltwaterStatus}):unknown;
}) {
  const { app, campusRoot, player, target, graphics, environment } = d;
  const nightStreetLights = d.createNightStreetLights({
    root: campusRoot,
    app,
    getPlayerPosition: () => player.getLocalPosition(),
    getArtificialLightFactor: () => environment.artificialLightFactor(),
    getGraphicsTier: () => graphics.tier
  });
  app.on("update", dt => nightStreetLights.update(dt));
  target.__INHAGAME_NIGHT_LIGHTS__ = Object.freeze({
    status: () => nightStreetLights.status()
  });

  // Main Gate / Dormitory 1 junction: one shared deterministic controller drives every signal head.
  const trafficSignals = d.createTrafficSignals({ root: campusRoot });
  app.on("update", dt => trafficSignals.update(dt));
  target.__INHAGAME_TRAFFIC_SIGNALS__ = Object.freeze({
    status: () => trafficSignals.status()
  });

  const nightBuildingWindows = d.createNightBuildingWindows({
    root: campusRoot,
    app,
    getArtificialLightFactor: () => environment.artificialLightFactor(),
    getGraphicsTier: () => graphics.tier
  });
  app.on("update", () => nightBuildingWindows.update());
  target.__INHAGAME_NIGHT_WINDOWS__ = Object.freeze({
    status: () => nightBuildingWindows.status()
  });

  const rainWeatherEffects = d.createRainWeatherEffects({
    root: campusRoot,
    app,
    getPlayerPosition: () => player.getLocalPosition(),
    getRainIntensity: () => environment.rainIntensity(),
    getWetnessFactor: () => environment.wetnessFactor(),
    getGraphicsTier: () => graphics.tier
  });
  app.on("update", dt => rainWeatherEffects.update(dt));
  target.__INHAGAME_RAIN__ = Object.freeze({
    status: () => rainWeatherEffects.status()
  });

  const snowWeatherEffects = d.createSnowWeatherEffects({
    root: campusRoot,
    app,
    getPlayerPosition: () => player.getLocalPosition(),
    getSnowIntensity: () => environment.snowIntensity(),
    getGraphicsTier: () => graphics.tier,
    getFootprintsEnabled: () =>
      !d.getController().mounted && !d.getRooms()?.insideRoom && !d.getBiryongRealm()?.inBiryong
  });
  app.on("update", dt => snowWeatherEffects.update(dt));
  target.__INHAGAME_SNOW__ = Object.freeze({
    status: () => snowWeatherEffects.status()
  });

  const snowObjectEffects = d.createSnowObjectEffects({
    root: campusRoot,
    app,
    getSnowAccumulation: () => snowWeatherEffects.getAccumulation(),
    getGraphicsTier: () => graphics.tier
  });
  app.on("update", () => snowObjectEffects.update());
  target.__INHAGAME_SNOW_OBJECTS__ = Object.freeze({
    status: () => snowObjectEffects.status()
  });

  const snowDepthEffects = d.createSnowDepthEffects({
    root: campusRoot,
    app,
    getSnowAccumulation: () => snowWeatherEffects.getAccumulation(),
    getGraphicsTier: () => graphics.tier
  });
  app.on("update", () => snowDepthEffects.update());
  target.__INHAGAME_SNOW_DEPTH__ = Object.freeze({
    status: () => snowDepthEffects.status()
  });

  const snowThawEffects = d.createSnowThawEffects({
    root: campusRoot,
    app,
    getSnowAccumulation: () => snowWeatherEffects.getAccumulation(),
    getSnowIntensity: () => environment.snowIntensity(),
    getWetnessFactor: () => environment.wetnessFactor(),
    getGraphicsTier: () => graphics.tier
  });
  app.on("update", () => snowThawEffects.update());
  target.__INHAGAME_SNOW_THAW__ = Object.freeze({
    status: () => snowThawEffects.status()
  });

  const meltwaterEffects = d.createMeltwaterEffects({
    root: campusRoot,
    app,
    getSnowAccumulation: () => snowWeatherEffects.getAccumulation(),
    getSnowIntensity: () => environment.snowIntensity(),
    getWetnessFactor: () => environment.wetnessFactor(),
    getGraphicsTier: () => graphics.tier
  });
  app.on("update", dt => meltwaterEffects.update(dt));
  target.__INHAGAME_MELTWATER__ = Object.freeze({
    status: () => meltwaterEffects.status()
  });

  target.__INHAGAME_WINTER_QA__ = Object.freeze({
    status: () => d.winterPerformanceSnapshot({
      tier: graphics.tier,
      snow: snowWeatherEffects.status(),
      objects: snowObjectEffects.status(),
      depth: snowDepthEffects.status(),
      thaw: snowThawEffects.status(),
      meltwater: meltwaterEffects.status()
    })
  });
  return { snowWeatherEffects };
}
