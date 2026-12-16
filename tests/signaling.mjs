import { randomUUID } from 'node:crypto'

// Deterministic replacement for discovery only. Browsers still negotiate and
// exchange all game data via actual WebRTC DataChannels between browser contexts.
export function localSignaling() {
  const sockets = new Map()
  return async (page) => {
    // Offline means no STUN/TURN either. The browser still negotiates the
    // encrypted WebRTC channel; host candidates suffice on this single machine.
    await page.addInitScript(() => {
      const Native = window.RTCPeerConnection
      window.RTCPeerConnection = class LocalPeer extends Native {
        constructor(options = {}, ...args) {
          super({ ...options, iceServers: [] }, ...args)
        }
      }
    })
    await page.route(/^https:\/\/0\.peerjs\.com\/peerjs\/id/, (route) =>
      route.fulfill({
        headers: { 'Access-Control-Allow-Origin': '*' },
        contentType: 'text/plain',
        body: randomUUID(),
      })
    )
    await page.routeWebSocket(/^wss:\/\/0\.peerjs\.com\//, (socket) => {
      const id = new URL(socket.url()).searchParams.get('id')
      const send = (value) => socket.send(JSON.stringify(value))
      if (sockets.has(id)) {
        send({ type: 'ID-TAKEN' })
        return
      }
      sockets.set(id, send)
      socket.onClose(() => {
        if (sockets.get(id) === send) sockets.delete(id)
      })
      socket.onMessage((raw) => {
        const msg = JSON.parse(raw.toString())
        if (!['OFFER', 'ANSWER', 'CANDIDATE', 'LEAVE'].includes(msg.type)) return
        const to = sockets.get(msg.dst)
        if (to) to({ ...msg, src: id })
        else if (msg.type === 'OFFER') send({ type: 'EXPIRE', src: msg.dst, dst: id })
      })
      send({ type: 'OPEN' })
    })
  }
}
