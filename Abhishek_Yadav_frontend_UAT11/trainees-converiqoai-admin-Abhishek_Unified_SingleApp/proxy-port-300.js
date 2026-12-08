/* eslint-disable @typescript-eslint/no-require-imports */
const http = require('http');

const TARGET_PORT = 3000;
const PROXY_PORT = 300;

process.on('uncaughtException', (err) => {
  // Gracefully ignore client connection resets/aborts
  if (err.code === 'ECONNABORTED' || err.code === 'ECONNRESET' || err.code === 'EPIPE') {
    return;
  }
  console.error('[Proxy Uncaught Error]:', err);
});

const server = http.createServer((clientReq, clientRes) => {
  const options = {
    hostname: '127.0.0.1',
    port: TARGET_PORT,
    path: clientReq.url,
    method: clientReq.method,
    headers: {
      ...clientReq.headers,
      host: `localhost:${TARGET_PORT}`,
      'x-forwarded-host': clientReq.headers.host || `localhost:${PROXY_PORT}`,
      'x-forwarded-proto': 'http',
    },
  };

  const proxyReq = http.request(options, (proxyRes) => {
    clientRes.writeHead(proxyRes.statusCode, proxyRes.headers);
    proxyRes.pipe(clientRes, { end: true });
  });

  proxyReq.on('error', (err) => {
    if (!clientRes.headersSent) {
      clientRes.writeHead(502, { 'Content-Type': 'text/html' });
      clientRes.end(`<h3>Proxy Error: Dev server on port ${TARGET_PORT} unreachable (${err.message})</h3>`);
    }
  });

  clientReq.on('error', () => {});
  clientRes.on('error', () => {});

  clientReq.pipe(proxyReq, { end: true });
});

// WebSocket tunneling for Next.js Fast Refresh (HMR)
server.on('upgrade', (req, socket, head) => {
  socket.on('error', () => {});

  const proxyReq = http.request({
    hostname: '127.0.0.1',
    port: TARGET_PORT,
    path: req.url,
    method: req.method,
    headers: {
      ...req.headers,
      host: `localhost:${TARGET_PORT}`,
    },
  });

  proxyReq.on('upgrade', (res, proxySocket, proxyHead) => {
    proxySocket.on('error', () => {
      try { socket.destroy(); } catch {}
    });

    let rawHeaders = 'HTTP/1.1 101 Switching Protocols\r\n';
    for (const [key, value] of Object.entries(res.headers)) {
      rawHeaders += `${key}: ${value}\r\n`;
    }
    rawHeaders += '\r\n';

    try {
      socket.write(rawHeaders);
      if (proxyHead && proxyHead.length) {
        socket.write(proxyHead);
      }
      if (head && head.length) {
        proxySocket.write(head);
      }
      proxySocket.pipe(socket);
      socket.pipe(proxySocket);
    } catch {}
  });

  proxyReq.on('error', () => {
    try { socket.destroy(); } catch {}
  });

  proxyReq.end();
});

// Dual-stack IPv4 + IPv6 binding for Windows Edge/Chrome localhost compatibility
server.listen({ host: '::', port: PROXY_PORT, ipv6Only: false }, () => {
  console.log(`[Converiqo Dual-Stack Proxy] Listening on http://localhost:${PROXY_PORT} (IPv4+IPv6) -> http://localhost:${TARGET_PORT}`);
});
