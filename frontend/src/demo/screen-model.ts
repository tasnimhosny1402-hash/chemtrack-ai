export interface IconModel {
  name: string;
  size: number;
}
export interface FormField {
  id: string;
  path: string;
  label: string;
  type: string;
  value: string;
  error?: string;
  options: import('./contracts').FieldOptions;
  placeholder: string;
}
export interface PageHeading {
  title: string;
  description: string;
  actions: string;
}

export interface PlatformShellModel {
  kind: 'platform-shell';
  divClass: string;
  icon: IconModel;
  rName: string;
  swapIcon: IconModel;
  nav: string;
  playIcon: IconModel;
  refreshIcon: IconModel;
  menuIcon: IconModel;
  arrowLIcon: IconModel;
  dashboardIcon: IconModel;
  viewsV: string;
  vDashboardSection: { navLabelV: string } | null;
  viewsV2: string;
  searchIcon: IconModel;
  inputValue: string;
  langBtn: string;
  infoIcon: IconModel;
  roleListRows: { optionValue: string; selected: string; rolesKName: string }[];
  rolesSRoleHiddenSection: { optionValue: string; rolesSRoleName: string } | null;
  buttonNotifToggleClass: string;
  buttonNotifToggleAriaExpanded: string;
  bellIcon: IconModel;
  unreadCountSection: { unreadCount: string } | null;
  sUiNotifOpen: string;
  sDemoActive: string;
}

export interface HomeModel {
  kind: 'home';
  langBtn: string;
  logoBig: string;
  shieldIcon: IconModel;
  dashboardIcon: IconModel;
  playIcon: IconModel;
  sparkIcon: IconModel;
  searchIcon: IconModel;
  inputValue: string;
  infoIcon: IconModel;
  heroPanel: string;
  sparkIcon2: IconModel;
  sparkIcon3: IconModel;
  playIcon2: IconModel;
  featsRows: { icon: IconModel; f1: string; f2: string }[];
  flowRows: { icon: IconModel; f1: string; f2: string }[];
  sirenIcon: IconModel;
  playIcon3: IconModel;
  logoBig2: string;
}

export interface RolesModel {
  kind: 'roles';
  langBtn: string;
  arrowLIcon: IconModel;
  arrowLIcon2: IconModel;
  heading: PageHeading;
  roles: {
    buttonPickRoleClass: string;
    buttonPickRoleDataX: string;
    icon: IconModel;
    i1: string;
    rTag: string;
    rName: string;
    rDesc: string;
    rPermsRows: { checkIcon: IconModel; p: string }[];
    arrowRIcon: IconModel;
  }[];
  simNote: string;
}

export interface RestrictedModel {
  kind: 'restricted';
  lockIcon: IconModel;
  navLabelV: string;
  rolesSRoleName: string;
  needRows: { buttonRoleGoDataX: string; buttonRoleGoDataY: string; icon: IconModel; rName: string }[];
}

export interface DashboardModel {
  kind: 'dashboard';
  icon: IconModel;
  rName: string;
  rDesc: string;
  tasksRows: { buttonGoClass: string; buttonGoDataX: string; t1: string; t0: string; chevRIcon: IconModel }[];
  kpiDataRows: {
    buttonGoClass: string;
    buttonGoDataX: string;
    k0: string;
    icon: IconModel;
    k1: string;
    k2Section: { k2: string } | null;
    k6: string;
  }[];
  lowMedHighCritRows: { buttonGoClass: string; riskLv0: string; n: string }[];
  sShipmentsFilterSSTrip: string;
  livePill: string;
  fleetMap: string;
  livePill2: string;
  liveFeed: string;
  quickRows: { buttonGoDataX: string; icon: IconModel; q1: string; canQ0: string }[];
  buttonDashFClass: string;
  sShipmentsLength: string;
  objectEntriesCountsRows: {
    buttonDashFClass: string;
    buttonDashFDataX: string;
    stK0: string;
    spanClass: string;
    n: string;
  }[];
  fAll: string;
  chevRIcon: IconModel;
  shipTh: string;
  list: string;
  sAlertsFilterAAActive: string;
  alList: string;
}

