import { createRelayHost, connectRelayGuest } from './relay.mjs';
const NS = 'parking-party-v1';
export const nonce = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
export async function seatId(secret) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return Array.from(new Uint8Array(hash, 0, 10), (b) => b.toString(16).padStart(2, '0')).join('');
}
let loading;
function peerLibrary() {
  if (window.Peer) return Promise.resolve(window.Peer);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const tag = document.createElement('script');
    tag.src = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js';
    tag.integrity =
      'sha512-XEKeWX+mI3Ov+tg2evDlVQFzVOIp4T8J3cNcCEPaEUGpxJV3eZaN8rHuvnFPvQpGJBHPmrozJDMpm2xcDvtmyQ==';
    tag.crossOrigin = 'anonymous';
    tag.onload = () => resolve(window.Peer);
    tag.onerror = () => {
      loading = null;
      reject(Error('直連套件無法載入'));
    };
    document.head.append(tag);
  });
  return loading;
}
const valid = (data) => {
  try {
    return data && typeof data === 'object' && JSON.stringify(data).length < 18000;
  } catch {
    return false;
  }
};
function send(conn, payload) {
  try {
    if (!conn?.open) return false;
    if ((payload.type === 'keys' || payload.type === 'state') && conn.dataChannel?.bufferedAmount > 24000)
      return false;
    return conn.send(payload) !== false;
  } catch {
    return false;
  }
}
// The same protocol works over local tabs, direct WebRTC, or an encrypted WebSocket relay.
export class Wire {
  constructor(code, host, hooks) {
    this.code = code;
    this.host = host;
    this.h = hooks;
    this.links = new Set();
    this.local = new Map();
    this.tag = nonce();
    this.last = performance.now();
    if ('BroadcastChannel' in window) {
      this.channel = new BroadcastChannel(NS + '-' + code);
      this.channel.onmessage = (e) => this.localPacket(e.data);
      if (!host) this.channel.postMessage({ from: this.tag, discover: true });
    }
    if (host) this.remote();
    else
      this.timer = setTimeout(() => {
        if (!this.pipe) this.remote();
      }, 240);
  }
  localPacket(p) {
    if (this.closed || !p || p.from === this.tag) return;
    if (p.discover && this.host) {
      this.channel.postMessage({ from: this.tag, to: p.from, answer: true });
      return;
    }
    if (p.to !== this.tag) return;
    let conn = this.local.get(p.from);
    if (!conn) {
      if (!this.host && (!p.answer || this.pipe)) return;
      const handlers = {};
      conn = {
        open: true,
        kind: '同機分頁',
        on: (k, f) => {
          handlers[k] = f;
        },
        send: (data) => this.channel?.postMessage({ from: this.tag, to: p.from, data }),
        close: () => {
          if (conn.open) {
            conn.open = false;
            this.local.delete(p.from);
            handlers.close?.();
          }
        },
      };
      this.local.set(p.from, conn);
      if (this.host) this.bind(conn);
      else this.accept(conn);
    }
    if (p.data) this.receive(conn, p.data);
  }
  remote() {
    if (this.closed) return;
    const id = NS + '-' + this.code;
    peerLibrary()
      .then((Peer) => {
        if (this.closed || this.pipe) return;
        const peer = (this.peer = this.host ? new Peer(id, { debug: 0 }) : new Peer({ debug: 0 }));
        peer.on('open', () => {
          if (this.closed || this.pipe) return;
          if (this.host) this.h.ready('直連');
          else {
            const conn = peer.connect(id, { reliable: true, serialization: 'json' });
            conn.on('open', () => this.accept(conn));
            conn.on('error', () => conn.close());
          }
        });
        peer.on('connection', (conn) => {
          if (!this.host) {
            conn.close();
            return;
          }
          conn.on('open', () => this.bind(conn));
          conn.on('error', () => conn.close());
        });
        peer.on('disconnected', () => {
          if (!this.closed && this.host && !peer.destroyed) {
            try {
              peer.reconnect();
            } catch {}
          }
        });
        peer.on('error', (e) => {
          if (this.host && !this.closed && e.type === 'unavailable-id') this.h.conflict?.();
        });
      })
      .catch(() => {});
    if (this.host) {
      createRelayHost(
        this.code,
        (c) => this.bind(c),
        () => {
          if (!this.closed) this.h.ready('中繼');
        },
        NS
      )
        .then((r) => {
          if (this.closed) r.close();
          else this.relay = r;
        })
        .catch(() => {});
    } else {
      this.fallback = setTimeout(() => {
        if (this.closed || this.pipe) return;
        let relay;
        connectRelayGuest(this.code, { onMessage: (msg) => this.receive(relay, msg) }, NS)
          .then((c) => {
            relay = c;
            c.kind = '加密中繼';
            this.accept(c, true);
          })
          .catch(() => {});
      }, 1100);
    }
  }
  bind(conn, relayGuest = false) {
    if (this.closed || this.links.size >= 12) {
      conn.close();
      return;
    }
    this.links.add(conn);
    conn.seen = performance.now();
    if (!relayGuest) conn.on('data', (msg) => this.receive(conn, msg));
    conn.on('close', () => {
      if (!this.links.delete(conn) || this.closed) return;
      if (conn === this.pipe) this.pipe = null;
      this.h.dropped(conn);
    });
    conn.on('error', () => conn.close());
  }
  accept(conn, relay = false) {
    if (this.closed || this.pipe) {
      conn.close();
      return;
    }
    this.pipe = conn;
    this.bind(conn, relay);
    this.h.open(conn.kind || '直連');
  }
  receive(conn, msg) {
    if (!conn || this.closed || !this.links.has(conn) || !valid(msg)) return;
    const now = performance.now();
    if (!conn.since || now - conn.since >= 1000) {
      conn.since = now;
      conn.count = 0;
    }
    if (++conn.count > 96) return;
    this.last = conn.seen = now;
    this.h.packet(msg, conn);
  }
  send(msg, conn = this.pipe) {
    return send(conn, msg);
  }
  broadcast(msg) {
    for (const c of this.links) if (c.id) send(c, msg);
  }
  close() {
    this.closed = true;
    clearTimeout(this.timer);
    clearTimeout(this.fallback);
    for (const conn of this.links) {
      try {
        conn.close();
      } catch {}
    }
    this.links.clear();
    this.channel?.close();
    this.peer?.destroy();
    this.relay?.close();
  }
}
