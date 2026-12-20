import { db, schema } from './_lib/db.js';
import { HttpError, Req, body, cookie, handle, method, send, str, verify } from './_lib/http.js';

/*
 The studio's API (studio.html): animations changed or made there, what the scenes' people were moved to, and the notes
 (questions and assumptions about the game, with the answers).
 GET  /api/studio                 no login: what the game plays { v, clips: { "<rig|*>:<name>": packed }, scenes: { id: data } }
 POST /api/studio { action, ... } the admin (the same sign-in as admin.html)
   list                          { clips: [{ key, draft, live, added, at }], scenes: { id: data }, notes: [...] }
   clip    { key }               { draft, live }                      (the packed animations)
   save    { key, clip, live, added }   a draft kept, or (live) what the game plays
   revert  { key }               the game's own again (a made one: taken out of the game, the draft kept)
   remove  { key }               gone altogether
   scene   { id, data }          what was fixed about a scene
   note    { id?, topic, text, answer, status, by }   add or change a note;  unnote { id }
*/

let made: Promise<void> | null = null;
function tables(): Promise<void> {
  if (made) return made;
  const s = db();
  made = (async () => {
    await schema();
    await s`CREATE TABLE IF NOT EXISTS studio_clips (
      key text PRIMARY KEY, draft jsonb, live jsonb, added boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now())`;
    await s`CREATE TABLE IF NOT EXISTS studio_history (
      id serial PRIMARY KEY, key text NOT NULL, live boolean NOT NULL, clip jsonb NOT NULL, at timestamptz NOT NULL DEFAULT now())`;
    await s`CREATE TABLE IF NOT EXISTS studio_scenes (id text PRIMARY KEY, data jsonb NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())`;
    await s`CREATE TABLE IF NOT EXISTS studio_notes (
      id text PRIMARY KEY, topic text NOT NULL DEFAULT '', text text NOT NULL DEFAULT '', answer text NOT NULL DEFAULT '',
      status text NOT NULL DEFAULT 'open', by text NOT NULL DEFAULT 'user', updated_at timestamptz NOT NULL DEFAULT now())`;
  })().catch((e) => { made = null; throw e; });
  return made;
}

const isAdmin = (req: Req): boolean => !!verify<{ a: number }>(cookie(req, 'ra'))?.a;
const KEY = /^[a-z0-9_*]{1,40}:[a-z0-9_]{1,40}$/;

export default handle(async (req, res) => {
  method(req, 'GET', 'POST');
  await tables();
  const s = db();
  if (req.method === 'GET') {
    const clips = await s`SELECT key, live FROM studio_clips WHERE live IS NOT NULL`;
    const scenes = await s`SELECT id, data FROM studio_scenes`;
    res.setHeader('Cache-Control', 'public, max-age=30');
    return send(res, 200, { v: 1, clips: Object.fromEntries(clips.map((r) => [r.key, r.live])), scenes: Object.fromEntries(scenes.map((r) => [r.id, r.data])) });
  }
  if (!isAdmin(req)) throw new HttpError(401, 'admin');
  const b = await body(req, 6_000_000);
  const action = str(b.action, 20);
  const key = () => { const k = str(b.key, 90); if (!KEY.test(k)) throw new HttpError(400, 'key'); return k; };

  if (action === 'list') {
    const clips = await s`SELECT key, draft IS NOT NULL AS draft, live IS NOT NULL AS live, added, updated_at AS at FROM studio_clips ORDER BY key`;
    const scenes = await s`SELECT id, data FROM studio_scenes`;
    const notes = await s`SELECT id, topic, text, answer, status, by, updated_at AS at FROM studio_notes ORDER BY updated_at DESC`;
    return send(res, 200, { clips, scenes: Object.fromEntries(scenes.map((r) => [r.id, r.data])), notes });
  }
  if (action === 'clip') {
    const r = await s`SELECT draft, live, added FROM studio_clips WHERE key = ${key()}`;
    return send(res, 200, r.length ? r[0] : { draft: null, live: null, added: false });
  }
  if (action === 'save') {
    const k = key(), clip = b.clip as Record<string, unknown> | undefined, live = b.live === true, added = b.added === true;
    if (!clip || clip.v !== 1 || typeof clip.rot !== 'string' || typeof clip.hips !== 'string' || !Array.isArray(clip.bones)) throw new HttpError(400, 'clip');
    const j = s.json(clip as never);
    if (live) await s`INSERT INTO studio_clips (key, draft, live, added) VALUES (${k}, ${j}, ${j}, ${added})
                      ON CONFLICT (key) DO UPDATE SET draft = excluded.draft, live = excluded.live, updated_at = now()`;
    else await s`INSERT INTO studio_clips (key, draft, added) VALUES (${k}, ${j}, ${added})
                 ON CONFLICT (key) DO UPDATE SET draft = excluded.draft, updated_at = now()`;
    await s`INSERT INTO studio_history (key, live, clip) VALUES (${k}, ${live}, ${j})`;
    // the last 12 of each are kept
    await s`DELETE FROM studio_history WHERE key = ${k} AND live = ${live} AND id NOT IN (SELECT id FROM studio_history WHERE key = ${k} AND live = ${live} ORDER BY id DESC LIMIT 12)`;
    return send(res, 200, { ok: true });
  }
  if (action === 'revert') {
    await s`UPDATE studio_clips SET live = NULL, updated_at = now() WHERE key = ${key()}`;
    return send(res, 200, { ok: true });
  }
  if (action === 'remove') {
    await s`DELETE FROM studio_clips WHERE key = ${key()}`;
    return send(res, 200, { ok: true });
  }
  if (action === 'scene') {
    const id = str(b.id, 60);
    if (!/^[a-z0-9_.-]{1,60}$/.test(id) || typeof b.data !== 'object' || !b.data) throw new HttpError(400, 'scene');
    await s`INSERT INTO studio_scenes (id, data) VALUES (${id}, ${s.json(b.data as never)})
            ON CONFLICT (id) DO UPDATE SET data = excluded.data, updated_at = now()`;
    return send(res, 200, { ok: true });
  }
  if (action === 'note') {
    const id = str(b.id, 60) || `u${Date.now().toString(36)}`;
    if (!/^[a-z0-9_.-]{1,60}$/.test(id)) throw new HttpError(400, 'note');
    const status = ['open', 'answered', 'fixed'].includes(str(b.status, 12)) ? str(b.status, 12) : 'open';
    const text = typeof b.text === 'string' ? b.text.slice(0, 4000) : '', answer = typeof b.answer === 'string' ? b.answer.slice(0, 4000) : '';
    await s`INSERT INTO studio_notes (id, topic, text, answer, status, by) VALUES (${id}, ${str(b.topic, 80)}, ${text}, ${answer}, ${status}, ${str(b.by, 10) || 'user'})
            ON CONFLICT (id) DO UPDATE SET topic = excluded.topic, text = excluded.text, answer = excluded.answer, status = excluded.status, updated_at = now()`;
    return send(res, 200, { ok: true, id });
  }
  if (action === 'unnote') {
    await s`DELETE FROM studio_notes WHERE id = ${str(b.id, 60)}`;
    return send(res, 200, { ok: true });
  }
  throw new HttpError(400, 'action');
});
