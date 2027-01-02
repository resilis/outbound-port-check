// Temporary rehearsal app: counts and checksums rows, and notes each write.
const http = require('http'), { Pool } = require('pg'), boot = new Date().toISOString();
const pool = process.env.DATABASE_URL && new Pool({ connectionString: process.env.DATABASE_URL, max: 3, connectionTimeoutMillis: 4000 });
if (pool) pool.on('error', () => {});
const say = (a, c, o) => { a.writeHead(c, { 'content-type': 'application/json' }); a.end(JSON.stringify(o) + '\n'); };
// The other app of the environment, by its private name.
const peer = async () => { if (!process.env.PEER_URL) return 'none'; try { const x = await fetch(process.env.PEER_URL, { signal: AbortSignal.timeout(3000) }); await x.text(); if (x.status !== 200) throw { code: 'PEER_' + x.status }; return 'ok'; } catch (e) { throw { code: 'PEER_' + String(e.code || e.cause?.code || e.name).replace('PEER_', '') }; } };
http.createServer(async (q, a) => {
  try {
    if (q.url === '/') return say(a, 200, { ok: true, boot });
    if (!pool) return say(a, 404, { error: 'no database' });
    if (q.url === '/seed') {
      await pool.query('create table if not exists big as select g id, md5(g::text) v from generate_series(1,300000) g');
      await pool.query('create table if not exists notes (id bigserial primary key, at timestamptz default now())');
      return say(a, 200, { seeded: true });
    }
    if (q.url === '/note') { await peer(); return say(a, 200, (await pool.query('insert into notes default values returning id, at')).rows[0]); }
    if (q.url === '/sum') return say(a, 200, (await pool.query("select (select count(*) from big)::int big, (select md5(string_agg(v,'' order by id)) from big) sum, (select count(*) from notes)::int notes, (select max(id) from notes)::int last")).rows[0]);
    say(a, 404, { error: 'unknown' });
  } catch (e) { say(a, 503, { error: e.code || e.name }); }
}).listen(process.env.PORT || 8080);
