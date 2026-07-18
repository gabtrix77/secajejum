// Camada de armazenamento das métricas.
// Em produção usa Upstash Redis (REST). Em dev (sem env), usa arquivo local .data/stats.json.
const fs = require('fs');
const path = require('path');
const os = require('os');

const URL = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '';
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '';
const useRedis = !!(URL && TOKEN);

// ---------- Backend Redis (Upstash REST) ----------
async function redis(cmd) {
  const res = await fetch(URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd),
  });
  const json = await res.json();
  if (json.error) throw new Error(json.error);
  return json.result;
}
async function pipeline(cmds) {
  const res = await fetch(URL + '/pipeline', {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmds),
  });
  const json = await res.json();
  return json.map((r) => r.result);
}

// ---------- Backend arquivo local (somente dev) ----------
const FILE = path.join(os.tmpdir(), 'seca-stats.json');
function readFile() {
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); }
  catch { return { steps: {}, labels: {}, clicks: {}, meta: {} }; }
}
function writeFile(d) { try { fs.writeFileSync(FILE, JSON.stringify(d)); } catch {} }

// ---------- API pública ----------
const KEY = { steps: 'sk:steps', labels: 'sk:labels', clicks: 'sk:clicks', meta: 'sk:meta' };

module.exports = {
  useRedis,

  async incrStep(index, label) {
    if (useRedis) {
      const cmds = [['HINCRBY', KEY.steps, String(index), 1]];
      if (label) cmds.push(['HSETNX', KEY.labels, String(index), label]);
      return pipeline(cmds);
    }
    const d = readFile();
    d.steps[index] = (d.steps[index] || 0) + 1;
    if (label && !d.labels[index]) d.labels[index] = label;
    writeFile(d);
  },

  async incrClick(index, text) {
    const field = `${index}::${text}`;
    if (useRedis) return redis(['HINCRBY', KEY.clicks, field, 1]);
    const d = readFile();
    d.clicks[field] = (d.clicks[field] || 0) + 1;
    writeFile(d);
  },

  async incrMeta(field) {
    if (useRedis) return redis(['HINCRBY', KEY.meta, field, 1]);
    const d = readFile();
    d.meta[field] = (d.meta[field] || 0) + 1;
    writeFile(d);
  },

  async getAll() {
    if (useRedis) {
      const [steps, labels, clicks, meta] = await pipeline([
        ['HGETALL', KEY.steps], ['HGETALL', KEY.labels],
        ['HGETALL', KEY.clicks], ['HGETALL', KEY.meta],
      ]);
      return {
        steps: toObj(steps), labels: toObj(labels),
        clicks: toObj(clicks), meta: toObj(meta),
      };
    }
    return readFile();
  },

  async reset() {
    if (useRedis) return redis(['DEL', KEY.steps, KEY.labels, KEY.clicks, KEY.meta]);
    writeFile({ steps: {}, labels: {}, clicks: {}, meta: {} });
  },
};

// Upstash HGETALL retorna array [k,v,k,v...]; normaliza para objeto.
function toObj(arr) {
  const o = {};
  if (Array.isArray(arr)) for (let i = 0; i < arr.length; i += 2) o[arr[i]] = Number(arr[i + 1]);
  else if (arr && typeof arr === 'object') for (const k in arr) o[k] = Number(arr[k]);
  return o;
}
