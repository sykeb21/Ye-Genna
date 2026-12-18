// Minimal zero-dependency Turso (libSQL) client over the HTTP "pipeline" API.
// Used only to keep a durable copy of the data: the app reads/writes a local SQLite file
// (fast, synchronous) and mirrors every change here. On boot the local file is rebuilt from Turso,
// so a Render free-plan restart or redeploy no longer wipes trees and gifts.

function toArg(value) {
  if (value === null || value === undefined) return { type: 'null' };
  if (typeof value === 'bigint') return { type: 'integer', value: String(value) };
  if (typeof value === 'number') {
    return Number.isInteger(value) ? { type: 'integer', value: String(value) } : { type: 'float', value };
  }
  return { type: 'text', value: String(value) };
}

function fromCell(cell) {
  if (!cell || cell.type === 'null') return null;
  if (cell.type === 'integer') return Number(cell.value);
  if (cell.type === 'float') return Number(cell.value);
  return cell.value;
}

export function createTursoClient({ url, token, fetchImpl = fetch }) {
  const base = String(url).replace(/^libsql:\/\//, 'https://').replace(/\/+$/, '');

  async function run(statements) {
    const requests = statements.map((s) => ({
      type: 'execute',
      stmt: { sql: s.sql, args: (s.args || []).map(toArg) }
    }));
    requests.push({ type: 'close' });
    const res = await fetchImpl(`${base}/v2/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ requests })
    });
    if (!res.ok) throw new Error(`Turso HTTP ${res.status}`);
    const json = await res.json();
    const out = [];
    for (let i = 0; i < statements.length; i += 1) {
      const r = json.results?.[i];
      if (!r || r.type === 'error') throw new Error(r?.error?.message || 'Turso statement failed');
      const result = r.response?.result || { cols: [], rows: [] };
      const names = (result.cols || []).map((c) => c.name);
      out.push((result.rows || []).map((row) => Object.fromEntries(row.map((cell, idx) => [names[idx], fromCell(cell)]))));
    }
    return out;
  }

  return {
    run,
    async query(sql, args = []) {
      return (await run([{ sql, args }]))[0];
    }
  };
}
