import type { IconModel, PageHeading } from '../screen-model';
export interface DeviceIdleModel {
  kind: 'device-idle';
  signalIcon: IconModel;
  lStepsT: string;
  lStepsRows: { x: string }[];
  signalIcon2: IconModel;
  connectedAt: string;
}

export interface DeviceWaitModel {
  kind: 'device-wait';
  late: string;
}

export interface DeviceReadingsModel {
  kind: 'device-readings';
  banner: string;
  pinIcon: IconModel;
  simOn: string;
  sTruck: string;
  cargoTxtSCargo: string;
  lvBadge: string;
  mapSvg: string;
  simOn2: string;
  sSimSection: {
    routeIcon: IconModel;
    lRouteT: string;
    sSimArrived: string;
    divClass: string;
    iStyle: string;
  } | null;
  gValid: string;
  divClass: string;
  alertIcon: IconModel;
  lLevel: string;
  lLvLvl: string;
  divClass2: string;
  signalIcon: IconModel;
  lGps: string;
  spanClass: string;
  gFix: string;
  gaugeIcon: IconModel;
  lSpeed: string;
  gFix2: string;
  lKmh: string;
  pinIcon2: IconModel;
  lSats: string;
  gSats: string;
  f: string;
  divClass3: string;
  globeIcon: IconModel;
  lNet: string;
  sWifiSta: string;
  divClass4: string;
  sendIcon: IconModel;
  lMail: string;
  queue: string;
  simOn3: string;
  lSensSub: string;
  live: string;
  tile: string;
  tile2: string;
  tile3: string;
  tile4: string;
  divClass5: string;
  lLimT: string;
  lim: string;
  iStyle: string;
  uStyle: string;
  over: string;
  lLogT: string;
  feed: string;
  lInfoT: string;
  lProfile: string;
  profNameSProfile: string;
  sGasRef: string;
  lUptime: string;
  upt: string;
  lR0: string;
  f2: string;
  lFrom: string;
  sMailFrom: string;
  lNet2: string;
  sWifiSta2: string;
  lApNet: string;
  sWifiApName: string;
  sWifiAp: string;
}

export interface DeviceControlsModel {
  kind: 'device-controls';
  bellIcon: IconModel;
  lCtlT: string;
  lCtlSub: string;
  sendIcon: IconModel;
  lTest: string;
  checkIcon: IconModel;
  lAck: string;
  pauseIcon: IconModel;
  lMute: string;
  playIcon: IconModel;
  lUnmute: string;
  refreshIcon: IconModel;
  lCalib: string;
  stopIcon: IconModel;
  lReboot: string;
  sirenIcon: IconModel;
  lManT: string;
  lManLv: string;
  ows: { optionValue: string; selected: string; lManLvsI: string }[];
  lManMsg: string;
  textareaPlaceholder: string;
  dMmsg: string;
  sirenIcon2: IconModel;
  lSend: string;
  flaskIcon: IconModel;
  lSetT: string;
  c: string;
}

export interface DeviceSimulationModel {
  kind: 'device-simulation';
  playIcon: IconModel;
  lSimT: string;
  lSimSub: string;
  b: string;
  b2: string;
  b3: string;
  b4: string;
  b5: string;
  b6: string;
  lSimSpeed: string;
  ows: { buttonClass: string; buttonDataK: string; k: string }[];
  lSimSpeedNote: string;
  lSciT: string;
  lSciRows: { x: string }[];
}

export interface DevicePage {
  kind: 'device';
  heading: PageHeading;
  readings: DeviceIdleModel | DeviceReadingsModel | DeviceWaitModel;
  controls: DeviceControlsModel | null;
  simulation: DeviceSimulationModel | null;
}