export interface RegistryModel {
  kind: 'registry';
  heading: PageHeading;
  objectEntriesEntRows: {
    buttonRegTabClass: string;
    buttonRegTabAriaSelected: string;
    buttonRegTabDataX: string;
    icon: IconModel;
    eLabel: string;
    sRegKLength: string;
  }[];
  searchIcon: IconModel;
  inputValue: string;
  tabChemicalsSection: {
    allAllValidValidSoonExpiring: { buttonRegFClass: string; buttonRegFDataX: string; l: string }[];
  } | null;
  colsRows: { c0: string }[];
  rows: string;
  rowsLength: string;
  allLength: string;
}

export interface NewShipmentModel {
  kind: 'new-shipment';
  heading: PageHeading;
  createdSection: {
    qrBox: string;
    checkIcon: IconModel;
    bid: string;
    rChemCreatedChemIdName: string;
    kg: string;
    createdOrigin: string;
    rWhCreatedWhIdName: string;
    stBadge: string;
    buttonShipDataX: string;
    eyeIcon: IconModel;
    buttonOpenCustomsDataX: string;
    shieldIcon: IconModel;
  } | null;
  editListLengthSection: { alertIcon: IconModel; editListLength: string; editListList: string } | null;
  flaskIcon: IconModel;
  shipIdField: FormField;
  shipChemIdField: FormField;
  shipUnField: FormField;
  shipQtyField: FormField;
  usersIcon: IconModel;
  shipImpIdField: FormField;
  shipWhIdField: FormField;
  shipTrnIdField: FormField;
  shipVehIdField: FormField;
  shipDrvIdField: FormField;
  routeIcon: IconModel;
  shipOriginField: FormField;
  shipDestField: FormField;
  sendIcon: IconModel;
  c: string;
  wSection: { routesWRouteName: string; routesWRouteKm: string } | null;
  qrSvg: string;
  simNote: string;
  sShipmentsLength: string;
  searchIcon: IconModel;
  inputValue: string;
  shipTh: string;
  list: string;
}

export interface CustomsModel {
  kind: 'customs';
  heading: PageHeading;
  queueLength: string;
  queue: string;
  done: string;
  main: string;
}

export interface RouteEmptyModel {
  kind: 'route-empty';
  heading: PageHeading;
}

export interface RouteDetailModel {
  kind: 'route';
  heading: PageHeading;
  candRows: { buttonRouteSelClass: string; buttonRouteSelDataX: string; bid: string; stBadge: string }[];
  pendLengthSection: { pendLength: string } | null;
  rName: string;
  rVia: string;
  approved: string;
  mapSvg: string;
  mapLegend: string;
  stBadge: string;
  routeIcon: IconModel;
  rKm: string;
  clockIcon: IconModel;
  floor: string;
  pad: string;
  flagIcon: IconModel;
  fmtT: string;
  shieldIcon: IconModel;
  rCpsLength: string;
  selOrigin: string;
  rWhSelWhIdName: string;
  dName: string;
  bid: string;
  bid2: string;
  vPlate: string;
  rChemSelChemIdName: string;
  bid3: string;
  kg: string;
  selPermit: string;
  selStatusApproved: string;
  approvedMovingIncludesSelStatus: string;
  rCpsRows: { liClass: string; done: string; c1: string; bid: string; round: string }[];
}

export interface TrackingEmptyModel {
  kind: 'tracking-empty';
  heading: PageHeading;
  chips: string;
}

