// One switch for the preview build. While no backend URL is configured, the app runs on the
// local sample data and shows preview hints (the top banner, "Demo data" badge, notes on what
// would be sent). Set VITE_API_URL when the backend is live and these hints disappear.
export const API_URL: string = import.meta.env.VITE_API_URL ?? '';
export const PREVIEW = !API_URL;
