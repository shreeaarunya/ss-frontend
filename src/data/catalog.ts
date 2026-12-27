// Starting price list and estimator rules.
// CCTV rates listed in CONFIRMED come from Sankesh's own quotations (Oct and Mar 2026) and include
// GST, as his quotations do. Every other rate is a placeholder marked "confirm" in Admin → Price
// list, and loses the mark once he changes it. Nothing in the code needs to change when he does.
import type { Area, Coupon, EstimatorConfig, PriceCategory, PriceItem, Tier } from '@/types';

const TIERS: Tier[] = ['good', 'better', 'best'];
const GST = 18;

let n = 0;
const nextId = () => `itm_${(++n).toString(36).padStart(3, '0')}`;

function one(key: string, category: PriceCategory, unit: string, hsn: string, name: string, rate: number, stock = 0, minStock = 0): PriceItem {
  return { id: nextId(), key, tier: 'all', category, name, brand: '', unit, rate, cost: Math.round(rate * 0.74), gst: GST, hsn, active: true, stock, minStock };
}

function tiered(key: string, category: PriceCategory, unit: string, hsn: string, names: [string, string, string], rates: [number, number, number], stock: [number, number, number] = [0, 0, 0]): PriceItem[] {
  return TIERS.map((tier, i) => ({
    id: nextId(), key, tier, category, name: names[i], brand: '', unit, rate: rates[i], cost: Math.round(rates[i] * 0.74), gst: GST, hsn, active: true, stock: stock[i], minStock: stock[i] ? 2 : 0,
  }));
}

/** Bullet and dome cameras of one system, [bullet, dome] rate by megapixels. */
function cams(system: 'analog' | 'ip', kind: string, extra: string, rates: Record<number, [number, number]>): PriceItem[] {
  return Object.entries(rates).flatMap(([mp, [bullet, dome]]) => [
    one(`cam.${system}.${mp}.bullet`, 'CCTV', 'pc', '8525', `${mp} MP ${kind} bullet camera${extra}`, bullet, 8, 2),
    one(`cam.${system}.${mp}.dome`, 'CCTV', 'pc', '8525', `${mp} MP ${kind} dome camera${extra}`, dome, 8, 2),
  ]);
}

const lab = (key: string, unit: string, name: string, rate: number) => one(key, 'Labour', unit, '9954', name, rate);

/**
 * Rates taken from the owner's quotations: the key, or key|tier where only one option is confirmed.
 * Where his quotations differ, one of his own prices was used. CCTV cable is left out:
 * its rate is the middle of two different prices.
 */
const CONFIRMED = new Set([
  'cam.dome|good', 'cam.bullet|good', 'cam.bullet|better', 'rec.4|good', 'rec.8|good', 'rec.16|better',
  'dvr.4', 'dvr.8', 'nvr.16', 'cam.analog.2.bullet', 'cam.analog.2.dome', 'cam.analog.5.bullet',
  'cam.ip.2.dome', 'cam.ip.4.bullet', 'cam.ip.6.bullet', 'cam.ip.6.dome', 'hdd.2', 'hdd.8', 'poe.4', 'poe.8',
  'smps.4', 'cable.cat6', 'conn.bnc', 'conn.dc', 'jbox', 'jbox.wp', 'spike', 'rack.2u', 'rack.4u',
  'monitor.32', 'mount.stand', 'canopy', 'lab.camera', 'lab.cable', 'lab.setup',
]);

