// Reports which outbound mail ports this app can reach.
// It opens a TCP connection to fixed hosts and closes it. It sends no mail.
const http = require('node:http');
const net = require('node:net');

const TARGETS = [
  ['gmail-smtp-in.l.google.com', 25],
  ['smtp.gmail.com', 465],
  ['smtp.gmail.com', 587],
];
const TIMEOUT_MS = 8000;
const CACHE_MS = 60_000;

function check([host, port]) {
  return new Promise((resolve) => {
    const started = Date.now();
    const socket = net.connect({ host, port, family: 4 });
    const done = (result) => {
      socket.destroy();
      resolve({ host, port, result, ms: Date.now() - started });
    };
    socket.setTimeout(TIMEOUT_MS, () => done('timeout'));
    socket.once('connect', () => done('connected'));
    socket.once('error', (error) => done(error.code || 'error'));
  });
}

let last;
function results() {
  if (!last || Date.now() - last.at > CACHE_MS) {
    last = { at: Date.now(), checks: Promise.all(TARGETS.map(check)) };
  }
  return last;
}

http.createServer(async (request, response) => {
  if (request.url !== '/check') {
    response.end('Open /check to test the outbound mail ports.\n');
    return;
  }
  const { at, checks } = results();
  const body = { checkedAt: new Date(at).toISOString(), checks: await checks };
  response.setHeader('Content-Type', 'application/json');
  response.end(`${JSON.stringify(body, null, 2)}\n`);
}).listen(process.env.PORT || 3000, '0.0.0.0');
