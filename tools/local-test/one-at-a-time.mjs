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

  const grant = () => {
    if (owner && Date.now() - since < HOLD_LIMIT_MS) return;
    owner = null;
    while (waiting.length) {
      const next = waiting.shift();
      if (next.closed || !next.pending.length) continue;
      owner = next;
      since = Date.now();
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
    const conn = { up, pending: [], closed: false, buf: Buffer.alloc(0), started: false };

    client.on('data', (chunk) => {
      if (owner === conn) return void up.write(chunk);
      conn.pending.push(chunk);
      if (!waiting.includes(conn)) waiting.push(conn);
      grant();
    });

    up.on('data', (chunk) => {
      client.write(chunk);
      // Find ReadyForQuery ('Z', length 5, status byte) in the server's message stream.
      conn.buf = Buffer.concat([conn.buf, chunk]);
      let off = 0;
      while (conn.buf.length - off >= 5) {
        // A single 'N'/'S' byte answers an SSL request before startup.
        if (!conn.started && (conn.buf[off] === 0x4e || conn.buf[off] === 0x53) && conn.buf.length - off === 1) {
          off += 1;
          break;
        }
        const type = conn.buf[off];
        const len = conn.buf.readUInt32BE(off + 1);
        if (conn.buf.length - off < 1 + len) break;
        if (type === 0x5a) {
          conn.started = true;
          // The answer is complete, so another connection may take a full turn now. PGlite is one
          // session anyway, so this matches its behaviour without the proxy, minus the mix-ups.
          release(conn);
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
