// Defaults, labels and "suggested for your property" helpers for the estimator.
import type { ApplianceId, CctvInput, ElectricalInput, ElectricalJob, EstimateInput, PointType, PropertyInput, PropertyType, SecurityInput, SecuritySystem, ServiceId, SizeId } from '@/types';

export const PROPERTY_TYPES: { id: PropertyType; label: string; hint: string }[] = [
  { id: 'flat', label: 'Flat / apartment', hint: '1 to 4+ BHK' },
  { id: 'house', label: 'House / villa', hint: 'Independent home' },
  { id: 'shop', label: 'Shop / showroom', hint: 'Retail space' },
  { id: 'office', label: 'Office', hint: 'Workspace or clinic' },
  { id: 'school', label: 'School / college', hint: 'Campus or institute' },
  { id: 'commercial', label: 'Hotel / commercial', hint: 'Hotel, warehouse, factory' },
];

export const SIZE_LABELS: Record<PropertyType, Record<SizeId, string>> = {
  flat: { s: '1 BHK', m: '2 BHK', l: '3 BHK', xl: '4 BHK or more' },
  house: { s: 'Up to 1,000 sq ft', m: '1,000 – 2,000 sq ft', l: '2,000 – 3,500 sq ft', xl: 'Above 3,500 sq ft' },
  shop: { s: 'Up to 300 sq ft', m: '300 – 800 sq ft', l: '800 – 2,000 sq ft', xl: 'Above 2,000 sq ft' },
  office: { s: 'Up to 10 seats', m: '10 – 30 seats', l: '30 – 80 seats', xl: 'More than 80 seats' },
  school: { s: 'Up to 10 classrooms', m: '10 – 25 classrooms', l: '25 – 50 classrooms', xl: 'More than 50 classrooms' },
  commercial: { s: 'Up to 2,000 sq ft', m: '2,000 – 5,000 sq ft', l: '5,000 – 15,000 sq ft', xl: 'Above 15,000 sq ft' },
};

export const SIZES: SizeId[] = ['s', 'm', 'l', 'xl'];

export const SERVICE_NAMES: Record<ServiceId, string> = {
  cctv: 'CCTV & surveillance',
  electrical: 'Electrical works',
  security: 'Security & automation',
};

export const SERVICE_SHORT: Record<ServiceId, string> = {
  cctv: 'CCTV',
  electrical: 'Electrical',
  security: 'Security',
};

export const ELECTRICAL_JOBS: { id: ElectricalJob; label: string; hint: string }[] = [
  { id: 'wiring', label: 'New wiring', hint: 'Complete wiring for a new home or shop' },
  { id: 'rewiring', label: 'Rewiring', hint: 'Replace old or unsafe wiring' },
  { id: 'points', label: 'Extra points', hint: 'Add lights, sockets, AC or geyser points' },
  { id: 'inverter', label: 'Inverter backup', hint: 'Inverter and battery sized to your load' },
  { id: 'load', label: 'Load enhancement', hint: 'Increase or reduce sanctioned load' },
  { id: 'connection', label: 'New connection', hint: 'Fresh electricity connection' },
  { id: 'testing', label: 'Testing & report', hint: 'Safety test with a written report' },
];

export const POINT_TYPES: { id: PointType; label: string; hint: string }[] = [
  { id: 'light', label: 'Light points', hint: 'Lights and tube lights' },
  { id: 'fan', label: 'Fan points', hint: 'Ceiling or wall fans' },
  { id: 'socket', label: '6 A sockets', hint: 'Phone chargers, TV, lamps' },
  { id: 'power', label: '16 A power points', hint: 'Fridge, washing machine, iron' },
  { id: 'ac', label: 'AC points', hint: 'Split or window AC' },
  { id: 'geyser', label: 'Geyser points', hint: 'Water heaters' },
];

export const APPLIANCES: { id: ApplianceId; label: string; watts: number }[] = [
  { id: 'fan', label: 'Ceiling fans', watts: 75 },
  { id: 'light', label: 'LED lights', watts: 12 },
  { id: 'tv', label: 'TV', watts: 100 },
  { id: 'router', label: 'Wi-Fi router', watts: 15 },
  { id: 'fridge', label: 'Fridge', watts: 180 },
  { id: 'laptop', label: 'Laptop / desktop', watts: 90 },
  { id: 'cctv', label: 'CCTV system', watts: 60 },
  { id: 'pump', label: 'Water pump (0.5 HP)', watts: 400 },
];

