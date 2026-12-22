import { t, type Key } from '../i18n';
import type { Kind } from '../world/vendors';
import type { Health } from './health';
import type { Wallet } from './money';

/*
 Eating at the street's stalls (vendors.ts): the only way the life bar fills. Standing at a cart, on foot, the use key
 buys what it sells: its price out of his pocket (money.ts), its helping into the bar.
*/
export interface Stall { x: number; z: number; r: number; kind: Kind }
/** what each kind of stall sells: its price (Rs), what it gives back of the bar */
const MENU: Record<Kind, [price: number, heal: number]> = {
  chai: [10, 8], paan: [10, 5], chaat: [30, 25], panipuri: [20, 18], juice: [20, 15], fruit: [20, 15], momos: [50, 40], kulfi: [20, 12],
};
const CELL = 24;

export class Food {
  private cells = new Map<number, Stall[]>();
  private said = 0;

  constructor(stalls: Stall[], private wallet: Wallet, private health: Health, private where: () => { x: number; z: number } | null, private say: (line: string) => void) {
    for (const s of stalls) { const k = this.key(s.x, s.z); let l = this.cells.get(k); if (!l) this.cells.set(k, (l = [])); l.push(s); }
  }
  private key(x: number, z: number): number { return (Math.floor(x / CELL) + 4096) * 8192 + Math.floor(z / CELL) + 4096; }

  /** the stall he is standing at (null: none, or he is not on foot) */
  private near(): Stall | null {
    const p = this.where();
    if (!p) return null;
    let best: Stall | null = null, bd = Infinity;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of this.cells.get(this.key(p.x + i * CELL, p.z + j * CELL)) ?? []) {
      const d = Math.hypot(s.x - p.x, s.z - p.z) - s.r;
      if (d < 1.5 && d < bd) { bd = d; best = s; }
    }
    return best;
  }

  /** the offer on the use key, or null */
  tip(key: string): string | null {
    const s = this.near();
    if (!s || this.health.knockedOut) return null;
    const [price, heal] = MENU[s.kind];
    return t('food.tip', { key, what: t(`food.${s.kind}` as Key), price, n: heal });
  }

  /** the use key: buys and eats, if he is at a stall (true: the key was the stall's) */
  use(): boolean {
    const s = this.near();
    if (!s || this.health.knockedOut) return false;
    const [price, heal] = MENU[s.kind], what = t(`food.${s.kind}` as Key);
    const now = performance.now();
    if (now - this.said < 700) return true;
    this.said = now;
    if (this.health.value >= this.health.max) this.say(t('food.full'));
    else if (!this.wallet.spend(price)) this.say(t('food.short', { what, price }));
    else { this.health.heal(heal); this.say(t('food.ate', { what, price, n: heal })); }
    return true;
  }
}
