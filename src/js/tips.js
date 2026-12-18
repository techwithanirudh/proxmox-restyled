/** Tooltips sit centred above what they describe, like Kumo's, instead of hanging off the pointer. Wide targets such as a field or a row keep the pointer's side. */
export function installTips() {
  const p = Ext.tip.ToolTip.prototype,
    stock = p.getAlignRegion,
    GAP = 8;
  p.getAlignRegion = function () {
    const region = stock.apply(this, arguments),
      el = this.currentTarget?.dom;
    if (!el || this.trackMouse || this.anchor) {
      return region;
    }
    const t = el.getBoundingClientRect(),
      w = this.getWidth(),
      h = this.getHeight(),
      middle =
        t.width > 320
          ? (this.pointerEvent?.getX?.() ?? t.left + t.width / 2)
          : t.left + t.width / 2;
    const x = Math.round(
        Math.max(GAP, Math.min(middle - w / 2, innerWidth - w - GAP))
      ),
      y = Math.round(t.top - h - GAP >= GAP ? t.top - h - GAP : t.bottom + GAP);
    return new Ext.util.Region(y, x + w, y + h, x);
  };
}
