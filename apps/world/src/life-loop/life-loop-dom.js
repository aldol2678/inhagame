// The two DOM helpers behind the panels and marks of the life loop. Text only ever goes in as text.
export function domKit(doc) {
  const el = (tag, className = "", text = null) => {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    if (text !== null) node.textContent = text;
    return node;
  };
  /** `key` lets a panel give the focus back to the same button after it has been drawn again. */
  const button = (className, text, onClick, { disabled = false, key = null, label = null } = {}) => {
    const node = el("button", className, text);
    node.type = "button";
    node.disabled = disabled;
    if (key) node.dataset.focus = key;
    if (label) node.setAttribute("aria-label", label);
    node.addEventListener("click", () => { if (!node.disabled) onClick(); });
    return node;
  };
  return { el, button };
}
