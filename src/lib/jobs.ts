import type { JobDevice, QuoteLine, ServiceId } from '@/types';
import { uid } from './utils';

export const CHECKLISTS: Record<ServiceId, string[]> = {
  cctv: [
    'Cameras mounted and aligned',
    'Cables laid and dressed neatly',
    'Recorder configured and disk formatted',
    'Recording checked on every camera',
    'Mobile app set up on the customer’s phone',
    'Passwords handed over to the customer',
    'Site cleaned up',
  ],
  electrical: [
    'Points installed and labelled',
    'Distribution board wired and labelled',
    'Earthing tested',
    'RCCB trip test done',
    'Load test on every circuit',
    'Site cleaned up',
  ],
  security: [
    'Devices installed',
    'System programmed and tested',
    'Users enrolled',
    'Customer shown how to use it',
    'Site cleaned up',
  ],
};

export function checklistFor(service: ServiceId, done = false) {
  return CHECKLISTS[service].map((label) => ({ id: uid('ck_'), label, done }));
}

const DEVICE_PREFIXES = ['cam.', 'rec.', 'dvr.', 'nvr.', 'poe.', 'hdd.', 'monitor', 'ups.', 'inv.', 'bat.', 'alarm.panel', 'vdp.', 'acc.card', 'acc.finger', 'acc.face', 'boom.unit', 'flap.unit', 'epabx.small', 'epabx.medium', 'epabx.large', 'rccb'];

function warrantyFor(key = ''): number {
  if (key.startsWith('bat.')) return 36;
  if (['cam.', 'rec.', 'dvr.', 'nvr.', 'hdd.', 'inv.'].some((p) => key.startsWith(p))) return 24;
  return 12;
}

/** Devices that get a serial number and warranty on the handover certificate. */
export function devicesFromLines(lines: QuoteLine[], serial?: (i: number, key: string) => string): JobDevice[] {
  const out: JobDevice[] = [];
  let i = 0;
  for (const l of lines) {
    if (!l.key || !DEVICE_PREFIXES.some((p) => l.key!.startsWith(p))) continue;
    const count = Math.min(Math.round(l.qty), 24);
    for (let k = 0; k < count; k++) {
      out.push({ id: uid('dv_'), name: l.name, serial: serial ? serial(i++, l.key) : '', warrantyMonths: warrantyFor(l.key) });
    }
  }
  return out;
}