export interface TrackingDetailModel {
  kind: 'tracking';
  heading: PageHeading;
  chips: string;
  tHeatSection: { alertIcon: IconModel; tGas: string; sparkIcon: IconModel } | null;
  tDeviatedSection: {
    alertIcon: IconModel;
    tDeviated: string;
    cName: string;
    cUn: string;
    vId: string;
    buttonOpenIncidentForDataX: string;
    qrIcon: IconModel;
  } | null;
  bid: string;
  rName: string;
  livePill: string;
  stBadge: string;
  mapSvg: string;
  banner: string;
  mapLegend: string;
  round: string;
  divClass: string;
  iStyle: string;
  playIcon: IconModel;
  disabled: string;
  icon: IconModel;
  sUiAuto: string;
  disabled2: string;
  truckIcon: IconModel;
  disabled3: string;
  shieldIcon: IconModel;
  disabled4: string;
  clockIcon: IconModel;
  tDeviated: string;
  disabled5: string;
  doorIcon: IconModel;
  disabled6: string;
  flagIcon: IconModel;
  signalIcon: IconModel;
  disabled7: string;
  flaskIcon: IconModel;
  disabled8: string;
  alertIcon: IconModel;
  disabled9: string;
  pauseIcon: IconModel;
  tHeatSection2: { disabled: string; refreshIcon: IconModel } | null;
  selStatusIncidentSection: { selIncidentId: string; buttonOpenIncDataX: string } | null;
  arrivedSection: { buttonOpenWhDataX: string } | null;
  divClass2: string;
  signalIcon2: IconModel;
  spanClass: string;
  arrived: string;
  gaugeIcon: IconModel;
  spd: string;
  divClass3: string;
  clockIcon2: IconModel;
  arrived2: string;
  arrivedSection2: { floor: string; pad: string } | null;
  divClass4: string;
  routeIcon: IconModel;
  comp0: string;
  pinIcon: IconModel;
  round2: string;
  divClass5: string;
  doorIcon2: IconModel;
  tDoor: string;
  pinIcon2: IconModel;
  locTextSel: string;
  latLon: string;
  telemetryCard: string;
  tPassedLength: string;
  rCpsLength: string;
  rCpsRows: { liClass: string; tPassedIncludesI: string; cp1: string; bid: string; round: string }[];
  dName: string;
  bid2: string;
  dPhone: string;
  bid3: string;
  vType: string;
  vPlate: string;
  cName: string;
  bid4: string;
  kg: string;
  bid5: string;
  tEvents: string;
}

export interface IncidentModel {
  kind: 'incident';
  heading: PageHeading;
  side: string;
  simNote: string;
  main: string;
}

export interface WarehouseModel {
  kind: 'warehouse';
  heading: PageHeading;
  sRegWarehousesRows: {
    buttonWhSelClass: string;
    buttonWhSelDataX: string;
    warehouseIcon: IconModel;
    xName: string;
  }[];
  truckIcon: IconModel;
  incLength: string;
  incFilterSSStatusArrived: string;
  arrowLIcon: IconModel;
  toFixed: string;
  arrowRIcon: IconModel;
  toFixed2: string;
  layersIcon: IconModel;
  toFixed3: string;
  res: string;
  wCapacity: string;
  round: string;
  tRows: { buttonWhTabClass: string; buttonWhTabDataX: string; l: string; n: string }[];
  body: string;
  licBadge: string;
  wLoc: string;
  wClassesList: string;
  bid: string;
}

export interface DeliveryModel {
  kind: 'delivery';
  heading: PageHeading;
  sparkIcon: IconModel;
  dlvRecipientIdField: FormField;
  dlvWhIdField: FormField;
  dlvChemIdField: FormField;
  dlvQtyField: FormField;
  dlvDateField: FormField;
  dlvTimeField: FormField;
  dlvDestField: FormField;
  shieldIcon: IconModel;
  auth: string;
  auth2: string;
  listRows: {
    trDlvSelClass: string;
    trDlvSelDataX: string;
    bid: string;
    rRcpDRecipientIdName: string;
    dDest: string;
    rChemDChemIdName: string;
    kg: string;
    fmtD: string;
    dTime: string;
    badge: string;
  }[];
  sel: string;
}

export interface EnvironmentModel {
  kind: 'environment';
  heading: PageHeading;
  alertIcon: IconModel;
  tRows: { buttonEnvTabClass: string; buttonEnvTabDataX: string; iIcon: IconModel; l: string }[];
  body: string;
}

export interface ReportsModel {
  weekly: string;
  kind: 'reports';
  heading: PageHeading;
  refSection: {
    bid: string;
    stBadge: string;
    buttonShipReportDataX: string;
    docIcon: IconModel;
    xIcon: IconModel;
    shipDl: string;
    shipTimeline: string;
  } | null;
  objectEntriesRepRows: {
    buttonRepTypeClass: string;
    buttonRepTypeDataX: string;
    iIcon: IconModel;
    l: string;
  }[];
  searchIcon: IconModel;
  inputValue: string;
  tAudit: string;
  dStatusesRows: { optionValue: string; selected: string; l: string }[];
  inputValue2: string;
  inputValue3: string;
  dColsRows: { c: string }[];
  dRows: string;
  dRowsLength: string;
}

