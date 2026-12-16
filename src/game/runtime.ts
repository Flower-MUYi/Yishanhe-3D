// Keep every static resource relative to the app, including GitHub Pages project paths.
// The UCI bridge only exists on the local game server, never on a public web host.
export const staticSite =
  import.meta.env?.VITE_STATIC_SITE === '1' ||
  (typeof location !== 'undefined' && !['localhost', '127.0.0.1', '[::1]'].includes(location.hostname))

export function publicAsset(path: string) {
  return './' + path
}
