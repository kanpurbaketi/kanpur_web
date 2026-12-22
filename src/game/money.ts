/*
 Money: what each lead has in his pocket, in rupees, shown beside the life bar. Ramu has none (stage 1); Lallan has
 Rs 1,000 of his own from stage 2 and Rs 500 the mantri gives him at its end; Srinivas is given Rs 5,001 for saving the
 child (stage 3's end). It buys food at the street's stalls (food.ts), the only way the life bar fills again.
 Kept in this browser, a purse for each of them; a grant is given once (`grant` by its key), however often its stage
 is played. A later stage starts with what the earlier ones gave (`owed`), so a test start is not penniless.
*/
export type Who = 'ramu' | 'lallan' | 'srinivas';
const KEY = 'kanpur.money.v1';
interface Saved { purse: Record<string, number>; given: Record<string, boolean> }

/** what a stage gives its lead: at its start, at its end */
const GRANTS: { stage: number; who: Who; key: string; n: number; at: 'start' | 'end' }[] = [
  { stage: 2, who: 'lallan', key: 's2.own', n: 1000, at: 'start' },
  { stage: 2, who: 'lallan', key: 's2.mantri', n: 500, at: 'end' },
  { stage: 3, who: 'srinivas', key: 's3.reward', n: 5001, at: 'end' },
];

export class Wallet {
  private s: Saved = { purse: {}, given: {} };
  private el: HTMLElement | null = null;
  /** told of money given (a toast) */
  onGiven: ((n: number) => void) | null = null;

  constructor(readonly who: Who) {
    try { const j = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Saved>; this.s = { purse: j.purse ?? {}, given: j.given ?? {} }; } catch { /* no storage: an empty purse */ }
    const life = document.getElementById('life');
    if (life) {
      this.el = document.createElement('span');
      this.el.className = 'life-money';
      this.el.style.cssText = 'margin-left:6px;padding-left:8px;border-left:1px solid rgba(255,255,255,.35);color:#ffe08a;white-space:nowrap';
      life.append(this.el);
    }
    this.draw();
  }

  get value(): number { return this.s.purse[this.who] ?? 0; }

  add(n: number): void { this.s.purse[this.who] = Math.max(0, this.value + n); this.save(); }
  /** pay `n` if he has it */
  spend(n: number): boolean { if (this.value < n) return false; this.add(-n); return true; }

  /** a stage begun (`end` false) or finished: what it gives, once; and anything earlier stages should have given him */
  stage(n: number, end: boolean): void {
    for (const g of GRANTS) {
      if (g.who !== this.who || this.s.given[g.key]) continue;
      const due = g.stage < n || (g.stage === n && (g.at === 'start' || end));
      if (!due) continue;
      this.s.given[g.key] = true;
      this.add(g.n);
      if (g.stage === n) this.onGiven?.(g.n);
    }
  }

  private save(): void {
    try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch { /* not kept */ }
    this.draw();
  }
  private draw(): void { if (this.el) this.el.textContent = `₹ ${this.value.toLocaleString('en-IN')}`; }
}
