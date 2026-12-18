import { strip } from "./dom.js";
import { sentence } from "./strings.js";

/** What a loose piece of toolbar text says, without its colon. */
const text = (c) =>
  strip(c.text || c.html || c.autoEl?.cn || "").replace(/:$/, "");

/** Gives every field its label on top, in our wording, instead of the loose text Proxmox sets before it. */
export function labelFields(tb) {
  const items = tb.items.items.slice();
  items.forEach((c, i) => {
    const next = items[i + 1];
    if (
      c.xtype === "box" &&
      text(c) &&
      (next?.isXType("field") || next?.isXType("fieldcontainer"))
    ) {
      next.fieldLabel = text(c);
      c.addCls("pt-gone");
    }
    if (c.isButton && c.text) {
      c.setText(sentence(strip(c.text)));
    }
  });
  tb.query("field,fieldcontainer").forEach((f) => {
    if (f.fieldLabel) {
      f.setFieldLabel(sentence(strip(f.fieldLabel)));
    }
    if (f.store?.isStore) {
      f.getStore().each((r) => {
        const k = f.displayField,
          t = sentence(String(r.get(k)));
        if (t !== r.get(k)) {
          r.set(k, t, { silent: true });
        }
      });
    }
  });
}
