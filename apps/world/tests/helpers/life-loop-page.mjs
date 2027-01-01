// A small stand-in for a page, for the modules of the life loop: elements, focus, the few selectors they
// ask for, and events that travel as in a browser (window, document, element, and back).
const matchesPart = (node, part) => {
  if (part.startsWith('.')) return node.className.split(/\s+/).includes(part.slice(1));
  if (part.startsWith('#')) return node.id === part.slice(1);
  if (part === ':disabled') return node.disabled;
  if (part.startsWith(':not(')) return !matchesPart(node, part.slice(5, -1));
  if (part.startsWith('[')) {
    const [, name, , value] = /^\[([\w-]+)(="([^"]*)")?\]$/.exec(part), held = node.getAttribute(name);
    return held !== null && (value === undefined || held === value);
  }
  return node.tagName === part.toUpperCase();
};
const matches = (node, selector) => selector.split(',').some(one => one.trim().match(/:not\([^)]+\)|:[\w-]+|\[[^\]]+\]|[.#]?[\w-]+/g).every(part => matchesPart(node, part)));
const camel = name => name.replace(/-(\w)/g, (_, letter) => letter.toUpperCase());

class Target {
  listeners = [];
  addEventListener(type, handler, options) { this.listeners.push({ type, handler, capture: options === true || options?.capture === true }); }
  removeEventListener(type, handler) { this.listeners = this.listeners.filter(entry => entry.type !== type || entry.handler !== handler); }
  run(event, capture) { for (const entry of [...this.listeners]) if (entry.type === event.type && entry.capture === capture && !event.stoppedNow) entry.handler(event); }
}

class Node extends Target {
  constructor(page, tag) {
    super();
    Object.assign(this, { page, tagName: tag.toUpperCase(), children: [], parent: null, id: '', className: '', dataset: {}, style: {}, attributes: {}, hidden: false, disabled: false, tabIndex: 0, scrollTop: 0, offsetWidth: 0, text: '' });
    const node = this, names = () => node.className.split(/\s+/).filter(Boolean);
    this.classList = { contains: name => names().includes(name), toggle(name, on = !names().includes(name)) { node.className = [...names().filter(entry => entry !== name), ...on ? [name] : []].join(' '); return on; } };
  }
  get textContent() { return this.text + this.children.map(child => child.textContent).join(''); }
  set textContent(value) { this.replaceChildren(); this.text = String(value); }
  /** Enough for the two little drawings: every tag becomes a child, in order. */
  set innerHTML(markup) { this.replaceChildren(...[...markup.matchAll(/<([a-z]+)([^>]*)>/g)].map(([, tag, rest]) => Object.assign(new Node(this.page, tag), { className: /class="([^"]*)"/.exec(rest)?.[1] ?? '' }))); }
  append(...nodes) { for (const node of nodes) { node.remove(); node.parent = this; this.children.push(node); } }
  replaceChildren(...nodes) { for (const child of [...this.children]) child.remove(); this.text = ''; this.append(...nodes); }
  remove() { if (this.contains(this.page.doc.activeElement)) this.page.doc.activeElement = this.page.doc.body; if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this); this.parent = null; }
  get isConnected() { return this === this.page.doc.body || Boolean(this.parent?.isConnected); }
  setAttribute(name, value) { if (name.startsWith('data-')) this.dataset[camel(name.slice(5))] = String(value); else if (name === 'id') this.id = String(value); else this.attributes[name] = String(value); }
  getAttribute(name) { return (name.startsWith('data-') ? this.dataset[camel(name.slice(5))] : name === 'id' ? this.id || null : this.attributes[name]) ?? null; }
  removeAttribute(name) { if (name.startsWith('data-')) delete this.dataset[camel(name.slice(5))]; else delete this.attributes[name]; }
  contains(node) { for (let at = node; at; at = at.parent) if (at === this) return true; return false; }
  closest(selector) { for (let at = this; at; at = at.parent) if (matches(at, selector)) return at; return null; }
  *below() { for (const child of this.children) { yield child; yield* child.below(); } }
  querySelectorAll(selector) { return [...this.below()].filter(node => matches(node, selector)); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  focus() { this.page.doc.activeElement = this; }
  /** What a finger, a mouse or a screen reader does. A disabled button takes no click. */
  click() { return this.disabled ? null : this.page.send('click', this); }
  getContext() { return null; }
}

export function lifeLoopPage() {
  const page = { windowRef: new Target(), doc: new Target() }, { windowRef, doc } = page;
  Object.assign(doc, { hidden: false, focused: true, hasFocus: () => doc.focused, activeElement: null, pointerLockElement: null, createElement: tag => new Node(page, tag) });
  doc.body = doc.createElement('body'); doc.activeElement = doc.body;
  doc.querySelector = selector => doc.body.querySelector(selector);
  doc.getElementById = id => [...doc.body.below()].find(node => node.id === id) ?? null;
  /** Stopping an event lets the other listeners of the same target finish; stopping it at once does not. */
  page.send = (type, target, details = {}) => {
    const event = { type, target, defaultPrevented: false, stopped: false, stoppedNow: false, repeat: false,
      preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this.stopped = true; }, stopImmediatePropagation() { this.stopped = this.stoppedNow = true; }, ...details };
    const way = target === windowRef ? [windowRef] : [windowRef, doc];
    if (target !== windowRef && target !== doc) { const inside = []; for (let at = target; at; at = at.parent) inside.unshift(at); way.push(...inside); }
    for (const [node, capture] of [...way.map(node => [node, true]), ...way.reverse().map(node => [node, false])]) if (!event.stopped) node.run(event, capture);
    return event;
  };
  page.key = (code, details = {}) => page.send(details.up ? 'keyup' : 'keydown', details.target ?? doc.activeElement ?? doc.body, { code, key: { Escape: 'Escape', Tab: 'Tab' }[code] ?? code.replace('Key', '').toLowerCase(), ...details });
  return page;
}
