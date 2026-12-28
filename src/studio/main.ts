import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FPS, copyClip, isHips, mirrored, pack, resample, sample, trim, unpack, type Clip, type PackedClip } from './clip';
import { addKey, around, boneWord, closeLoop, deleteKey, keysOf, moveKey, poseAt, setPose, type Pose, type Reach } from './edit';
import { Figure, Stage, source } from './stage';
import { SCENES, type Beat, type Built, type Cast, type SceneData, type SceneDef } from './scenes';
import { CATALOGUE, CATS, eyeFor, type Cat } from './moments';
import { DOUBTS } from './doubts';

/*
 The studio (studio.html): the game's animations opened, changed by their bones and sent back to the game; the scenes
 where people's animations meet; and the notes (what Claude was unsure of, for the owner to answer). Signed in as the
 admin (the same sign-in as admin.html). Everything is kept in the game's database (api/studio.ts).
*/

// ---- small helpers
type Kid = Node | string | null | undefined | false;
function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') e.className = String(v);
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, String(v));
  }
  for (const c of kids) if (c) e.append(c);
  return e;
}
async function api<T = Record<string, unknown>>(action: string, data: Record<string, unknown> = {}, url = 'api/studio'): Promise<T> {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...data }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error === 'admin' ? 'Sign in again' : j.error === 'too_large' ? 'Too big to save' : `Could not (${j.error ?? r.status})`);
  return j as T;
}
const app = document.getElementById('app')!;
const NAME = /^[a-z0-9_]{1,40}$/;