const PRICE_ITEMS: PriceItem[] = [
  // ---- CCTV ----
  ...tiered('cam.dome', 'CCTV', 'pc', '8525', ['2 MP HD dome camera, dual light', '4 MP IP dome camera, colour night vision, built-in mic', '8 MP 4K IP dome camera, colour night vision'], [1622, 6184, 8710], [14, 8, 3]),
  ...tiered('cam.bullet', 'CCTV', 'pc', '8525', ['2 MP HD bullet camera, IP67, dual light', '4 MP IP bullet camera, IP67, colour night vision, built-in mic', '8 MP 4K IP bullet camera, IP67, colour night vision'], [1682, 6374, 8900], [18, 10, 4]),
  ...tiered('rec.4', 'CCTV', 'pc', '8521', ['4-channel DVR with two-way talk', '4-channel NVR', '4-channel 4K NVR'], [4337, 5900, 8900], [5, 3, 1]),
  ...tiered('rec.8', 'CCTV', 'pc', '8521', ['8-channel DVR', '8-channel NVR', '8-channel 4K NVR'], [6543, 8900, 12900], [3, 2, 1]),
  ...tiered('rec.16', 'CCTV', 'pc', '8521', ['16-channel DVR', '16-channel NVR', '16-channel 4K NVR'], [10900, 15480, 21900], [1, 1, 0]),
  ...tiered('rec.32', 'CCTV', 'pc', '8521', ['32-channel DVR', '32-channel NVR', '32-channel 4K NVR'], [19900, 26900, 34900]),
  one('hdd.1', 'CCTV', 'pc', '8471', '1 TB surveillance hard disk', 11390, 4, 2),
  one('hdd.2', 'CCTV', 'pc', '8471', '2 TB surveillance hard disk', 11496, 6, 2),
  one('hdd.4', 'CCTV', 'pc', '8471', '4 TB surveillance hard disk', 21900, 2, 1),
  one('hdd.6', 'CCTV', 'pc', '8471', '6 TB surveillance hard disk', 33500, 1, 0),
  one('hdd.8', 'CCTV', 'pc', '8471', '8 TB surveillance hard disk', 45180, 1, 0),
  one('monitor', 'CCTV', 'pc', '8528', '22-inch LED monitor for live viewing', 7800, 2, 1),
  one('monitor.32', 'CCTV', 'pc', '8528', '32-inch monitor for live viewing', 13690, 1, 0),
  one('ups.cctv', 'CCTV', 'pc', '8504', '600 VA UPS for recorder and cameras', 3600, 3, 1),
  one('addon.audio', 'CCTV', 'pc', '8518', 'Audio pickup upgrade, per camera', 450),
  one('poe.4', 'CCTV', 'pc', '8517', '4-port PoE switch, full gigabit', 4286, 2, 1),
  one('poe.8', 'CCTV', 'pc', '8517', '8-port PoE switch, full gigabit', 6820, 3, 1),
  one('poe.16', 'CCTV', 'pc', '8517', '16-port PoE switch, full gigabit', 12900, 1, 0),
  one('poe.24', 'CCTV', 'pc', '8517', '24-port PoE switch, full gigabit', 18900),
  one('rack.2u', 'CCTV', 'pc', '9403', '2U wall rack for the recorder', 850, 4, 1),
  one('rack.4u', 'CCTV', 'pc', '9403', '4U wall rack', 4800, 1, 0),

  // ---- CCTV package builder: recorders and cameras by system and resolution ----
  one('dvr.4', 'CCTV', 'pc', '8521', '4-channel DVR with two-way talk', 4337, 5, 2),
  one('dvr.8', 'CCTV', 'pc', '8521', '8-channel DVR', 6543, 3, 1),
  one('dvr.16', 'CCTV', 'pc', '8521', '16-channel DVR', 10900, 1, 0),
  one('dvr.32', 'CCTV', 'pc', '8521', '32-channel DVR', 19900),
  one('nvr.4', 'CCTV', 'pc', '8521', '4-channel NVR', 5900, 2, 1),
  one('nvr.8', 'CCTV', 'pc', '8521', '8-channel NVR', 8900, 2, 1),
  one('nvr.16', 'CCTV', 'pc', '8521', '16-channel NVR', 15480, 1, 0),
  one('nvr.32', 'CCTV', 'pc', '8521', '32-channel NVR', 26900),
  ...cams('analog', 'HD', ', dual light', { 2: [1682, 1622], 4: [2480, 2420], 5: [3280, 3220], 6: [3880, 3820] }),
  ...cams('ip', 'IP', ', colour night vision, built-in mic', { 2: [4490, 4300], 4: [6374, 6184], 5: [6750, 6560], 6: [7126, 6936], 8: [8900, 8710] }),

  // ---- cabling ----
  one('cable.coax', 'Cabling', 'm', '8544', '3+1 copper CCTV cable, outdoor', 24, 450, 180),
  one('cable.cat6', 'Cabling', 'm', '8544', 'Cat6 network cable, 23 AWG', 46, 305, 150),
  one('casing', 'Cabling', 'm', '3917', 'PVC casing-capping, 25 mm', 22, 200, 60),
  one('conduit', 'Cabling', 'm', '3917', '¾-inch PVC conduit pipe, with bends and clips', 35, 150, 60),
  one('cable.service', 'Cabling', 'm', '8544', 'Armoured service cable, 10 sq mm', 180, 40, 15),
  one('cable.vdp', 'Cabling', 'm', '8544', '4-core video door phone cable', 18, 90, 30),
  one('cable.phone', 'Cabling', 'm', '8544', '2-pair telephone cable', 10, 180, 60),

  // ---- accessories ----
  one('smps.4', 'Accessories', 'pc', '8504', '4-channel CCTV power supply', 680, 6, 2),
  one('smps.8', 'Accessories', 'pc', '8504', '8-channel CCTV power supply', 1150, 3, 1),
  one('smps.16', 'Accessories', 'pc', '8504', '16-channel CCTV power supply', 1950, 1, 0),
  one('conn.bnc', 'Accessories', 'pc', '8536', 'BNC connector', 60, 120, 40),
  one('conn.dc', 'Accessories', 'pc', '8536', 'DC power connector', 48, 80, 30),
  one('conn.rj45', 'Accessories', 'pc', '8536', 'RJ45 connector, Cat6', 20, 150, 40),
  one('patch.cord', 'Accessories', 'pc', '8544', 'Network patch cord, Cat6, 1 m', 150, 10, 4),
  one('jbox', 'Accessories', 'pc', '3925', '4×4 junction box', 35, 24, 8),
  one('jbox.wp', 'Accessories', 'pc', '3925', '4×4 junction box, weatherproof', 92, 24, 8),
  one('spike', 'Accessories', 'pc', '8536', 'Spike guard, surge-protected', 950, 6, 2),
  one('mount.stand', 'Accessories', 'pc', '7326', 'Mounting stand for a camera', 350, 8, 2),
  one('canopy', 'Accessories', 'pc', '3925', 'Rain canopy for an outdoor camera', 800, 4, 1),

  // ---- electrical ----
  ...tiered('pt.light', 'Electrical', 'point', '8536', ['Light point: FR wire, modular switch, box', 'Light point: FRLS wire, premium modular switch', 'Light point: HFFR wire, designer switch'], [650, 850, 1100]),
  ...tiered('pt.fan', 'Electrical', 'point', '8536', ['Fan point with regulator', 'Fan point with step regulator, FRLS wire', 'Fan point with designer regulator, HFFR wire'], [750, 950, 1250]),
  ...tiered('pt.socket', 'Electrical', 'point', '8536', ['6 A socket point', '6 A socket point, FRLS wire', '6 A socket point, HFFR wire, designer plate'], [800, 1000, 1350]),
  ...tiered('pt.power', 'Electrical', 'point', '8536', ['16 A power point', '16 A power point, FRLS wire', '16 A power point, HFFR wire, designer plate'], [1250, 1550, 2000]),
  ...tiered('pt.ac', 'Electrical', 'point', '8536', ['AC point: 4 sq mm wire, 20 A switch', 'AC point: 4 sq mm FRLS wire, 20 A DP switch', 'AC point: 4 sq mm HFFR wire, 25 A DP switch'], [2400, 2900, 3600]),
  ...tiered('pt.geyser', 'Electrical', 'point', '8536', ['Geyser point: 2.5 sq mm wire, 20 A switch', 'Geyser point: FRLS wire, 20 A DP switch', 'Geyser point: HFFR wire, 25 A DP switch with indicator'], [2100, 2600, 3200]),
  one('db.4', 'Electrical', 'pc', '8537', '4-way distribution board', 1600, 3, 1),
  one('db.8', 'Electrical', 'pc', '8537', '8-way distribution board', 2400, 3, 1),
  one('db.12', 'Electrical', 'pc', '8537', '12-way distribution board', 3300, 2, 1),
  one('db.16', 'Electrical', 'pc', '8537', '16-way distribution board', 4200, 1, 0),
  ...tiered('mcb', 'Electrical', 'pc', '8536', ['MCB, single pole', 'MCB, single pole, premium', 'MCB, single pole, top grade'], [240, 380, 520], [40, 24, 10]),
  ...tiered('rccb', 'Electrical', 'pc', '8536', ['RCCB 40 A, 30 mA', 'RCCB 40 A, 30 mA, premium', 'RCCB 63 A, 30 mA, top grade'], [2300, 3200, 4500], [4, 3, 1]),
  one('earthing', 'Electrical', 'set', '8538', 'Chemical earthing electrode with pit cover', 4800, 3, 1),
  one('conn.meterboard', 'Electrical', 'pc', '8537', 'Meter board with main switch', 2800, 2, 1),

  // ---- inverter backup ----
  ...tiered('inv.900', 'Inverter', 'pc', '8504', ['900 VA inverter', '900 VA sine-wave inverter', '900 VA sine-wave inverter, smart display'], [5800, 6800, 8500], [2, 1, 0]),
  ...tiered('inv.1100', 'Inverter', 'pc', '8504', ['1100 VA inverter', '1100 VA sine-wave inverter', '1100 VA sine-wave inverter, smart display'], [6900, 7900, 9800], [2, 1, 0]),
  ...tiered('inv.1500', 'Inverter', 'pc', '8504', ['1500 VA inverter', '1500 VA sine-wave inverter', '1500 VA sine-wave inverter, smart display'], [10500, 12000, 14500]),
  ...tiered('inv.2000', 'Inverter', 'pc', '8504', ['2000 VA inverter', '2000 VA sine-wave inverter', '2000 VA sine-wave inverter, smart display'], [13500, 15500, 18500]),
  ...tiered('inv.2500', 'Inverter', 'pc', '8504', ['2500 VA inverter', '2500 VA sine-wave inverter', '2500 VA sine-wave inverter, smart display'], [16000, 18500, 22000]),
  ...tiered('inv.3500', 'Inverter', 'pc', '8504', ['3500 VA inverter', '3500 VA sine-wave inverter', '3500 VA sine-wave inverter, smart display'], [24000, 27500, 32000]),
  ...tiered('bat.100', 'Inverter', 'pc', '8507', ['100 Ah tubular battery', '100 Ah tall tubular battery', '100 Ah tall tubular battery, long warranty'], [10500, 12000, 14000], [2, 2, 0]),
  ...tiered('bat.150', 'Inverter', 'pc', '8507', ['150 Ah tubular battery', '150 Ah tall tubular battery', '150 Ah tall tubular battery, long warranty'], [13500, 15500, 17500], [2, 1, 0]),
  ...tiered('bat.200', 'Inverter', 'pc', '8507', ['200 Ah tubular battery', '200 Ah tall tubular battery', '200 Ah tall tubular battery, long warranty'], [16500, 18500, 21500]),
  one('trolley', 'Inverter', 'pc', '7326', 'Battery trolley', 900, 4, 2),

  // ---- security and automation ----
  ...tiered('alarm.panel', 'Security', 'pc', '8531', ['Wi-Fi alarm panel', 'Wi-Fi + GSM alarm panel', 'Wi-Fi + GSM alarm panel with app and battery backup'], [6500, 9500, 14000], [1, 1, 0]),
  ...tiered('alarm.door', 'Security', 'pc', '8531', ['Door/window sensor', 'Door/window sensor, wireless', 'Door/window sensor, wireless, anti-tamper'], [650, 850, 1200], [10, 6, 0]),
  ...tiered('alarm.pir', 'Security', 'pc', '8531', ['Motion sensor', 'Motion sensor, pet-friendly', 'Dual-technology motion sensor'], [1100, 1450, 1900], [6, 3, 0]),
  one('alarm.siren', 'Security', 'pc', '8531', 'Outdoor siren with strobe', 1800, 3, 1),
  one('alarm.remote', 'Security', 'pc', '8531', 'Remote key fob', 550, 6, 2),
  ...tiered('vdp.door', 'Security', 'pc', '8517', ['Video door phone outdoor unit', 'HD video door phone outdoor unit', 'Wi-Fi video door phone with app'], [4500, 7500, 11000], [2, 1, 0]),
  ...tiered('vdp.monitor', 'Security', 'pc', '8528', ['7-inch indoor monitor', '7-inch HD indoor monitor', '10-inch touch indoor monitor'], [5500, 8500, 12500], [2, 1, 0]),
  one('acc.card', 'Security', 'pc', '8471', 'RFID card reader with controller', 3800, 2, 1),
  one('acc.finger', 'Security', 'pc', '8471', 'Fingerprint and card reader with controller', 6500, 2, 1),
  one('acc.face', 'Security', 'pc', '8471', 'Face recognition terminal', 12500, 1, 0),
  one('acc.lock', 'Security', 'pc', '8505', 'Electromagnetic lock with bracket', 3200, 3, 1),
  one('acc.exit', 'Security', 'pc', '8536', 'Exit button', 450, 6, 2),
  ...tiered('boom.unit', 'Security', 'pc', '8479', ['Boom barrier, 3 m arm', 'Boom barrier, 4 m arm, fast operation', 'Boom barrier, 6 m arm, heavy duty'], [65000, 85000, 120000]),
  one('boom.rfid', 'Security', 'pc', '8471', 'UHF RFID vehicle reader', 28000),
  one('boom.tag', 'Security', 'pc', '8523', 'RFID windscreen tag', 250, 50, 20),
  one('boom.loop', 'Security', 'pc', '8537', 'Vehicle loop detector', 6500),
  ...tiered('flap.unit', 'Security', 'lane', '8479', ['Flap barrier, single lane', 'Flap barrier, single lane, stainless steel', 'Flap barrier, single lane, premium'], [145000, 185000, 240000]),
  one('flap.reader', 'Security', 'pc', '8471', 'Card reader for flap barrier', 4500),
  one('epabx.small', 'Security', 'pc', '8517', 'EPABX for up to 2 lines and 8 extensions', 9500, 1, 0),
  one('epabx.medium', 'Security', 'pc', '8517', 'EPABX for up to 4 lines and 16 extensions', 16500),
  one('epabx.large', 'Security', 'pc', '8517', 'EPABX for up to 8 lines and 32 extensions', 28000),
  ...tiered('epabx.phone', 'Security', 'pc', '8517', ['Intercom phone', 'Intercom phone with caller ID', 'Intercom phone with speaker and caller ID'], [750, 1100, 1600], [10, 6, 0]),

  // ---- labour and services ----
  lab('lab.camera', 'pc', 'Camera installation', 850),
  lab('lab.cable', 'm', 'Cable laying', 20),
  lab('lab.concealed', 'm', 'Wall chasing and finishing for concealed wiring', 45),
  lab('lab.setup', 'job', 'Configuration: recorder, recording and phone app', 650),
  lab('lab.point.concealed', 'point', 'Wiring labour per point, concealed', 350),
  lab('lab.point.surface', 'point', 'Wiring labour per point, surface', 220),
  lab('lab.rewire', 'point', 'Removal of old wiring, per point', 120),
  lab('lab.inverter', 'job', 'Inverter installation and changeover wiring', 1500),
  lab('lab.load', 'job', 'Load enhancement: paperwork and site work', 3500),
  lab('lab.connection', 'job', 'New connection: paperwork and site work', 4500),
  lab('lab.testing.s', 'job', 'Electrical testing with written report, small property', 1500),
  lab('lab.testing.m', 'job', 'Electrical testing with written report, medium property', 2500),
  lab('lab.testing.l', 'job', 'Electrical testing with written report, large property', 4000),
  lab('lab.alarm', 'job', 'Alarm installation and app setup', 1200),
  lab('lab.device', 'pc', 'Device installation', 350),
  lab('lab.access', 'door', 'Access control installation, per door', 1200),
  lab('lab.software', 'job', 'Attendance software setup', 2500),
  lab('lab.boom', 'lane', 'Boom barrier installation, per lane', 6000),
  lab('lab.flap', 'lane', 'Flap barrier installation, per lane', 9000),
  lab('lab.epabx', 'job', 'EPABX installation and programming', 2500),

  // ---- CCTV installation extras: the "in-between" costs a camera price alone leaves out ----
  one('cctv.power', 'Accessories', 'pc', '8536', 'Power point for recorder or camera: wire, socket and box', 650, 6, 2),
  lab('lab.power', 'pc', 'Power point wiring and fixing', 300),
  lab('lab.height', 'pc', 'High mounting with ladder or scaffold, per camera', 250),
];

