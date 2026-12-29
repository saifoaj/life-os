/* Moving around with the arrow keys, shared by the home screen and every tab.
   A page lists its controls as zones, top to bottom. The highlight goes to the nearest control in the
   direction pressed, and only leaves a zone at its edge, so a fixed bar never mixes with the list behind it. */
const Keys = {
  on: () => document.body.classList.contains('kbd'),
  mode(yes) { document.body.classList.toggle('kbd', yes); },
  all: (root, sel) => [...root.querySelectorAll(sel)].filter(el => el.getClientRects().length && !el.disabled),
  typing: el => !!el && el.matches('input:not([type=checkbox]):not([type=file]), textarea, select'),
  // a key that types something: letters, digits, accents, but not space
  prints: e => e.key.length === 1 && e.key !== ' ' && !e.metaKey && !e.ctrlKey,
  cmd: e => /Mac|iP/.test(navigator.platform) ? e.metaKey && !e.ctrlKey : e.ctrlKey,
  eat(e) { e.preventDefault(); e.stopImmediatePropagation(); },
  focus(el) {
    if (!el) return false;
    Keys.mode(true); el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest' });
    return true;
  },
  x: null, to: null,
  move(cur, key, zones) {
    const z = zones.findIndex(l => l.includes(cur));
    if (z < 0) return null;
    const a = cur.getBoundingClientRect(), box = new Map(), r = el => box.get(el) || box.set(el, el.getBoundingClientRect()).get(el);
    const same = (p, q) => Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > Math.min(p.height, q.height) / 2;
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const s = key === 'ArrowRight' ? 1 : -1, gap = el => s > 0 ? r(el).left - a.left : a.right - r(el).right;
      return zones[z].filter(el => el !== cur && same(r(el), a) && gap(el) > 2).sort((p, q) => gap(p) - gap(q))[0] || null;
    }
    const s = key === 'ArrowDown' ? 1 : -1;
    if (Keys.x == null || Keys.to !== cur) Keys.x = a.left + Math.min(a.width / 2, 60); // keep to one column while going up or down
    const edge = el => s > 0 ? r(el).top : -r(el).bottom, off = el => Math.max(0, r(el).left - Keys.x, Keys.x - r(el).right);
    const from = s > 0 ? a.bottom - 8 : -a.top - 8;
    for (let i = z; i >= 0 && i < zones.length; i += s) {
      const ahead = zones[i].filter(el => el !== cur && (i !== z || edge(el) >= from)).sort((p, q) => edge(p) - edge(q));
      if (!ahead.length) continue;
      const line = ahead.filter(el => same(r(el), r(ahead[0])));
      const best = line.find(el => el.matches('.cell.on, .tab.cur')) || line.find(el => el.matches('.cell.today')) || line.sort((p, q) => off(p) - off(q))[0];
      return Keys.to = best;
    }
    return null;
  },
  // Tab goes round inside an open sheet instead of wandering off behind it
  trap(e, root) {
    const l = Keys.all(root, 'button, input, textarea, select'), t = document.activeElement, i = l.indexOf(t);
    if (!l.length || (i >= 0 && i !== (e.shiftKey ? 0 : l.length - 1))) return;
    Keys.eat(e); Keys.focus(e.shiftKey ? l[l.length - 1] : l[0]);
  },
};
addEventListener('pointerdown', () => Keys.mode(false), true);