/** the bodies: every one stands on the same skeleton (the crowd's without fingers) */
const RIGS: [string, string][] = [
  ['ramu_rig', 'Ramu (the teenager)'], ['ramu_adult_rig', 'Lallan (grown up)'], ['shreeniwas_rig', 'Srinivas'],
  ['uncle_rig', 'Uncle / goon'], ['aunty_rig', 'Aunty'], ['college_boy_rig', 'College boy'], ['college_girl_rig', 'College girl'],
  ['security_rig', 'Security guard'], ['security_thin_rig', 'Security guard (thin)'], ['daaku_leader_rig', 'Daaku leader'], ['daaku_member_rig', 'Daaku / thief'],
  ['schoolboy_rig', 'Schoolboy'], ['kumar_rig', 'Kumar (poet)'], ['anchor_rig', 'Anchor'], ['buddha_rig', 'Buddha (poet)'], ['anaya_rig', 'Anaya'],
  ['pa_rig', 'PA'], ['bahubali_rig', 'Bahubali'], ['politician_rig', 'Politician'], ['bips_rig', 'Bips'], ['panwadi_rig', 'Panwadi'],
];
const fileOf = (rig: string): string => `models/${rig}.glb`;
const rigOf = (file: string): string => file.replace(/^.*\//, '').replace(/\.glb$/, '');
/** the body an animation for everyone is read off (it has the fingers) */
const REF = 'ramu_rig';
/** what the Motions tab opens: every motion of each stage (moments/), then the scenes set up as the game has them */
const ALL: SceneDef[] = [...CATALOGUE, ...SCENES];

// ---- what the database has
interface Row { key: string; draft: boolean; live: boolean; added: boolean }
interface NoteRow { id: string; topic: string; text: string; answer: string; status: string; by: string }
let rows: Row[] = [];
let sceneData: Record<string, SceneData> = {};
let notes: NoteRow[] = [];
async function refresh(): Promise<void> {
  const r = await api<{ clips: Row[]; scenes: Record<string, SceneData>; notes: NoteRow[] }>('list');
  rows = r.clips; sceneData = r.scenes; notes = r.notes;
}
const row = (key: string): Row | undefined => rows.find((r) => r.key === key);

// ---- an animation open in the editor
interface Doc {
  key: string; name: string; rig: string;
  clip: Clip;
  /** the game's own (null: made in the studio) */
  own: Clip | null;
  dirty: boolean; undo: Clip[]; redo: Clip[];
}
const docs = new Map<string, Doc>();
async function ownClip(rig: string, name: string): Promise<Clip | null> {
  for (const r of rig === REF ? [REF] : [rig, REF]) {   // (its own; a new one made on another body is not in its file)
    const src = await source(fileOf(r)), c = src.clips.find((x) => x.name === name);
    if (c) { const holder = new THREE.Group(); const { clone } = await import('three/examples/jsm/utils/SkeletonUtils.js'); const m = clone(src.scene); holder.add(m); return sample(c, m, name); }
  }
  return null;
}
/** the animation `name` as `rig` plays it: this body's own if the studio has one, or everyone's */
async function docFor(rig: string, name: string): Promise<Doc | null> {
  const key = row(`${rig}:${name}`) ? `${rig}:${name}` : `*:${name}`;
  let d = docs.get(key);
  if (d) return d;
  const own = await ownClip(rig, name);
  let clip = own;
  if (row(key)) {
    const r = await api<{ draft: PackedClip | null; live: PackedClip | null }>('clip', { key });
    const p = r.draft ?? r.live;
    if (p) clip = unpack(p);
  }
  if (!clip) return null;
  docs.set(key, (d = { key, name, rig, clip, own, dirty: false, undo: [], redo: [] }));
  return d;
}

// ---- the page's state
type Tab = 'anim' | 'scenes' | 'notes';
let tab: Tab = 'scenes';
let stage: Stage;
let rig = 'shreeniwas_rig';
let doc: Doc | null = null;           // what the tools change
let fig: Figure | null = null;        // the figure that shows it
let bone: string | null = null;
let t = 0, playing = false, speed = 1;
let reachMode: Reach = 'keys';
let mode: 'rotate' | 'move' = 'rotate';
let copied: Pose | null = null;
let scene: SceneDef | null = null, built: Built | null = null, beat: Beat | null = null;
/** the people standing in the view now (a catalogue moment brings its own) */
let castNow: Cast[] = [];
/** the Motions list narrowed: one kind of motion, and words to find */
let kind: Cat | '' = '', find = '';
const mirrors = new WeakMap<Clip, Clip>();
const els: Record<string, HTMLElement> = {};

const frameOf = (): number => (doc && fig ? Math.max(0, Math.min(doc.clip.frames - 1, Math.round((t - fig.start) * FPS))) : 0);
const total = (): number => (tab === 'scenes' && beat ? Math.max(1, ...stage.figures.map((f) => (f.clip && !f.loop ? f.start + (f.clip.frames - 1) / FPS : 0)), ...stage.figures.map((f) => (f.clip && f.loop ? (f.clip.frames - 1) / FPS : 0))) : doc ? (doc.clip.frames - 1) / FPS : 1);
function say(text: string, bad = false): void {
  els.status.textContent = text; els.status.className = bad ? 'err' : '';
  if (text) setTimeout(() => { if (els.status.textContent === text) els.status.textContent = ''; }, 4000);
}
const guard = (fn: () => Promise<void> | void) => async (): Promise<void> => { try { await fn(); } catch (e) { say((e as Error).message, true); } };

/** a changed clip in the editor (with the way back) */
function change(next: Clip, keep = true): void {
  if (!doc || next === doc.clip) return;
  if (keep) { doc.undo.push(doc.clip); if (doc.undo.length > 60) doc.undo.shift(); doc.redo.length = 0; }
  doc.clip = next; doc.dirty = true;
  showClips(); draw();
}
/** every figure's clip from its doc (after a change, or a new beat) */
function showClips(): void {
  if (tab === 'anim') { if (fig && doc) { fig.clip = doc.clip; fig.start = 0; fig.loop = false; fig.bend = 0; } return; }
  if (!beat) return;
  for (const f of stage.figures) {
    const part = beat.parts.find((p) => p.who === f.id), d = part ? partDocs.get(f.id) : null;
    if (!part || !d) { f.clip = idles.get(f.id) ?? null; f.start = 0; f.loop = true; f.bend = 0; continue; }   // (not in this moment: he stands by)
    let c = d.clip;
    if (part.mirror) { let m = mirrors.get(c); if (!m) mirrors.set(c, (m = mirrored(c))); c = m; }
    const saved = sceneData[scene!.id]?.parts?.[`${beat.id}.${f.id}`];
    f.clip = c; f.start = Math.round((saved?.start ?? part.start ?? 0) * FPS) / FPS; f.loop = !!part.loop; f.bend = part.bend ?? 0;
  }
}
const partDocs = new Map<string, Doc>();
const idles = new Map<string, Clip>();

// ---- drawing the panels
function draw(): void {
  if (tab === 'notes') return;
  const d = doc, f = frameOf(), keys = d ? keysOf(d.clip) : [];
  els.what.textContent = d ? `${d.name}${d.key.startsWith('*') ? '' : ` (only ${d.rig})`}${d.dirty ? ' · not saved' : ''}${bone ? ` · ${boneWord(bone)}` : ''}` : tab === 'scenes' ? 'Click a person\'s joint to change his animation' : 'Pick an animation';
  els.frame.textContent = d ? `frame ${f + 1} of ${d.clip.frames} · ${(t).toFixed(2)} s of ${total().toFixed(2)}` : '';
  els.play.textContent = playing ? 'Pause' : 'Play';
  const tr = els.track; tr.replaceChildren();
  if (d && fig) {
    const span = total() * FPS || 1, off = fig.start * FPS;
    for (const k of keys) tr.append(h('i', { class: k === f ? 'on' : '', style: `left:${((k + off) / span) * 100}%` }));
  }
  tr.append(h('b', { style: `left:${Math.min(100, (t / (total() || 1)) * 100)}%` }));
  for (const [id, on] of [['rotate', mode === 'rotate'], ['move', mode === 'move'], ['keys', reachMode === 'keys'], ['all', reachMode === 'all']] as const) els[id]?.setAttribute('aria-pressed', String(on));
  const isKey = keys.includes(f), locked = !d || isMirror();
  for (const id of ['setkey', 'delkey', 'copy', 'paste', 'undo', 'redo', 'draft', 'submit', 'revert', 'remove', 'loop', 'cutA', 'cutB', 'len', 'other']) {
    const b = els[id] as HTMLButtonElement | undefined;
    if (!b) continue;
    b.disabled = locked || (id === 'delkey' && (!isKey || f === 0 || f === d!.clip.frames - 1)) || (id === 'paste' && !copied) || (id === 'undo' && !d!.undo.length) || (id === 'redo' && !d!.redo.length)
      || (id === 'revert' && (!d!.own || (!row(d!.key)?.live && !row(d!.key)?.draft && !d!.dirty))) || (id === 'remove' && !!d!.own);
  }
  if (els.len && d && document.activeElement !== els.len) (els.len as HTMLInputElement).value = ((d.clip.frames - 1) / FPS).toFixed(2);
  if (els.scope && d) (els.scope as HTMLSelectElement).value = d.key.startsWith('*') ? '*' : 'one';
  if (els.mirrornote) els.mirrornote.hidden = !isMirror();
}
const isMirror = (): boolean => tab === 'scenes' && !!beat && !!fig && !!beat.parts.find((p) => p.who === fig!.id)?.mirror;

function seek(time: number): void { t = Math.max(0, Math.min(total(), Math.round(time * FPS) / FPS)); draw(); }
function step(n: number): void { playing = false; seek(t + n / FPS); }
function toKey(dir: 1 | -1): void {
  if (!doc || !fig) return;
  const [a, b] = around(keysOf(doc.clip), frameOf());
  playing = false; seek(fig.start + (dir < 0 ? a : b) / FPS);
}

// ---- the tools
function setKey(): void { if (doc) change(addKey(copyClip(doc.clip), frameOf())); }
function delKey(): void { if (doc) change(deleteKey(doc.clip, frameOf())); }
function copyPose(): void { if (doc) { copied = poseAt(doc.clip, frameOf(), bone ? [bone] : undefined); say(bone ? `Copied ${boneWord(bone)}` : 'Copied the whole pose'); draw(); } }
function pastePose(): void { if (doc && copied) change(setPose(doc.clip, frameOf(), copied, reachMode)); }
function undo(): void { if (!doc?.undo.length) return; doc.redo.push(doc.clip); doc.clip = doc.undo.pop()!; doc.dirty = true; showClips(); seek(t); }
function redo(): void { if (!doc?.redo.length) return; doc.undo.push(doc.clip); doc.clip = doc.redo.pop()!; doc.dirty = true; showClips(); seek(t); }

async function save(live: boolean): Promise<void> {
  const d = doc;
  if (!d) return;
  const clip = { ...d.clip, keys: keysOf(d.clip) };
  await api('save', { key: d.key, clip: pack(clip), live, added: !d.own });
  d.dirty = false;
  await refresh();
  say(live ? 'In the game now (reload the game to see it)' : 'Draft saved');
  drawList(); draw();
}
async function revert(): Promise<void> {
  const d = doc;
  if (!d?.own || !confirm(`Put the game's own "${d.name}" back? Your changes to it are thrown away.`)) return;
  if (row(d.key)) await api('remove', { key: d.key });
  docs.delete(d.key);
  await refresh();
  await reopen(d.rig, d.name);
  say('The original is back');
}
async function remove(): Promise<void> {
  const d = doc;
  if (!d || d.own || !confirm(`Remove "${d.name}" altogether?`)) return;
  if (row(d.key)) await api('remove', { key: d.key });
  docs.delete(d.key); doc = null; if (fig) fig.clip = null;
  await refresh(); drawList(); draw(); say('Removed');
}
async function reopen(r: string, name: string): Promise<void> {
  if (tab === 'anim') await openClip(name); else await openBeat(beat!);
  void r;
}
function setScope(v: string): void {
  const d = doc;
  if (!d) return;
  const key = v === '*' ? `*:${d.name}` : `${d.rig}:${d.name}`;
  if (key === d.key) return;
  docs.delete(d.key); d.key = key; d.dirty = true; docs.set(key, d); draw();
}

// ---- new animations
async function newFrom(kind: 'copy' | 'stand' | 'file' | 'mirror', file?: File): Promise<void> {
  if (!fig) return;
  let made: Clip | null = null;
  if (kind === 'copy' || kind === 'mirror') { if (!doc) return void say('Open an animation first', true); made = kind === 'mirror' ? mirrored(doc.clip) : copyClip(doc.clip); }
  else if (kind === 'stand') {
    const idle = await ownClip(rig, 'idle');
    if (!idle) return void say('This body has no idle to stand in', true);
    made = resample(trim(idle, 0, 1), FPS + 1);
    made.keys = [0, FPS];
  } else if (file) made = await fromFile(file);
  if (!made) return;
  const suggested = kind === 'copy' && doc ? `${doc.name}_2` : kind === 'mirror' && doc ? `${doc.name}_m` : file ? file.name.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') : 'new_move';
  const name = prompt('A name for the new animation (small letters, numbers and _ ):', suggested)?.trim();
  if (!name) return;
  if (!NAME.test(name)) return void say('Small letters, numbers and _ only', true);
  const src = await source(fileOf(rig));
  if (src.clips.some((c) => c.name === name) || row(`*:${name}`)) return void say('There is an animation of that name already', true);
  made.name = name;
  const d: Doc = { key: `*:${name}`, name, rig, clip: made, own: null, dirty: true, undo: [], redo: [] };
  docs.set(d.key, d);
  doc = d;
  await save(false);
  await openClip(name);
}
/** an animation out of a file (GLB or FBX, on the Mixamo skeleton): its first clip, read off on this body */
async function fromFile(file: File): Promise<Clip | null> {
  const buf = await file.arrayBuffer();
  let anims: THREE.AnimationClip[], root: THREE.Object3D;
  if (/\.fbx$/i.test(file.name)) { root = new FBXLoader().parse(buf, ''); anims = root.animations; }
  else { const g = await new GLTFLoader().parseAsync(buf, ''); root = g.scene; anims = g.animations; }
  const clip = anims.sort((a, b) => b.duration - a.duration)[0];
  if (!clip) { say('No animation in that file', true); return null; }
  const short = (n: string): string => n.replace(/^.*[|:]/, '').replace(/^mixamorig\d*:?/, '');
  const mine = new Map<string, string>();
  for (const n of fig!.bones.keys()) mine.set(short(n), n);
  let theirHip = 0;
  root.traverse((o) => { if (!theirHip && short(o.name) === 'Hips') theirHip = o.position.y; });
  const k = theirHip ? fig!.hipH / theirHip : 1;
  const tracks: THREE.KeyframeTrack[] = [];
  for (const tr of clip.tracks) {
    const dot = tr.name.lastIndexOf('.'), to = mine.get(short(tr.name.slice(0, dot))), prop = tr.name.slice(dot + 1);
    if (!to) continue;
    if (prop === 'quaternion') tracks.push(new THREE.QuaternionKeyframeTrack(`${to}.quaternion`, tr.times, tr.values));
    else if (prop === 'position' && isHips(to)) tracks.push(new THREE.VectorKeyframeTrack(`${to}.position`, tr.times, Float32Array.from(tr.values, (v) => v * k)));
  }
  if (tracks.length < 5) { say('That file is not on this skeleton (Mixamo bone names are needed)', true); return null; }
  fig!.show(-1);
  const out = sample(new THREE.AnimationClip(clip.name, clip.duration, tracks), fig!.model, clip.name);
  showClips();
  return out;
}

// ---- the lists on the left
let filter = '';
async function drawList(): Promise<void> {
  const list = els.list;
  if (!list) return;
  if (tab === 'anim') {
    const src = await source(fileOf(rig));
    const names = [...new Set([...src.clips.map((c) => c.name), ...rows.filter((r) => r.added).map((r) => r.key.split(':')[1])])].sort();
    list.replaceChildren(...names.filter((n) => n.includes(filter)).map((n) => {
      const r = row(`${rig}:${n}`) ?? row(`*:${n}`);
      return h('button', { 'aria-selected': String(doc?.name === n), onclick: guard(() => openClip(n)) }, h('span', {}, n),
        r?.added && h('b', { class: 'chip new' }, 'new'), r?.live && !r.added && h('b', { class: 'chip' }, 'changed'), r?.draft && !r.live && h('b', { class: 'chip draft' }, 'draft'));
    }));
  } else if (scene) {
    const words = find.split(/\s+/).filter(Boolean);
    const shown = scene.beats.filter((b) => (!kind || b.cat === kind) && words.every((w) => `${b.name} ${b.when ?? ''} ${b.parts.map((p) => p.clip).join(' ')} ${(b.cast ?? []).map((c) => c.name).join(' ')}`.toLowerCase().includes(w)));
    const kids: Node[] = [];
    let last: Cat | undefined;
    // (a stage's motions sorted by kind, each kind under its heading; within a kind, in the order the stage plays them)
    const order = Object.keys(CATS) as Cat[];
    const rows = scene.catalogue ? [...shown].sort((a, b) => order.indexOf(a.cat!) - order.indexOf(b.cat!)) : shown;
    for (const b of rows) {
      if (scene.catalogue && b.cat !== last) { last = b.cat; kids.push(h('h3', {}, `${CATS[b.cat!]} (${rows.filter((x) => x.cat === b.cat).length})`)); }
      kids.push(h('button', { 'aria-selected': String(beat === b), title: b.when ?? '', onclick: guard(() => openBeat(b)) }, h('span', {}, b.name), b.code && h('b', { class: 'chip draft', title: 'The code moves the body here too' }, 'code')));
    }
    if (!kids.length) kids.push(h('p', { class: 'hint', style: 'padding:10px' }, 'Nothing by that name here.'));
    list.replaceChildren(...kids);
    list.classList.toggle('wrap', !!scene.catalogue);
    list.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    if (els.count) els.count.textContent = scene.catalogue ? `${shown.length} of ${scene.beats.length} motions` : '';
  }
}

function leave(): boolean { return ![...docs.values()].some((d) => d.dirty) || confirm('Some changes are not saved. Leave them?'); }

async function openRig(r: string): Promise<void> {
  rig = r; doc = null; bone = null;
  stage.clear();
  fig = await stage.add('one', fileOf(rig));
  stage.look(new THREE.Vector3(0, 0.95, 0), new THREE.Vector3(2.0, 1.45, -3.2));
  await drawList();
  const src = await source(fileOf(rig));
  await openClip(src.clips.some((c) => c.name === 'idle') ? 'idle' : src.clips[0].name);
}
async function openClip(name: string): Promise<void> {
  const d = await docFor(rig, name);
  if (!d) return void say('That animation is not on this body', true);
  doc = d; bone = null; stage.pick(null, null); playing = false; t = 0;
  showClips(); await drawList(); draw();
}

async function openScene(id: string): Promise<void> {
  scene = ALL.find((s) => s.id === id) ?? ALL[0];
  if (els.scenesel) (els.scenesel as HTMLSelectElement).value = scene.id;
  built = scene.build();
  await people(built.cast, built);
  els.scenenote.textContent = scene.note + (scene.catalogue ? '' : scene.wired ? ' The game uses where you put the people.' : ' Where the people stand is kept, but the game does not read it yet.');
  for (const id of ['kindrow', 'about']) if (els[id]) els[id].hidden = !scene.catalogue;
  if (els.placing) els.placing.hidden = !!scene.catalogue;
  if (scene.catalogue) drawKinds();
  if (kind && !scene.beats.some((b) => b.cat === kind)) kind = '';
  const want = new URLSearchParams(location.search).get('m');
  await openBeat(scene.beats.find((b) => b.id === want) ?? scene.beats.find((b) => !kind || b.cat === kind) ?? scene.beats[0]);
}
/** the view emptied and these people stood in it (a set piece's own, or one catalogue moment's) */
async function people(cast: Cast[], set?: Built): Promise<void> {
  stage.clear(); doc = null; fig = null; bone = null; idles.clear();
  if (set?.set) { stage.set.add(set.set); stage.ground(false); }
  const saved = (scene && !scene.catalogue && sceneData[scene.id]?.cast) || {};
  castNow = cast;
  for (const c of cast) {
    const f = await stage.add(c.id, c.file), s = saved[c.id];
    f.root.position.set(c.at[0] + (s?.dx ?? 0), 0, c.at[1] + (s?.dz ?? 0));
    f.root.rotation.y = c.face + (s?.turn ?? 0);
    const idle = (!scene?.catalogue && await ownClip(rigOf(c.file), 'fight_idle')) || await ownClip(rigOf(c.file), 'idle');
    if (idle) idles.set(c.id, idle);
  }
  const eye = set?.cam ?? eyeFor(cast.length);
  stage.look(eye.look, eye.pos);
}
/** the kinds of motion this stage has, with how many of each */
function drawKinds(): void {
  const sel = els.kind as HTMLSelectElement;
  if (!sel || !scene) return;
  const n = (c: Cat): number => scene!.beats.filter((b) => b.cat === c).length;
  sel.replaceChildren(h('option', { value: '' }, `Every kind (${scene.beats.length})`), ...(Object.keys(CATS) as Cat[]).filter((c) => n(c)).map((c) => h('option', { value: c }, `${CATS[c]} (${n(c)})`)));
  sel.value = kind && n(kind) ? kind : '';
}
async function openBeat(b: Beat): Promise<void> {
  if (b.cast) await people(b.cast);
  beat = b; partDocs.clear();
  const lacking: string[] = [];
  for (const f of stage.figures) {
    const part = b.parts.find((p) => p.who === f.id);
    if (!part) continue;
    const d = await docFor(rigOf(f.file), part.clip);
    if (d) partDocs.set(f.id, d); else lacking.push(`${castNow.find((c) => c.id === f.id)?.name ?? f.id} has no "${part.clip}"`);
  }
  const keep = fig && partDocs.has(fig.id) ? fig : stage.figures.find((f) => partDocs.has(f.id) && !b.parts.find((p) => p.who === f.id)?.mirror) ?? stage.figures.find((f) => partDocs.has(f.id)) ?? null;
  fig = keep; doc = fig ? partDocs.get(fig.id)! : null; bone = null; stage.pick(null, null);
  playing = false; t = 0;
  els.beatnote.textContent = b.note ?? '';
  drawAbout();
  showClips(); await drawList(); drawWho(); draw();
  if (lacking.length) say(`${lacking.join('; ')}: he stands idle here`, true);
}
function drawWho(): void {
  if (!els.who || !built) return;
  els.who.replaceChildren(...castNow.filter((c) => partDocs.has(c.id)).map((c) => {
    const part = beat!.parts.find((p) => p.who === c.id)!;
    return h('button', { class: 'btn', 'aria-pressed': String(fig?.id === c.id), onclick: () => choose(stage.figures.find((f) => f.id === c.id)!) }, `${c.name}: ${part.clip}${part.mirror ? ' (mirrored)' : ''}`);
  }));
  const part = fig && beat?.parts.find((p) => p.who === fig!.id);
  (els.start as HTMLInputElement).value = fig ? fig.start.toFixed(2) : '0';
  (els.start as HTMLInputElement).disabled = !part || !!part.loop;
}
function choose(f: Figure): void {
  fig = f; doc = partDocs.get(f.id) ?? null; bone = null; stage.pick(null, null);
  drawWho(); draw();
}
/** a catalogue moment's card: when it is played, what the code adds to the animation, where it is in the code */
function drawAbout(): void {
  const box = els.aboutbox, b = beat;
  if (!box) return;
  if (!b?.cat) { box.replaceChildren(); return; }
  box.replaceChildren(...([
    h('p', { class: 'hint' }, h('strong', {}, CATS[b.cat]), ` · ${b.when ?? ''}`),
    b.code && h('p', { class: 'codenote' }, h('strong', {}, 'The code also: '), b.code, ' This part is not in the animation, so it cannot be changed with the joints here: write what is wrong below.'),
    !b.parts.length && h('p', { class: 'codenote' }, 'No animation plays here: the code sets the whole pose.'),
    h('p', { class: 'hint src' }, b.src ?? '')] as Kid[]).filter((k): k is Node => !!k && typeof k !== 'string'));
  (els.wrong as HTMLTextAreaElement).value = '';
}
async function sendWrong(): Promise<void> {
  const b = beat, box = els.wrong as HTMLTextAreaElement;
  if (!b || !scene || !box.value.trim()) return void say('Write what is wrong first', true);
  await api('note', { topic: `${scene.name.split(':')[0]} · ${b.cat ? CATS[b.cat] : 'Scene'}`.slice(0, 80), text: `${b.name} [${b.id}, ${b.src ?? ''}]: ${box.value.trim()}`, by: 'user' });
  box.value = '';
  await refresh();
  say('Noted: it is in the Notes tab for Claude to fix');
}
async function saveScene(): Promise<void> {
  if (!scene || !built) return;
  const data: SceneData = { cast: {}, parts: { ...(sceneData[scene.id]?.parts ?? {}) } };
  for (const c of scene.catalogue ? [] : built.cast) {
    const f = stage.figures.find((x) => x.id === c.id)!;
    data.cast![c.id] = { dx: +(f.root.position.x - c.at[0]).toFixed(3), dz: +(f.root.position.z - c.at[1]).toFixed(3), turn: +(f.root.rotation.y - c.face).toFixed(3) };
  }
  if (beat) for (const f of stage.figures) if (f.clip && !f.loop) data.parts![`${beat.id}.${f.id}`] = { start: f.start };
  await api('scene', { id: scene.id, data });
  sceneData[scene.id] = data;
  say('The scene is saved');
}

// ---- the page
function button(id: string, label: Kid[], fn: () => void | Promise<void>, cls = 'btn'): HTMLButtonElement {
  const b = h('button', { class: cls, onclick: guard(fn) }, ...label);
  els[id] = b;
  return b;
}
function buildEditor(): void {
  app.className = '';
  const left = h('aside', { class: 'left' });
  if (tab === 'anim') {
    const sel: HTMLSelectElement = h('select', { 'aria-label': 'Character', onchange: guard(async (): Promise<void> => { if (!leave()) { sel.value = rig; return; } await openRig(sel.value); }) }, ...RIGS.map(([v, n]) => h('option', { value: v }, n)));
    sel.value = rig;
    const file = h('input', { type: 'file', accept: '.glb,.gltf,.fbx', hidden: true, onchange: guard(async () => { const f = file.files?.[0]; file.value = ''; if (f) await newFrom('file', f); }) });
    left.append(h('h2', {}, 'Character'), sel, h('h2', {}, 'Animations'),
      h('input', { type: 'search', placeholder: 'Find…', 'aria-label': 'Find an animation', oninput: (e: Event) => { filter = (e.target as HTMLInputElement).value.trim().toLowerCase(); void drawList(); } }),
      (els.list = h('div', { class: 'list' })),
      h('h2', {}, 'New animation'),
      h('div', { class: 'row' }, button('ncopy', ['Copy of this'], () => newFrom('copy')), button('nmirror', ['Other hand'], () => newFrom('mirror')), button('nstand', ['From standing'], () => newFrom('stand')), button('nfile', ['From a file…'], () => file.click()), file),
      h('p', { class: 'hint' }, 'A file: GLB or FBX on the Mixamo skeleton (download from Mixamo "without skin").'));
  } else {
    const opt = (s: SceneDef): HTMLOptionElement => h('option', { value: s.id }, s.name);
    const sel: HTMLSelectElement = h('select', { 'aria-label': 'Stage or scene', onchange: guard(async (): Promise<void> => { if (!leave()) { sel.value = scene!.id; return; } await openScene(sel.value); }) },
      h('optgroup', { label: 'Every motion, by stage' }, ...CATALOGUE.map(opt)), h('optgroup', { label: 'Scenes set up as in the game' }, ...SCENES.map(opt)));
    els.scenesel = sel;
    const kindSel: HTMLSelectElement = h('select', { 'aria-label': 'Kind of motion', onchange: () => { kind = kindSel.value as Cat | ''; void drawList(); } });
    els.kind = kindSel;
    left.append(h('h2', {}, 'Stage'), sel, (els.scenenote = h('p', { class: 'hint' })),
      (els.kindrow = h('div', { class: 'stack' }, h('h2', {}, 'Kind of motion'), kindSel,
        h('input', { type: 'search', placeholder: 'Find: slap, Bips, punch…', 'aria-label': 'Find a motion', value: find, oninput: (e: Event) => { find = (e.target as HTMLInputElement).value.trim().toLowerCase(); void drawList(); } }))),
      h('h2', {}, 'Motions ', (els.count = h('small', {}))), (els.list = h('div', { class: 'list' })), (els.beatnote = h('p', { class: 'hint' })));
  }

  const view = h('div', { id: 'view' }, (els.what = h('div', { id: 'what' })), (els.status = h('div', { id: 'status', role: 'status' })));
  const track = (els.track = h('div', { id: 'track', 'aria-label': 'Timeline' }));
  let scrub = false, moving: number | null = null;
  const at = (e: PointerEvent): number => { const b = track.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)) * total(); };
  track.addEventListener('pointerdown', (e) => {
    track.setPointerCapture(e.pointerId); playing = false;
    // Alt and a key: the key itself is moved in time
    const f = doc && fig ? Math.round((at(e) - fig.start) * FPS) : -1, near = doc ? keysOf(doc.clip).find((k) => Math.abs(k - f) <= 1) : undefined;
    if (e.altKey && doc && near !== undefined) { moving = near; doc.undo.push(doc.clip); } else scrub = true;
    seek(at(e));
  });
  track.addEventListener('pointermove', (e) => {
    if (scrub) seek(at(e));
    else if (moving !== null && doc && fig) { const to = Math.round((at(e) - fig.start) * FPS), next = moveKey(doc.clip, moving, to); if (next !== doc.clip) { moving = Math.max(1, Math.min(doc.clip.frames - 2, to)); const ks = keysOf(next); moving = ks.reduce((b, k) => (Math.abs(k - to) < Math.abs(b - to) ? k : b), ks[0]); change(next, false); seek(fig.start + moving / FPS); } }
  });
  track.addEventListener('pointerup', () => { scrub = false; moving = null; });
  const sp = h('select', { 'aria-label': 'Speed', style: 'width:auto', onchange: () => { speed = +sp.value; } }, h('option', { value: '1' }, 'Full speed'), h('option', { value: '0.5' }, 'Half'), h('option', { value: '0.25' }, 'Quarter'));
  const time = h('div', { class: 'time' },
    h('div', { class: 'row' }, button('play', ['Play'], () => { playing = !playing; if (playing && t >= total() - 1e-3) t = 0; draw(); }, 'btn go'),
      button('pk', ['◀ key'], () => toKey(-1)), button('pf', ['◀'], () => step(-1)), button('nf', ['▶'], () => step(1)), button('nk', ['key ▶'], () => toKey(1)), sp, (els.frame = h('span', { id: 'frame' }))),
    track);
  const mid = h('div', { class: 'mid' }, view, time);

  const right = h('aside', { class: 'right' });
  if (tab === 'scenes') {
    right.append(
      (els.about = h('div', { class: 'stack' }, h('h2', {}, 'This motion'), (els.aboutbox = h('div', { class: 'stack' })),
        (els.wrong = h('textarea', { placeholder: 'What is wrong with it? (the hand goes through the cup, he turns too late…)', 'aria-label': 'What is wrong with this motion' })),
        h('div', { class: 'row' }, button('sendwrong', ['Note it for Claude'], sendWrong)))),
      h('h2', {}, 'Whose animation'), (els.who = h('div', { class: 'row' })),
      h('label', { class: 'hint' }, 'Starts at (seconds into the moment) ', (els.start = h('input', { type: 'number', step: '0.05', min: '0', max: '5', style: 'width:90px', onchange: () => { if (fig) { fig.start = Math.max(0, Math.round(+(els.start as HTMLInputElement).value * FPS) / FPS); seek(t); } } }))),
      (els.placing = h('div', { class: 'stack' }, h('h2', {}, 'Where they stand'),
        h('div', { class: 'row' }, button('placeit', ['Move this person'], () => { if (fig) { bone = null; stage.place(stage.placed === fig ? null : fig); els.placeit.setAttribute('aria-pressed', String(stage.placed === fig)); } }), button('savescene', ['Save the scene'], saveScene, 'btn go')),
        h('p', { class: 'hint' }, 'With "Move this person" on, Move slides him over the floor and Rotate turns him.'))),
      (els.mirrornote = h('p', { class: 'hint', hidden: true }, 'This is the mirrored copy of the animation: change it in the moment that plays it un-mirrored.')));
  }
  right.append(h('h2', {}, 'Change a joint'),
    h('div', { class: 'row' }, button('rotate', ['Rotate ', h('kbd', {}, 'R')], () => { mode = 'rotate'; stage.setMode(mode); draw(); }), button('move', ['Move ', h('kbd', {}, 'G')], () => { mode = 'move'; stage.setMode(mode); draw(); })),
    h('p', { class: 'hint' }, 'Click a dot on the body. Rotate turns that joint. Move works on the hips, hands and feet: the arm or leg bends to follow.'),
    h('label', { class: 'hint row' }, h('input', { type: 'checkbox', onchange: (e: Event) => { stage.fingers = (e.target as HTMLInputElement).checked; } }), 'Show the fingers'),
    h('h2', {}, 'A change goes'),
    h('div', { class: 'row' }, button('keys', ['To the keys beside it'], () => { reachMode = 'keys'; draw(); }), button('all', ['Through all of it'], () => { reachMode = 'all'; draw(); })),
    h('h2', {}, 'Keys'),
    h('div', { class: 'row' }, button('setkey', ['Set key ', h('kbd', {}, 'K')], setKey), button('delkey', ['Delete key'], delKey), button('copy', ['Copy pose'], copyPose), button('paste', ['Paste pose'], pastePose)),
    h('p', { class: 'hint' }, 'Copy takes the picked joint, or the whole pose if none is picked. Hold Alt and drag a key on the timeline to move it in time.'),
    h('div', { class: 'row' }, button('undo', ['Undo ', h('kbd', {}, 'Ctrl Z')], undo), button('redo', ['Redo'], redo)),
    h('h2', {}, 'Length'),
    h('div', { class: 'row' }, (els.len = h('input', { type: 'number', step: '0.05', min: '0.1', max: '30', style: 'width:90px', 'aria-label': 'Length in seconds', onchange: () => { if (doc) { const s = +(els.len as HTMLInputElement).value; if (s > 0.05) { change(resample(doc.clip, Math.round(s * FPS) + 1)); seek(Math.min(t, total())); } } } })), h('span', { class: 'hint' }, 'seconds')),
    h('div', { class: 'row' }, button('cutA', ['Start here'], () => { if (doc) { const f = frameOf(); change(trim(doc.clip, f, doc.clip.frames - 1)); seek(fig!.start); } }), button('cutB', ['End here'], () => { if (doc) change(trim(doc.clip, 0, frameOf())); }), button('loop', ['End as it starts'], () => { if (doc) change(closeLoop(doc.clip)); })),
    h('h2', {}, 'Save'),
    (els.scope = h('select', { 'aria-label': 'Who gets it', onchange: () => setScope((els.scope as HTMLSelectElement).value) }, h('option', { value: '*' }, 'For every character'), h('option', { value: 'one' }, 'Only this character'))),
    h('div', { class: 'row' }, button('draft', ['Save draft'], () => save(false)), button('submit', ['Submit to the game'], () => save(true), 'btn go')),
    h('div', { class: 'row' }, button('revert', ['Put the original back'], revert, 'btn danger'), button('remove', ['Remove'], remove, 'btn danger')),
    h('p', { class: 'hint' }, 'A draft stays in the studio. Submitted, the game plays it from its next load. Animations the game was built with can be changed and put back; the ones made here can be removed.'));

  app.replaceChildren(left, mid, right);
  if (!stage) {
    stage = new Stage(view);
    stage.onPick = (f, b) => {
      if (f && f !== fig && tab === 'scenes' && partDocs.has(f.id)) { choose(f); stage.pick(f, b); }
      bone = b; draw();
    };
    stage.onDrop = (f, bones, whole) => {
      if (whole || !doc || f !== fig) return;
      if (isMirror()) { showClips(); return void say('This is the mirrored copy: change the un-mirrored one', true); }
      const p: Pose = { rot: {} };
      for (const n of bones) p.rot[n] = f.bones.get(n)!.quaternion.toArray();
      if (bones.some(isHips)) { const k = f.hipH / (doc.clip.hipH || 1); p.hips = f.hips.position.toArray().map((v) => v / k); }
      change(setPose(doc.clip, frameOf(), p, reachMode));
    };
    stage.onFrame = (dt) => {
      if (playing) { t += dt * speed; if (t >= total()) t = 0; draw(); }
      if (stage.dragging) { playing = false; return; }
      const shown = playing ? t : Math.round(t * FPS) / FPS;
      for (const f of stage.figures) f.show(shown);
      stage.settle();
    };
  }
}
let canvasHost: HTMLElement | null = null;