/** The price list a new website starts with. */
export const SAMPLE_PRICE_ITEMS: PriceItem[] = PRICE_ITEMS.map((i) => (CONFIRMED.has(i.key) || CONFIRMED.has(`${i.key}|${i.tier}`) ? i : { ...i, check: true }));

export const SAMPLE_ESTIMATOR: EstimatorConfig = {
  rangePercent: 8,
  cableSlackPercent: 10,
  cableRun: { s: 14, m: 20, l: 28, xl: 38 },
  perFloorRun: 6,
  bitrate: { good: 1, better: 2, best: 4 },
  zones: [
    { id: 'z1', name: 'Zone 1 · Nearby', charge: 0 },
    { id: 'z2', name: 'Zone 2 · Mid distance', charge: 300 },
    { id: 'z3', name: 'Zone 3 · Far', charge: 600 },
  ],
  siteVisitFee: 0,
  pricesIncludeGst: true,
  kit: { bncPerCamera: 2, dcPerCamera: 1, rj45PerCamera: 1, boxesPerCamera: 1, spikeGuards: 1 },
  tiers: {
    good: {
      name: 'Essential',
      tagline: 'Dependable basics',
      features: {
        cctv: ['2 MP HD cameras', 'DVR recording', 'Dual light: colour at night'],
        electrical: ['FR wires', 'Standard modular switches', 'Standard MCBs and RCCB'],
        security: ['Reliable entry-level devices', 'Standard sensors and units'],
      },
    },
    better: {
      name: 'Professional',
      tagline: 'Best value',
      features: {
        cctv: ['4 MP IP cameras', 'NVR and PoE switch, one cable per camera', 'Colour night vision, built-in mic'],
        electrical: ['FRLS fire-retardant wires', 'Premium modular switches', 'Premium MCBs and RCCB'],
        security: ['Wireless sensors and HD video', 'GSM backup for alarms'],
      },
    },
    best: {
      name: 'Premium',
      tagline: 'Top of the range',
      features: {
        cctv: ['8 MP 4K IP cameras', 'Colour night vision', '4K NVR and PoE switch'],
        electrical: ['HFFR low-smoke wires', 'Designer switches', 'Top-grade protection'],
        security: ['Top-grade devices', 'App control and battery backup'],
      },
    },
  },
};

