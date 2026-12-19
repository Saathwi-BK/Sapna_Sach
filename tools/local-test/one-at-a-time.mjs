// PGlite is a single database session. Its socket server queues single protocol messages, so when
// several servers talk at once their Parse/Bind/Execute messages can interleave and fail
// ("bind message supplies 3 parameters…"). This small proxy lets one connection talk at a time:
// a connection holds the turn from its first message until the database says it is ready again
// (ReadyForQuery 'Z'). Real PostgreSQL does not need this.
import net from 'node:net';

const HOLD_LIMIT_MS = 5000; // never let one stuck connection block everyone for longer

export function startOneAtATime({ listenPort, targetPort, host = '127.0.0.1' }) {
  let owner = null; // connection that has the turn
  let since = 0;
  const waiting = []; // connections waiting for the turn
  const events = []; // debug only
  let nextId = 1;
  const ev = (e) => { if (process.env.DB_PROXY_DEBUG) { events.push(e); if (events.length > 25) events.shift(); } };

  const grant = () => {
    if (owner && Date.now() - since < HOLD_LIMIT_MS) return;
    if (owner && process.env.DB_PROXY_DEBUG) console.log('[db proxy] turn timed out for #' + owner.id + '\n  ' + events.join('\n  '));
    owner = null;
    while (waiting.length) {
      const next = waiting.shift();
      if (next.closed || !next.pending.length) continue;
      owner = next;
      since = Date.now();
      ev(`grant #${next.id} sends ${next.pending.map((c) => c.subarray(0, 50).toString('latin1').replace(/[^\x20-\x7e]/g, '.')).join('|')}`);
      for (const chunk of next.pending.splice(0)) next.up.write(chunk);
      return;
    }
  };
  const release = (conn) => {
    if (owner !== conn) return;
    owner = null;
    grant();
  };
  setInterval(grant, 500).unref(); // safety net for HOLD_LIMIT_MS

  const server = net.createServer((client) => {
    const up = net.connect(targetPort, host);
    const conn = { up, pending: [], closed: false, buf: Buffer.alloc(0), started: false, id: nextId++, cbuf: Buffer.alloc(0), cstarted: false, expect: 0 };
    // Count the ReadyForQuery answers the client is waiting for: one per Query ('Q') or Sync ('S'),
    // plus one for the startup message.
    const countClient = (chunk) => {
      conn.cbuf = Buffer.concat([conn.cbuf, chunk]);
      let off = 0;
      while (conn.cbuf.length - off >= 5) {
        if (!conn.cstarted) {
          const len = conn.cbuf.readUInt32BE(off);
          if (conn.cbuf.length - off < len) break;
          const code = conn.cbuf.readUInt32BE(off + 4);
          if (code === 196608) { conn.cstarted = true; conn.expect += 1; } // StartupMessage v3
          else if (code === 80877103 || code === 80877104) conn.sslByte = true; // answered by one byte
          off += len; // SSLRequest / GSSENCRequest / CancelRequest: no ReadyForQuery
          continue;
        }
        const type = conn.cbuf[off];
        const len = conn.cbuf.readUInt32BE(off + 1);
        if (conn.cbuf.length - off < 1 + len) break;
        if (type === 0x51 || type === 0x53) conn.expect += 1;
        off += 1 + len;
      }
      conn.cbuf = conn.cbuf.subarray(off);
    };

    client.on('data', (chunk) => {
      countClient(chunk);
      conn.lastSent = chunk.subarray(0, 60).toString('latin1').replace(/[^\x20-\x7e]/g, '.');
      if (owner === conn) {
        ev(`#${conn.id} (owner) sends ${conn.lastSent}`);
        return void up.write(chunk);
      }
      conn.pending.push(chunk);
      if (!waiting.includes(conn)) waiting.push(conn);
      grant();
    });

    up.on('data', (chunk) => {
      client.write(chunk);
      // Find ReadyForQuery ('Z', length 5, status byte) in the server's message stream.
      conn.buf = Buffer.concat([conn.buf, chunk]);
      let off = 0;
      // A single 'N' (or 'S'/'G') byte answers an SSL or GSS encryption request.
      if (conn.sslByte && conn.buf.length > 0) {
        conn.sslByte = false;
        off = 1;
      }
      while (conn.buf.length - off >= 5) {
        const type = conn.buf[off];
        const len = conn.buf.readUInt32BE(off + 1);
        if (conn.buf.length - off < 1 + len) break;
        if (type === 0x5a) {
          conn.started = true;
          conn.expect = Math.max(0, conn.expect - 1);
          // Hand over only when every answer is in and no transaction is open ('I' = idle);
          // handing over mid-transaction makes the database wait for a COMMIT that cannot come.
          ev(`#${conn.id} got Z${String.fromCharCode(conn.buf[off + 5])} expect=${conn.expect} owner=#${owner?.id}`);
          if (conn.expect === 0 && conn.buf[off + 5] === 0x49) release(conn);
          else since = Date.now();
        }
        off += 1 + len;
      }
      conn.buf = conn.buf.subarray(off);
    });

    const close = () => {
      if (conn.closed) return;
      conn.closed = true;
      client.destroy();
      up.destroy();
      release(conn);
    };
    client.on('close', close);
    client.on('error', close);
    up.on('close', close);
    up.on('error', close);
  });

  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(listenPort, host, () => resolve(server));
  });
}