export interface LookupModel {
  kind: 'lookup';
  heading: PageHeading;
  lookupSearch: string;
  lookupResult: string;
}

export interface PublicTrackingModel {
  kind: 'public-tracking';
  langBtn: string;
  arrowLIcon: IconModel;
  truckIcon: IconModel;
  lookupSearch: string;
  lookupResult: string;
  simNote: string;
}

export interface AlertsModel {
  kind: 'alerts';
  heading: PageHeading;
  kindsRows: { buttonNotifFClass: string; buttonNotifFDataX: string; kAll: string; cnt: string }[];
  list: string;
  simNote: string;
}

export interface AgentModel {
  kind: 'agent';
  heading: PageHeading;
  alertIcon: IconModel;
  lowMedHighCritRows: { divClass: string; riskLv0: string; cnt: string }[];
  sensorLinkCard: string;
  chatBox: string;
  uploadIcon: IconModel;
  sShipmentsFilterXXTrip: { optionValue: string; selected: string; xId: string; rChemXChemIdName: string }[];
  agentImg: string;
  agentImg2: string;
  leakLeakingLiquidFireSmokeOr: {
    labelClass: string;
    labelFor: string;
    inputId: string;
    inputDataImgf: string;
    checked: string;
    l: string;
  }[];
  disabled: string;
  sUiAnalyzing: string;
  liveLength: string;
  logLength: string;
  logLength2: string;
}

export interface DriverModel {
  kind: 'driver';
  heading: PageHeading;
  idIcon: IconModel;
  drvName: string;
  licBadge: string;
  sUiDrvMsgSection: { checkIcon: IconModel; sUiDrvMsg: string } | null;
  sUiSosSection: { sirenIcon: IconModel } | null;
  cur: string;
  mineLength1Section: {
    mineLength: string;
    mineRows: { bid: string; rChemSChemIdName: string; stBadge: string }[];
  } | null;
}

export interface IntegrationsModel {
  kind: 'integrations';
  heading: PageHeading;
  n: string;
  n2: string;
  n3: string;
  rowsRows: { r0: string; badge: string; r2: string; r3: string }[];
  simNote: string;
}

export interface RoadmapModel {
  kind: 'roadmap';
  heading: PageHeading;
  tRows: {
    buttonRmTabClass: string;
    buttonRmTabAriaSelected: string;
    buttonRmTabDataX: string;
    icon: IconModel;
    x1: string;
  }[];
  body: string;
}

export interface AdvisorModel {
  kind: 'advisor';
  heading: PageHeading;
  sUiAdvQ: string;
  advSamplesRows: { buttonAdvChipDataX: string; s: string }[];
  sel: string;
  sel2: string;
  inputValue: string;
  selected: string;
  selected2: string;
  sparkIcon: IconModel;
  divClass: string;
  head: string;
  rAN: string;
  rBN: string;
  rT: string;
  rVent: string;
  rWhyRows: { x: string }[];
  rTodoRows: { x: string }[];
  rARBFilterX: { xN: string; xCls: string; xStore: string }[];
  simNote: string;
}

export interface DocumentsModel {
  kind: 'documents';
  heading: PageHeading;
  docIcon: IconModel;
  sUiSdsNameSection: {
    docIcon: IconModel;
    sUiSdsName: string;
    sdsStepsRows: { liClass: string; s: string }[];
  } | null;
  sUiSdsDone: string;
  simNote: string;
}

export type DemoPage =
  | HomeModel
  | RolesModel
  | RestrictedModel
  | DashboardModel
  | RegistryModel
  | NewShipmentModel
  | CustomsModel
  | RouteEmptyModel
  | RouteDetailModel
  | TrackingEmptyModel
  | TrackingDetailModel
  | IncidentModel
  | WarehouseModel
  | DeliveryModel
  | EnvironmentModel
  | ReportsModel
  | LookupModel
  | PublicTrackingModel
  | AlertsModel
  | AgentModel
  | DriverModel
  | IntegrationsModel
  | RoadmapModel
  | AdvisorModel
  | DocumentsModel
  | import('./devices/screen-model').DevicePage
  | { kind: 'error'; content: string };

export interface DemoFrame {
  shell?: PlatformShellModel;
  page: DemoPage;
  overlays: string;
}