function buildNotes(): void {
  app.className = 'notes';
  const wrap = h('div', { class: 'notes-wrap' });
  const byId = new Map(notes.map((n) => [n.id, n]));
  const all: NoteRow[] = [...DOUBTS.map((d) => ({ ...d, answer: byId.get(d.id)?.answer ?? '', status: byId.get(d.id)?.status ?? 'open', by: 'claude' })), ...notes.filter((n) => n.by !== 'claude' && !DOUBTS.some((d) => d.id === n.id))];
  const card = (n: NoteRow): HTMLElement => {
    const ans = h('textarea', { placeholder: 'Your answer, or what to fix…', 'aria-label': 'Answer' }); ans.value = n.answer;
    const st = h('select', { class: 'state', 'aria-label': 'State' }, h('option', { value: 'open' }, 'Open'), h('option', { value: 'answered' }, 'Answered'), h('option', { value: 'fixed' }, 'Fixed')); st.value = n.status;
    const el = h('div', { class: `note ${n.status}` });
    const keep = guard(async () => {
      if (ans.value.trim() && st.value === 'open') st.value = 'answered';
      await api('note', { id: n.id, topic: n.topic, text: n.text, answer: ans.value, status: st.value, by: n.by });
      n.answer = ans.value; n.status = st.value; el.className = `note ${n.status}`; msg.textContent = 'Saved';
      setTimeout(() => { msg.textContent = ''; }, 2500);
    });
    const msg = h('span', { class: 'hint', role: 'status' });
    el.append(h('div', { class: 'top' }, h('strong', {}, `${n.topic}${n.by === 'claude' ? ' · Claude asks' : ' · your note'}`), st), h('p', {}, n.text), ans,
      h('div', { class: 'row' }, h('button', { class: 'btn go', onclick: keep }, 'Save'), n.by !== 'claude' && h('button', { class: 'btn danger', onclick: guard(async () => { await api('unnote', { id: n.id }); await refresh(); buildNotes(); }) }, 'Delete'), msg));
    return el;
  };
  const topic = h('input', { type: 'text', placeholder: 'About (a stage, a place…)', 'aria-label': 'About' }), text = h('textarea', { placeholder: 'A note of your own: something wrong, something to change…', 'aria-label': 'Your note' });
  wrap.append(h('p', { class: 'hint' }, 'What Claude was unsure of while building the game, and what it assumed. Answer here and it is read at the start of the next piece of work. Open ones first.'),
    ...all.sort((a, b) => (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1)).map(card),
    h('div', { class: 'note' }, h('div', { class: 'top' }, h('strong', {}, 'Add a note')), topic, text, h('div', { class: 'row' }, h('button', { class: 'btn go', onclick: guard(async () => {
      if (!text.value.trim()) return;
      await api('note', { topic: topic.value || 'General', text: text.value, by: 'user' });
      await refresh(); buildNotes();
    }) }, 'Add'))));
  app.replaceChildren(wrap);
}