export const SECURITY_SYSTEMS: { id: SecuritySystem; label: string; hint: string }[] = [
  { id: 'alarm', label: 'Burglar alarm', hint: 'Door sensors, motion sensors, siren' },
  { id: 'vdp', label: 'Video door phone', hint: 'See and talk to visitors' },
  { id: 'access', label: 'Access control & biometric', hint: 'Card, fingerprint or face entry' },
  { id: 'boom', label: 'Boom barrier', hint: 'Vehicle gates for societies and offices' },
  { id: 'flap', label: 'Flap barrier', hint: 'Turnstile lanes for people' },
  { id: 'epabx', label: 'EPABX / intercom', hint: 'Office and hotel phone systems' },
];

export const DEFAULT_PROPERTY: PropertyInput = { type: 'house', size: 'm', floors: 1, area: 'Porvorim' };

export const DEFAULT_CCTV: CctvInput = { indoor: 1, outdoor: 3, days: 30, wiring: 'casing', night: 'ir', audio: false, mobile: true, ups: false, monitor: false };

export const DEFAULT_ELECTRICAL: ElectricalInput = {
  job: 'wiring',
  points: { light: 14, fan: 4, socket: 10, power: 4, ac: 2, geyser: 2 },
  finish: 'concealed',
  appliances: { fan: 3, light: 8, tv: 1, router: 1, fridge: 1, laptop: 1, cctv: 0, pump: 0 },
  backupHours: 4,
  phase: 'single',
};

export const DEFAULT_SECURITY: SecurityInput = {
  systems: ['alarm', 'vdp'],
  alarm: { doors: 3, motion: 2, sirens: 1, remotes: 2 },
  vdp: { doors: 1, monitors: 1 },
  access: { doors: 1, mode: 'finger', attendance: true },
  boom: { lanes: 1, rfid: true, tags: 50 },
  flap: { lanes: 2 },
  epabx: { lines: 2, extensions: 8 },
};

export function defaultInput(service: EstimateInput['service'] = 'cctv'): EstimateInput {
  return {
    service,
    tier: 'better',
    property: { ...DEFAULT_PROPERTY },
    cctv: { ...DEFAULT_CCTV },
    electrical: { ...DEFAULT_ELECTRICAL, points: { ...DEFAULT_ELECTRICAL.points }, appliances: { ...DEFAULT_ELECTRICAL.appliances } },
    security: JSON.parse(JSON.stringify(DEFAULT_SECURITY)) as SecurityInput,
  };
}

const CAMERA_SUGGESTIONS: Record<PropertyType, Record<SizeId, [number, number]>> = {
  flat: { s: [1, 1], m: [2, 1], l: [2, 2], xl: [3, 2] },
  house: { s: [1, 3], m: [1, 4], l: [2, 6], xl: [4, 8] },
  shop: { s: [2, 1], m: [3, 1], l: [5, 2], xl: [8, 2] },
  office: { s: [3, 1], m: [6, 2], l: [10, 2], xl: [16, 4] },
  school: { s: [4, 4], m: [8, 6], l: [14, 10], xl: [20, 12] },
  commercial: { s: [3, 3], m: [6, 4], l: [10, 8], xl: [16, 12] },
};

export function suggestCameras(p: PropertyInput): { indoor: number; outdoor: number } {
  const [indoor, outdoor] = CAMERA_SUGGESTIONS[p.type][p.size];
  const extra = Math.max(0, p.floors - 1);
  return { indoor: indoor + extra, outdoor };
}

const POINT_SUGGESTIONS: Record<SizeId, Record<PointType, number>> = {
  s: { light: 8, fan: 2, socket: 6, power: 2, ac: 1, geyser: 1 },
  m: { light: 14, fan: 4, socket: 10, power: 4, ac: 2, geyser: 2 },
  l: { light: 20, fan: 6, socket: 14, power: 6, ac: 3, geyser: 3 },
  xl: { light: 30, fan: 8, socket: 20, power: 8, ac: 5, geyser: 4 },
};

export function suggestPoints(p: PropertyInput): Record<PointType, number> {
  const base = POINT_SUGGESTIONS[p.size];
  if (p.type === 'shop' || p.type === 'office') {
    return { light: base.light, fan: base.fan, socket: base.socket + 4, power: Math.max(2, base.power - 2), ac: base.ac, geyser: 0 };
  }
  return { ...base };
}

export const RECORDING_DAYS = [7, 15, 30, 60];
