// Default photography (free Pexels licence, see public/photos/CREDITS.md). The files are served
// from /photos/ at fixed addresses, so content saved in the database can point at them.
// Every place these appear can be replaced with the owner's own photos from the admin panel.
const photo = (name: string) => `/photos/${name}.webp`;

export const PHOTOS = {
  heroVilla: photo('hero-villa'),
  villaEntrance: photo('villa-entrance'),
  houseDusk: photo('house-dusk'),
  cctvFacade: photo('cctv-facade'),
  cctvDome: photo('cctv-dome'),
  cctvBullet: photo('cctv-bullet'),
  electrician: photo('electrician'),
  technician: photo('technician'),
  fingerprint: photo('fingerprint'),
  intercom: photo('intercom'),
  livingWarm: photo('living-warm'),
  livingMinimal: photo('living-minimal'),
  lampGlow: photo('lamp-glow'),
} as const;

const team = (name: string) => `/photos/team/${name}.webp`;

/** Sankesh at work, sent by him on 27 Dec 2026. Also used on the home page and in the package builder. */
export const WORK = {
  installCamera: team('install-camera'),
  mountCeiling: team('mount-ceiling'),
  cableRoofline: team('cable-roofline'),
  setupRecorder: team('setup-recorder'),
  pullWiring: team('pull-wiring'),
} as const;

/**
 * The first one is the portrait on the About page and all of them fill its gallery. More photos can
 * go into public/photos/team/ and this list, or be uploaded in Admin → Photo library.
 */
export const TEAM_PHOTOS: string[] = [WORK.installCamera, WORK.setupRecorder, WORK.mountCeiling, WORK.cableRoofline, WORK.pullWiring];
