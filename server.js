// Reports which outbound mail ports this app can reach.
// It opens a TCP connection to fixed hosts and closes it. It sends no mail.
const http = require('node:http');
const https = require('node:https');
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

// Uploads 9 blocks of 10 MB of zeros to Cloudflare's public speed test and
// times each one. It runs at most once every five minutes.
const BLOCK = Buffer.alloc(10_000_000);
const SEND_CACHE_MS = 300_000;

function upload() {
  return new Promise((resolve) => {
    const started = Date.now();
    const request = https.request({
      method: 'POST', host: 'speed.cloudflare.com', path: '/__up', family: 4,
      headers: { 'Content-Length': BLOCK.length, 'Content-Type': 'application/octet-stream' },
    }, (response) => {
      response.resume();
      response.once('end', () => {
        const ms = Date.now() - started;
        resolve({ status: response.statusCode, ms, mbitPerSecond: Math.round((BLOCK.length * 8) / ms / 1000) });
      });
    });
    request.once('error', (error) => resolve({ error: error.code || 'error', ms: Date.now() - started }));
    request.end(BLOCK);
  });
}

let sent;
async function send() {
  const blocks = [];
  for (let i = 0; i < 9; i += 1) blocks.push(await upload());
  return blocks;
}

http.createServer(async (request, response) => {
  if (request.url === '/send') {
    if (!sent || Date.now() - sent.at > SEND_CACHE_MS) sent = { at: Date.now(), blocks: send() };
    const body = { startedAt: new Date(sent.at).toISOString(), blocks: await sent.blocks };
    response.setHeader('Content-Type', 'application/json');
    response.end(`${JSON.stringify(body)}\n`);
    return;
  }
  if (request.url !== '/check') {
    response.end('Open /check to test the outbound mail ports.\n');
    return;
  }
  const { at, checks } = results();
  const body = { checkedAt: new Date(at).toISOString(), checks: await checks };
  response.setHeader('Content-Type', 'application/json');
  response.end(`${JSON.stringify(body, null, 2)}\n`);
}).listen(process.env.PORT || 3000, '0.0.0.0');