// Goa localities used for travel charges. Zones are SAMPLE values: they assume a
// central base and should be set by Sankesh to match where he works from.
const a = (name: string, taluka: string, district: Area['district'], zone: string): Area => ({ name, taluka, district, zone });

export const SAMPLE_AREAS: Area[] = [
  a('Panaji', 'Tiswadi', 'North Goa', 'z1'),
  a('Taleigao', 'Tiswadi', 'North Goa', 'z1'),
  a('Ribandar', 'Tiswadi', 'North Goa', 'z1'),
  a('Old Goa', 'Tiswadi', 'North Goa', 'z1'),
  a('Porvorim', 'Bardez', 'North Goa', 'z1'),
  a('Mapusa', 'Bardez', 'North Goa', 'z1'),
  a('Calangute', 'Bardez', 'North Goa', 'z2'),
  a('Candolim', 'Bardez', 'North Goa', 'z2'),
  a('Anjuna', 'Bardez', 'North Goa', 'z2'),
  a('Siolim', 'Bardez', 'North Goa', 'z2'),
  a('Bicholim', 'Bicholim', 'North Goa', 'z2'),
  a('Pernem', 'Pernem', 'North Goa', 'z3'),
  a('Valpoi', 'Sattari', 'North Goa', 'z3'),
  a('Ponda', 'Ponda', 'South Goa', 'z2'),
  a('Verna', 'Salcete', 'South Goa', 'z2'),
  a('Margao', 'Salcete', 'South Goa', 'z2'),
  a('Navelim', 'Salcete', 'South Goa', 'z2'),
  a('Colva', 'Salcete', 'South Goa', 'z2'),
  a('Benaulim', 'Salcete', 'South Goa', 'z2'),
  a('Vasco da Gama', 'Mormugao', 'South Goa', 'z2'),
  a('Quepem', 'Quepem', 'South Goa', 'z3'),
  a('Curchorem', 'Quepem', 'South Goa', 'z3'),
  a('Sanguem', 'Sanguem', 'South Goa', 'z3'),
  a('Dharbandora', 'Dharbandora', 'South Goa', 'z3'),
  a('Canacona', 'Canacona', 'South Goa', 'z3'),
];

export const SAMPLE_COUPONS: Coupon[] = [
  { code: 'MONSOON10', label: 'Pre-monsoon offer: 10% off', type: 'percent', value: 10, maxDiscount: 2000, active: true },
  { code: 'FESTIVE5', label: 'Festive offer: 5% off', type: 'percent', value: 5, maxDiscount: 1500, active: true },
  { code: 'WELCOME500', label: '₹500 off your first job', type: 'flat', value: 500, maxDiscount: 500, active: true },
];
