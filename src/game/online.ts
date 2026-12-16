import { Peer, type DataConnection } from 'peerjs'
import { incoming, outgoing, packet, restore } from './codec'
import { legal, other, type Move, type Side } from './rules'
import { tail, type Line } from './match'
export type Offer = 'undo' | 'draw' | 'rematch'
export const offerNames = { undo: '悔棋', draw: '求和', rematch: '再来一局' }
export interface RoomEvents {
  read: () => { line: Line; custom: boolean }
  sync: (l: Line, custom: boolean, role: Side) => void
  move: (m: Move) => void
  status: (s: string, connected: boolean) => void
  notify: (s: string) => void
  ask: (kind: Offer, respond: (ok: boolean) => void) => void
  closePrompt: () => void
  undo: () => void
  draw: () => void
  reset: () => void
  resign: (side: Side) => void
  pending: (kind: Offer | null) => void
}
const relay = ['https://chinesechessapi.flowermuyi.me', 'https://chinesechessapi.pinemuyi.workers.dev']
async function ice(signal: AbortSignal) {
  // The original relay permits the public site's origin. A loopback client
  // negotiates with PeerJS's standard ICE servers without making a rejected request.
  if (['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)) return
  for (const path of ['/api/ice', ''])
    for (const origin of relay) {
      if (signal.aborted) break
      try {
        const res = await fetch(origin + path, {
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
          signal: AbortSignal.any([signal, AbortSignal.timeout(3200)]),
        })
        if (!res.ok) continue
        const json = await res.json(),
          arr = Array.isArray(json) ? json : json.iceServers
        if (Array.isArray(arr) && arr.length) return arr as RTCIceServer[]
      } catch {
        /* The second relay and public STUN remain available. */
      }
    }
  return undefined
}
export function code6() {
  return [...crypto.getRandomValues(new Uint8Array(6))]
    .map((b) => (b % 36).toString(36))
    .join('')
    .toUpperCase()
}
export class Room {
  host: boolean
  role: Side
  code: string
  events: RoomEvents
  peer?: Peer
  channel?: DataConnection
  private abort = new AbortController()
  private pending: Offer | null = null
  private responding = false
  private timer?: ReturnType<typeof setTimeout>
  private watchdog?: ReturnType<typeof setTimeout>
  private again?: ReturnType<typeof setTimeout>
  private generation = 0
  ready = false
  constructor(events: RoomEvents, role: Side, code?: string) {
    this.events = events
    this.host = !code
    this.code = code ?? code6()
    this.role = role
  }
  private state(s: string, connected = false) {
    this.ready = connected
    this.events.status(s, connected)
  }
  async connect(attempt = 0) {
    if (this.ready || this.abort.signal.aborted) return
    const id = ++this.generation
    clearTimeout(this.watchdog)
    clearTimeout(this.again)
    this.channel = undefined
    this.peer?.destroy()
    this.peer = undefined
    const current = () => id === this.generation && !this.abort.signal.aborted
    this.state('正在获取联机节点…')
    const iceServers = await ice(this.abort.signal)
    if (!current()) return
    const handle = 'xq3d-room-' + this.code
    this.state(this.host ? '正在创建房间…' : '正在进入房间…')
    const opts = iceServers ? { config: { iceServers }, debug: 0 } : { debug: 0 }
    const peer = (this.peer = new Peer(this.host ? handle : 'xq3d-guest-' + crypto.randomUUID(), opts))
    let stopped = false,
      scheduled = false
    const retry = () => {
      if (!current() || this.ready || stopped || scheduled) return
      clearTimeout(this.watchdog)
      if (attempt >= 3) {
        this.state('暂时无法连接，请稍后重试')
        return
      }
      scheduled = true
      this.state('信令中断，正在重连 ' + (attempt + 1) + ' / 3')
      this.again = setTimeout(
        () => {
          if (current() && !this.ready) void this.connect(attempt + 1)
        },
        800 * 2 ** attempt
      )
    }
    this.watchdog = setTimeout(() => {
      if (!this.ready && current()) this.state('连接超时，可点击重试')
    }, 21000)
    peer.on('open', () => {
      if (!current() || this.ready || this.channel) return
      scheduled = false
      clearTimeout(this.again)
      attempt = 0
      if (this.host) {
        clearTimeout(this.watchdog)
        this.state('等候好友加入')
      } else this.attach(peer.connect(handle, { serialization: 'json', reliable: true }))
    })
    peer.on('connection', (c) => {
      if (!current() || !this.host || this.channel) {
        c.on('open', () => c.close())
        return
      }
      this.attach(c)
    })
    peer.on('error', (e) => {
      if (!current() || this.ready) return
      if (['network', 'socket-error', 'socket-closed', 'server-error', 'disconnected'].includes(e.type)) {
        retry()
        return
      }
      stopped = true
      clearTimeout(this.again)
      const text =
        e.type === 'peer-unavailable'
          ? '找不到房间，请核对房号'
          : e.type === 'unavailable-id'
            ? '房号已占用，请重新创建'
            : '联机服务暂时不可用，请退出后重试'
      clearTimeout(this.watchdog)
      this.state(text)
    })
    peer.on('disconnected', retry)
  }
  attach(conn: DataConnection) {
    this.channel = conn
    const current = () => this.channel === conn && !this.abort.signal.aborted
    const lost = () => {
      if (!current()) return
      this.channel = undefined
      this.clear()
      this.state(this.host ? '对方已断线，等待重连' : '房主已断线，请重连')
      if (this.host && !this.peer?.open) void this.connect()
    }
    conn.on('close', lost)
    conn.on('error', lost)
    conn.on('open', () => {
      if (current() && !this.host) this.send('guest_ready', { protocol: 2 })
    })
    conn.on('data', (data) => {
      if (current() && data && typeof data === 'object') this.receive(data)
    })
  }
  private send(type: string, rest: object = {}) {
    if (this.channel?.open) this.channel.send({ type, ...rest })
  }
  private publish(init = false, rematch = false) {
    const { line, custom } = this.events.read()
    this.send(init ? 'host_init' : 'sync_board', {
      protocol: 2,
      hostRole: this.role === 'b' ? 'black' : 'red',
      rematch,
      isPlayAgain: rematch,
      state: packet(line, custom),
    })
  }
  private clear() {
    this.pending = null
    this.events.pending(null)
    clearTimeout(this.timer)
    if (this.responding) this.events.closePrompt()
    this.responding = false
  }
  play(m: Move) {
    this.send('move', outgoing(tail(this.events.read().line).pos, m))
  }
  request(kind: Offer) {
    if (this.pending || this.responding || !this.ready) return
    this.pending = kind
    this.events.pending(kind)
    this.send(kind + '_request', { isPlayAgain: !!tail(this.events.read().line).end })
    this.timer = setTimeout(() => {
      this.clear()
      this.events.notify('请求未获回应，已取消')
      this.send('withdraw', { kind })
    }, 30000)
  }
  resign() {
    if (!this.ready) return
    this.clear()
    this.send('resign', { side: this.role === 'r' ? 'red' : 'black' })
    this.events.resign(this.role)
  }
  private agreed(kind: Offer) {
    this.clear()
    if (kind === 'undo') this.events.undo()
    if (kind === 'draw') this.events.draw()
    if (kind === 'rematch' && this.host) {
      this.events.reset()
      this.publish(false, true)
    }
  }
  private resync() {
    if (this.host) this.publish()
    else this.send('request_sync')
  }
  private receive(data: any) {
    const e = this.events,
      type = data.type
    if (typeof type !== 'string') return
    if (
      type === 'protocol_mismatch' ||
      (['host_init', 'guest_ready', 'sync_board'].includes(type) && data.protocol !== 2)
    ) {
      if (type !== 'protocol_mismatch') this.send('protocol_mismatch')
      this.state('版本不兼容，请双方刷新后重试')
      return
    }
    if (type === 'guest_ready' && this.host) {
      this.publish(true)
      this.state('好友已连接', true)
      return
    }
    if ((type === 'host_init' || type === 'sync_board') && !this.host) {
      try {
        const line = restore(data.state)
        if (type === 'host_init') this.role = data.hostRole === 'black' ? 'r' : 'b'
        this.clear()
        clearTimeout(this.watchdog)
        e.sync(line, !!data.state.isCustom, this.role)
        this.state('好友已连接', true)
      } catch {
        this.state('棋盘校验未通过，请退出并重新加入')
      }
      return
    }
    if (!this.ready) return
    if (type === 'request_sync' && this.host) {
      this.publish()
      return
    }
    const l = e.read().line,
      current = tail(l)
    if (type === 'move') {
      try {
        const m = incoming(current.pos, data)
        if (current.end || this.role === current.pos.turn || !legal(current.pos, m)) throw Error()
        this.clear()
        e.move(m)
      } catch {
        this.resync()
      }
    }
    if (type === 'resign' && !current.end) {
      this.clear()
      e.resign(other(this.role))
      return
    }
    if (type === 'withdraw' && this.responding) this.clear()
    const match = /^(undo|draw|rematch)_(request|accept|reject)$/.exec(
      type === 'online_play_again' ? 'rematch_request' : type
    )
    if (!match) return
    const kind = match[1] as Offer
    if (match[2] === 'request') {
      if (
        this.pending ||
        this.responding ||
        (kind === 'undo' && l.length < 2) ||
        (kind === 'draw' && current.end)
      ) {
        this.send(kind + '_reject')
        return
      }
      this.responding = true
      e.ask(kind, (accept) => {
        if (!this.responding) return
        this.responding = false
        if (!accept) {
          this.send(kind + '_reject')
          return
        }
        if (!(this.host && kind === 'rematch')) this.send(kind + '_accept', { isPlayAgain: !!current.end })
        this.agreed(kind)
      })
    } else if (this.pending === kind) {
      if (match[2] === 'accept') this.agreed(kind)
      else {
        this.clear()
        e.notify('对方拒绝了' + offerNames[kind])
      }
    } else if (match[2] === 'accept') this.resync()
  }
  close() {
    this.abort.abort()
    clearTimeout(this.watchdog)
    clearTimeout(this.again)
    this.clear()
    this.ready = false
    this.channel?.close()
    this.peer?.destroy()
  }
}
