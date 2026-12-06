/*
 The fans' pressure (stage 2's crowd control): a bar under the mission box, its label over it. It fills as fans get on a
 VIP and drains as they are pushed off; red near the top. pressure(label, k) shows it (k 0..1); pressure(null) hides it.
*/

let root: HTMLDivElement | null = null;
let fill: HTMLDivElement | null = null;
let text: HTMLDivElement | null = null;

export function pressure(label: string | null, k = 0): void {
  if (!root) {
    root = document.createElement('div');
    root.style.cssText = 'position:fixed;left:50%;top:146px;transform:translateX(-50%);width:min(300px,70vw);pointer-events:none;z-index:18;' +
      'font:700 11px system-ui,sans-serif;letter-spacing:.5px;text-transform:uppercase;color:#f2c08a;text-shadow:0 1px 3px rgba(0,0,0,.8)';
    text = document.createElement('div');
    const bar = document.createElement('div');
    bar.style.cssText = 'margin-top:4px;height:10px;border-radius:6px;background:rgba(20,16,12,.72);overflow:hidden;border:1px solid rgba(255,255,255,.18)';
    fill = document.createElement('div');
    fill.style.cssText = 'height:100%;width:0;border-radius:6px;transition:width .15s linear,background .3s';
    bar.append(fill);
    root.append(text, bar);
    document.body.append(root);
  }
  root.hidden = label === null;
  if (label === null) return;
  const c = Math.max(0, Math.min(1, k));
  fill!.style.width = `${(c * 100).toFixed(1)}%`;
  fill!.style.background = c > 0.7 ? '#e5482f' : c > 0.4 ? '#f2992a' : '#f2c84a';
  text!.textContent = label;
}
