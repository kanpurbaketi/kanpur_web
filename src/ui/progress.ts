/*
 A job's progress (stage 2: Lallan's work on the generator): a ring filling round a label, low in the middle of the screen,
 over the subtitles. progress(label, k) shows it (k 0..1); progress(null) hides it.
*/

let root: HTMLDivElement | null = null;
let ring: HTMLDivElement | null = null;
let text: HTMLDivElement | null = null;

export function progress(label: string | null, k = 0): void {
  if (!root) {
    root = document.createElement('div');
    root.style.cssText = 'position:fixed;left:50%;bottom:22%;transform:translateX(-50%);display:flex;align-items:center;gap:12px;' +
      'padding:10px 16px 10px 10px;border-radius:999px;background:rgba(12,14,18,.72);color:#fff;font:600 15px system-ui,sans-serif;' +
      'pointer-events:none;z-index:30;box-shadow:0 4px 18px rgba(0,0,0,.35)';
    ring = document.createElement('div');
    ring.style.cssText = 'width:34px;height:34px;border-radius:50%;flex:none;-webkit-mask:radial-gradient(circle,transparent 11px,#000 12px);' +
      'mask:radial-gradient(circle,transparent 11px,#000 12px)';
    text = document.createElement('div');
    root.append(ring, text);
    document.body.append(root);
  }
  root.hidden = label === null;
  if (label === null) return;
  const deg = Math.round(Math.max(0, Math.min(1, k)) * 360);
  ring!.style.background = `conic-gradient(#ffb020 ${deg}deg, rgba(255,255,255,.18) ${deg}deg)`;
  text!.textContent = label;
}
