// Temporary rehearsal app with a disk: a large file with a known checksum, and one synced line per call of /note.
const http = require('http'), fs = require('fs'), c = require('crypto'), boot = new Date().toISOString();
const big = '/data/big.bin', notes = '/data/notes.txt';
const sha = () => c.createHash('sha256').update(fs.readFileSync(big)).digest('hex').slice(0, 24);
const lines = () => fs.existsSync(notes) ? fs.readFileSync(notes, 'utf8').trim().split('\n') : [];
if (!fs.existsSync(big)) { fs.writeFileSync(big + '.new', c.randomBytes(64 << 20), { flush: true }); fs.renameSync(big + '.new', big); }
let n = lines().length;
http.createServer((q, a) => {
  let code = 200, o;
  try {
    if (q.url === '/') o = { ok: true, boot };
    else if (q.url === '/note') { n++; const at = new Date().toISOString(); fs.writeFileSync(notes, `${n} ${at}\n`, { flag: 'a', flush: true }); o = { id: String(n), at }; }
    else if (q.url === '/sum') { const l = lines(); o = { sha: sha(), lines: l.length, last: l[l.length - 1] }; }
    else { code = 404; o = { error: 'unknown' }; }
  } catch (e) { code = 503; o = { error: e.code || e.name }; }
  a.writeHead(code, { 'content-type': 'application/json' }); a.end(JSON.stringify(o) + '\n');
}).listen(process.env.PORT || 8080);
