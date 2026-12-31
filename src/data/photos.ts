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

/** What he is doing in each photo, for the home page while there are no finished jobs to show. */
export const ON_THE_JOB: { src: string; caption: string }[] = [
  { src: WORK.installCamera, caption: 'Fixing a camera under the porch' },
  { src: WORK.cableRoofline, caption: 'Running the cable along the roofline' },
  { src: WORK.setupRecorder, caption: 'Setting up inside a new interior' },
  { src: WORK.pullWiring, caption: 'Pulling new wiring through the walls' },
  { src: WORK.mountCeiling, caption: 'Fitting a mount on the ceiling' },
];

/** How wide each original is. Next to it are 480, 800 and 1200 px versions, for smaller screens. */
const WIDTHS: Record<string, number> = {
  'cctv-bullet': 1600, 'cctv-dome': 1600, 'cctv-facade': 1600, electrician: 1800, fingerprint: 1400, 'hero-villa': 1500, 'house-dusk': 2200, intercom: 1400, 'lamp-glow': 1400,
  'living-minimal': 1600, 'living-warm': 1800, technician: 1600, 'villa-entrance': 2200,
  'team/cable-roofline': 910, 'team/install-camera': 1091, 'team/mount-ceiling': 1096, 'team/pull-wiring': 1086, 'team/setup-recorder': 1100,
};

/** The versions of a photo a browser can choose from: our own files, or Cloudinary's resizing for uploads. */
export function srcSetOf(url: string): string | undefined {
  const own = /^\/photos\/(.+)\.webp$/.exec(url)?.[1];
  if (own && WIDTHS[own]) {
    const small = [480, 800, 1200].filter((w) => w < WIDTHS[own]).map((w) => `/photos/${own}-${w}.webp ${w}w`);
    return [...small, `${url} ${WIDTHS[own]}w`].join(', ');
  }
  const cloud = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/.+)$/.exec(url);
  return cloud ? [480, 800, 1200, 1800].map((w) => `${cloud[1]}f_auto,q_auto,c_limit,w_${w}/${cloud[2]} ${w}w`).join(', ') : undefined;
}

/**
 * The first one is the portrait on the About page and all of them fill its gallery. More photos can
 * go into public/photos/team/ and this list, or be uploaded in Admin → Photo library.
 */
export const TEAM_PHOTOS: string[] = [WORK.installCamera, WORK.setupRecorder, WORK.mountCeiling, WORK.cableRoofline, WORK.pullWiring];