async function show(next: Tab): Promise<void> {
  if (next !== tab && tab !== 'notes' && !leave()) return;
  // the view (its canvas) outlives the panels around it
  const view = document.getElementById('view');
  if (view) canvasHost = view;
  tab = next; playing = false;
  for (const b of document.querySelectorAll<HTMLElement>('[data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
  if (tab === 'notes') { await refresh(); buildNotes(); return; }
  buildEditor();
  if (canvasHost && canvasHost !== document.getElementById('view')) {
    const fresh = document.getElementById('view')!, cv = canvasHost.querySelector('canvas');
    if (cv) { fresh.prepend(cv); stage.rehost(fresh); }
  }
  if (tab === 'anim') await openRig(rig); else await openScene(scene?.id ?? ALL[0].id);
}

function keys(e: KeyboardEvent): void {
  if (tab === 'notes' || /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) return;
  const k = e.key.toLowerCase(), cmd = e.metaKey || e.ctrlKey;
  if (cmd && k === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
  else if (cmd && k === 'c') copyPose();
  else if (cmd && k === 'v') pastePose();
  else if (cmd && k === 's') { e.preventDefault(); void guard(() => save(false))(); }
  else if (cmd) return;
  else if (k === 'r') els.rotate.click();
  else if (k === 'g') els.move.click();
  else if (k === 'k') setKey();
  else if (k === ' ') { e.preventDefault(); els.play.click(); }
  else if (k === 'arrowleft' || k === ',') step(-1);
  else if (k === 'arrowright' || k === '.') step(1);
  else if (k === 'escape') { bone = null; stage.pick(null, null); draw(); }
}

async function start(): Promise<void> {
  const me = await (await fetch('api/admin')).json().catch(() => ({ admin: false }));
  if (!me.admin) {
    const user = h('input', { type: 'text', placeholder: 'Admin user', autocomplete: 'username', 'aria-label': 'Admin user' }), pass = h('input', { type: 'password', placeholder: 'Password', autocomplete: 'current-password', 'aria-label': 'Password' }), msg = h('p', { class: 'hint', role: 'alert' });
    app.className = 'notes';
    app.replaceChildren(h('form', { id: 'login', onsubmit: async (e: Event) => {
      e.preventDefault();
      try { await api('login', { user: user.value, password: pass.value }, 'api/admin'); location.reload(); } catch { msg.textContent = 'That is not the admin\'s name and password.'; }
    } }, h('h2', {}, 'Studio'), h('p', { class: 'hint' }, 'Sign in as the admin.'), user, pass, h('button', { class: 'btn go' }, 'Sign in'), msg));
    return;
  }
  await refresh();
  for (const b of document.querySelectorAll<HTMLElement>('[data-tab]')) b.addEventListener('click', () => void guard(() => show(b.dataset.tab as Tab))());
  addEventListener('keydown', keys);
  addEventListener('beforeunload', (e) => { if ([...docs.values()].some((d) => d.dirty)) e.preventDefault(); });
  const want = new URLSearchParams(location.search).get('tab') as Tab | null;
  tab = want && ['anim', 'scenes', 'notes'].includes(want) ? want : 'scenes';
  for (const b of document.querySelectorAll<HTMLElement>('[data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === tab));
  if (tab === 'notes') buildNotes();
  else { buildEditor(); if (tab === 'anim') await openRig(rig); else await openScene(new URLSearchParams(location.search).get('scene') ?? ALL[0].id); }
  Object.assign(window, { __studio: { stage: () => stage, doc: () => doc, fig: () => fig, seek, setPose: (p: Pose) => doc && change(setPose(doc.clip, frameOf(), p, reachMode)), pick: (b: string) => { const n = [...fig!.bones.keys()].find((x) => x.endsWith(b)); if (n) { stage.pick(fig, n); bone = n; draw(); } }, save } });
}
void start().catch((e) => { app.textContent = `The studio could not start: ${(e as Error).message}`; });
