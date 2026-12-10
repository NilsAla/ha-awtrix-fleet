/**
 * @license
 * Copyright 2019 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const pt = globalThis, yt = pt.ShadowRoot && (pt.ShadyCSS === void 0 || pt.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, wt = Symbol(), At = /* @__PURE__ */ new WeakMap();
let Rt = class {
  constructor(t, i, s) {
    if (this._$cssResult$ = !0, s !== wt) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
    this.cssText = t, this.t = i;
  }
  get styleSheet() {
    let t = this.o;
    const i = this.t;
    if (yt && t === void 0) {
      const s = i !== void 0 && i.length === 1;
      s && (t = At.get(i)), t === void 0 && ((this.o = t = new CSSStyleSheet()).replaceSync(this.cssText), s && At.set(i, t));
    }
    return t;
  }
  toString() {
    return this.cssText;
  }
};
const Vt = (e) => new Rt(typeof e == "string" ? e : e + "", void 0, wt), W = (e, ...t) => {
  const i = e.length === 1 ? e[0] : t.reduce((s, a, r) => s + ((o) => {
    if (o._$cssResult$ === !0) return o.cssText;
    if (typeof o == "number") return o;
    throw Error("Value passed to 'css' function must be a 'css' function result: " + o + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
  })(a) + e[r + 1], e[0]);
  return new Rt(i, e, wt);
}, Zt = (e, t) => {
  if (yt) e.adoptedStyleSheets = t.map((i) => i instanceof CSSStyleSheet ? i : i.styleSheet);
  else for (const i of t) {
    const s = document.createElement("style"), a = pt.litNonce;
    a !== void 0 && s.setAttribute("nonce", a), s.textContent = i.cssText, e.appendChild(s);
  }
}, St = yt ? (e) => e : (e) => e instanceof CSSStyleSheet ? ((t) => {
  let i = "";
  for (const s of t.cssRules) i += s.cssText;
  return Vt(i);
})(e) : e;
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const { is: Gt, defineProperty: Xt, getOwnPropertyDescriptor: Jt, getOwnPropertyNames: Kt, getOwnPropertySymbols: Qt, getPrototypeOf: Yt } = Object, H = globalThis, Et = H.trustedTypes, te = Et ? Et.emptyScript : "", mt = H.reactiveElementPolyfillSupport, st = (e, t) => e, ht = { toAttribute(e, t) {
  switch (t) {
    case Boolean:
      e = e ? te : null;
      break;
    case Object:
    case Array:
      e = e == null ? e : JSON.stringify(e);
  }
  return e;
}, fromAttribute(e, t) {
  let i = e;
  switch (t) {
    case Boolean:
      i = e !== null;
      break;
    case Number:
      i = e === null ? null : Number(e);
      break;
    case Object:
    case Array:
      try {
        i = JSON.parse(e);
      } catch {
        i = null;
      }
  }
  return i;
} }, xt = (e, t) => !Gt(e, t), zt = { attribute: !0, type: String, converter: ht, reflect: !1, useDefault: !1, hasChanged: xt };
Symbol.metadata ?? (Symbol.metadata = Symbol("metadata")), H.litPropertyMetadata ?? (H.litPropertyMetadata = /* @__PURE__ */ new WeakMap());
let Q = class extends HTMLElement {
  static addInitializer(t) {
    this._$Ei(), (this.l ?? (this.l = [])).push(t);
  }
  static get observedAttributes() {
    return this.finalize(), this._$Eh && [...this._$Eh.keys()];
  }
  static createProperty(t, i = zt) {
    if (i.state && (i.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(t) && ((i = Object.create(i)).wrapped = !0), this.elementProperties.set(t, i), !i.noAccessor) {
      const s = Symbol(), a = this.getPropertyDescriptor(t, s, i);
      a !== void 0 && Xt(this.prototype, t, a);
    }
  }
  static getPropertyDescriptor(t, i, s) {
    const { get: a, set: r } = Jt(this.prototype, t) ?? { get() {
      return this[i];
    }, set(o) {
      this[i] = o;
    } };
    return { get: a, set(o) {
      const u = a == null ? void 0 : a.call(this);
      r == null || r.call(this, o), this.requestUpdate(t, u, s);
    }, configurable: !0, enumerable: !0 };
  }
  static getPropertyOptions(t) {
    return this.elementProperties.get(t) ?? zt;
  }
  static _$Ei() {
    if (this.hasOwnProperty(st("elementProperties"))) return;
    const t = Yt(this);
    t.finalize(), t.l !== void 0 && (this.l = [...t.l]), this.elementProperties = new Map(t.elementProperties);
  }
  static finalize() {
    if (this.hasOwnProperty(st("finalized"))) return;
    if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(st("properties"))) {
      const i = this.properties, s = [...Kt(i), ...Qt(i)];
      for (const a of s) this.createProperty(a, i[a]);
    }
    const t = this[Symbol.metadata];
    if (t !== null) {
      const i = litPropertyMetadata.get(t);
      if (i !== void 0) for (const [s, a] of i) this.elementProperties.set(s, a);
    }
    this._$Eh = /* @__PURE__ */ new Map();
    for (const [i, s] of this.elementProperties) {
      const a = this._$Eu(i, s);
      a !== void 0 && this._$Eh.set(a, i);
    }
    this.elementStyles = this.finalizeStyles(this.styles);
  }
  static finalizeStyles(t) {
    const i = [];
    if (Array.isArray(t)) {
      const s = new Set(t.flat(1 / 0).reverse());
      for (const a of s) i.unshift(St(a));
    } else t !== void 0 && i.push(St(t));
    return i;
  }
  static _$Eu(t, i) {
    const s = i.attribute;
    return s === !1 ? void 0 : typeof s == "string" ? s : typeof t == "string" ? t.toLowerCase() : void 0;
  }
  constructor() {
    super(), this._$Ep = void 0, this.isUpdatePending = !1, this.hasUpdated = !1, this._$Em = null, this._$Ev();
  }
  _$Ev() {
    var t;
    this._$ES = new Promise((i) => this.enableUpdating = i), this._$AL = /* @__PURE__ */ new Map(), this._$E_(), this.requestUpdate(), (t = this.constructor.l) == null || t.forEach((i) => i(this));
  }
  addController(t) {
    var i;
    (this._$EO ?? (this._$EO = /* @__PURE__ */ new Set())).add(t), this.renderRoot !== void 0 && this.isConnected && ((i = t.hostConnected) == null || i.call(t));
  }
  removeController(t) {
    var i;
    (i = this._$EO) == null || i.delete(t);
  }
  _$E_() {
    const t = /* @__PURE__ */ new Map(), i = this.constructor.elementProperties;
    for (const s of i.keys()) this.hasOwnProperty(s) && (t.set(s, this[s]), delete this[s]);
    t.size > 0 && (this._$Ep = t);
  }
  createRenderRoot() {
    const t = this.shadowRoot ?? this.attachShadow(this.constructor.shadowRootOptions);
    return Zt(t, this.constructor.elementStyles), t;
  }
  connectedCallback() {
    var t;
    this.renderRoot ?? (this.renderRoot = this.createRenderRoot()), this.enableUpdating(!0), (t = this._$EO) == null || t.forEach((i) => {
      var s;
      return (s = i.hostConnected) == null ? void 0 : s.call(i);
    });
  }
  enableUpdating(t) {
  }
  disconnectedCallback() {
    var t;
    (t = this._$EO) == null || t.forEach((i) => {
      var s;
      return (s = i.hostDisconnected) == null ? void 0 : s.call(i);
    });
  }
  attributeChangedCallback(t, i, s) {
    this._$AK(t, s);
  }
  _$ET(t, i) {
    var r;
    const s = this.constructor.elementProperties.get(t), a = this.constructor._$Eu(t, s);
    if (a !== void 0 && s.reflect === !0) {
      const o = (((r = s.converter) == null ? void 0 : r.toAttribute) !== void 0 ? s.converter : ht).toAttribute(i, s.type);
      this._$Em = t, o == null ? this.removeAttribute(a) : this.setAttribute(a, o), this._$Em = null;
    }
  }
  _$AK(t, i) {
    var r, o;
    const s = this.constructor, a = s._$Eh.get(t);
    if (a !== void 0 && this._$Em !== a) {
      const u = s.getPropertyOptions(a), h = typeof u.converter == "function" ? { fromAttribute: u.converter } : ((r = u.converter) == null ? void 0 : r.fromAttribute) !== void 0 ? u.converter : ht;
      this._$Em = a;
      const m = h.fromAttribute(i, u.type);
      this[a] = m ?? ((o = this._$Ej) == null ? void 0 : o.get(a)) ?? m, this._$Em = null;
    }
  }
  requestUpdate(t, i, s, a = !1, r) {
    var o;
    if (t !== void 0) {
      const u = this.constructor;
      if (a === !1 && (r = this[t]), s ?? (s = u.getPropertyOptions(t)), !((s.hasChanged ?? xt)(r, i) || s.useDefault && s.reflect && r === ((o = this._$Ej) == null ? void 0 : o.get(t)) && !this.hasAttribute(u._$Eu(t, s)))) return;
      this.C(t, i, s);
    }
    this.isUpdatePending === !1 && (this._$ES = this._$EP());
  }
  C(t, i, { useDefault: s, reflect: a, wrapped: r }, o) {
    s && !(this._$Ej ?? (this._$Ej = /* @__PURE__ */ new Map())).has(t) && (this._$Ej.set(t, o ?? i ?? this[t]), r !== !0 || o !== void 0) || (this._$AL.has(t) || (this.hasUpdated || s || (i = void 0), this._$AL.set(t, i)), a === !0 && this._$Em !== t && (this._$Eq ?? (this._$Eq = /* @__PURE__ */ new Set())).add(t));
  }
  async _$EP() {
    this.isUpdatePending = !0;
    try {
      await this._$ES;
    } catch (i) {
      Promise.reject(i);
    }
    const t = this.scheduleUpdate();
    return t != null && await t, !this.isUpdatePending;
  }
  scheduleUpdate() {
    return this.performUpdate();
  }
  performUpdate() {
    var s;
    if (!this.isUpdatePending) return;
    if (!this.hasUpdated) {
      if (this.renderRoot ?? (this.renderRoot = this.createRenderRoot()), this._$Ep) {
        for (const [r, o] of this._$Ep) this[r] = o;
        this._$Ep = void 0;
      }
      const a = this.constructor.elementProperties;
      if (a.size > 0) for (const [r, o] of a) {
        const { wrapped: u } = o, h = this[r];
        u !== !0 || this._$AL.has(r) || h === void 0 || this.C(r, void 0, o, h);
      }
    }
    let t = !1;
    const i = this._$AL;
    try {
      t = this.shouldUpdate(i), t ? (this.willUpdate(i), (s = this._$EO) == null || s.forEach((a) => {
        var r;
        return (r = a.hostUpdate) == null ? void 0 : r.call(a);
      }), this.update(i)) : this._$EM();
    } catch (a) {
      throw t = !1, this._$EM(), a;
    }
    t && this._$AE(i);
  }
  willUpdate(t) {
  }
  _$AE(t) {
    var i;
    (i = this._$EO) == null || i.forEach((s) => {
      var a;
      return (a = s.hostUpdated) == null ? void 0 : a.call(s);
    }), this.hasUpdated || (this.hasUpdated = !0, this.firstUpdated(t)), this.updated(t);
  }
  _$EM() {
    this._$AL = /* @__PURE__ */ new Map(), this.isUpdatePending = !1;
  }
  get updateComplete() {
    return this.getUpdateComplete();
  }
  getUpdateComplete() {
    return this._$ES;
  }
  shouldUpdate(t) {
    return !0;
  }
  update(t) {
    this._$Eq && (this._$Eq = this._$Eq.forEach((i) => this._$ET(i, this[i]))), this._$EM();
  }
  updated(t) {
  }
  firstUpdated(t) {
  }
};
Q.elementStyles = [], Q.shadowRootOptions = { mode: "open" }, Q[st("elementProperties")] = /* @__PURE__ */ new Map(), Q[st("finalized")] = /* @__PURE__ */ new Map(), mt == null || mt({ ReactiveElement: Q }), (H.reactiveElementVersions ?? (H.reactiveElementVersions = [])).push("2.1.2");
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const at = globalThis, It = (e) => e, ut = at.trustedTypes, Ct = ut ? ut.createPolicy("lit-html", { createHTML: (e) => e }) : void 0, Lt = "$lit$", q = `lit$${Math.random().toFixed(9).slice(2)}$`, Bt = "?" + q, ee = `<${Bt}>`, G = document, rt = () => G.createComment(""), nt = (e) => e === null || typeof e != "object" && typeof e != "function", kt = Array.isArray, ie = (e) => kt(e) || typeof (e == null ? void 0 : e[Symbol.iterator]) == "function", bt = `[ 	
\f\r]`, it = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, Tt = /-->/g, Pt = />/g, j = RegExp(`>|${bt}(?:([^\\s"'>=/]+)(${bt}*=${bt}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`, "g"), Nt = /'/g, Ut = /"/g, qt = /^(?:script|style|textarea|title)$/i, se = (e) => (t, ...i) => ({ _$litType$: e, strings: t, values: i }), n = se(1), Y = Symbol.for("lit-noChange"), x = Symbol.for("lit-nothing"), Dt = /* @__PURE__ */ new WeakMap(), V = G.createTreeWalker(G, 129);
function Ht(e, t) {
  if (!kt(e) || !e.hasOwnProperty("raw")) throw Error("invalid template strings array");
  return Ct !== void 0 ? Ct.createHTML(t) : t;
}
const ae = (e, t) => {
  const i = e.length - 1, s = [];
  let a, r = t === 2 ? "<svg>" : t === 3 ? "<math>" : "", o = it;
  for (let u = 0; u < i; u++) {
    const h = e[u];
    let m, p, l = -1, _ = 0;
    for (; _ < h.length && (o.lastIndex = _, p = o.exec(h), p !== null); ) _ = o.lastIndex, o === it ? p[1] === "!--" ? o = Tt : p[1] !== void 0 ? o = Pt : p[2] !== void 0 ? (qt.test(p[2]) && (a = RegExp("</" + p[2], "g")), o = j) : p[3] !== void 0 && (o = j) : o === j ? p[0] === ">" ? (o = a ?? it, l = -1) : p[1] === void 0 ? l = -2 : (l = o.lastIndex - p[2].length, m = p[1], o = p[3] === void 0 ? j : p[3] === '"' ? Ut : Nt) : o === Ut || o === Nt ? o = j : o === Tt || o === Pt ? o = it : (o = j, a = void 0);
    const g = o === j && e[u + 1].startsWith("/>") ? " " : "";
    r += o === it ? h + ee : l >= 0 ? (s.push(m), h.slice(0, l) + Lt + h.slice(l) + q + g) : h + q + (l === -2 ? u : g);
  }
  return [Ht(e, r + (e[i] || "<?>") + (t === 2 ? "</svg>" : t === 3 ? "</math>" : "")), s];
};
class ot {
  constructor({ strings: t, _$litType$: i }, s) {
    let a;
    this.parts = [];
    let r = 0, o = 0;
    const u = t.length - 1, h = this.parts, [m, p] = ae(t, i);
    if (this.el = ot.createElement(m, s), V.currentNode = this.el.content, i === 2 || i === 3) {
      const l = this.el.content.firstChild;
      l.replaceWith(...l.childNodes);
    }
    for (; (a = V.nextNode()) !== null && h.length < u; ) {
      if (a.nodeType === 1) {
        if (a.hasAttributes()) for (const l of a.getAttributeNames()) if (l.endsWith(Lt)) {
          const _ = p[o++], g = a.getAttribute(l).split(q), b = /([.?@])?(.*)/.exec(_);
          h.push({ type: 1, index: r, name: b[2], strings: g, ctor: b[1] === "." ? ne : b[1] === "?" ? oe : b[1] === "@" ? le : _t }), a.removeAttribute(l);
        } else l.startsWith(q) && (h.push({ type: 6, index: r }), a.removeAttribute(l));
        if (qt.test(a.tagName)) {
          const l = a.textContent.split(q), _ = l.length - 1;
          if (_ > 0) {
            a.textContent = ut ? ut.emptyScript : "";
            for (let g = 0; g < _; g++) a.append(l[g], rt()), V.nextNode(), h.push({ type: 2, index: ++r });
            a.append(l[_], rt());
          }
        }
      } else if (a.nodeType === 8) if (a.data === Bt) h.push({ type: 2, index: r });
      else {
        let l = -1;
        for (; (l = a.data.indexOf(q, l + 1)) !== -1; ) h.push({ type: 7, index: r }), l += q.length - 1;
      }
      r++;
    }
  }
  static createElement(t, i) {
    const s = G.createElement("template");
    return s.innerHTML = t, s;
  }
}
function tt(e, t, i = e, s) {
  var o, u;
  if (t === Y) return t;
  let a = s !== void 0 ? (o = i._$Co) == null ? void 0 : o[s] : i._$Cl;
  const r = nt(t) ? void 0 : t._$litDirective$;
  return (a == null ? void 0 : a.constructor) !== r && ((u = a == null ? void 0 : a._$AO) == null || u.call(a, !1), r === void 0 ? a = void 0 : (a = new r(e), a._$AT(e, i, s)), s !== void 0 ? (i._$Co ?? (i._$Co = []))[s] = a : i._$Cl = a), a !== void 0 && (t = tt(e, a._$AS(e, t.values), a, s)), t;
}
class re {
  constructor(t, i) {
    this._$AV = [], this._$AN = void 0, this._$AD = t, this._$AM = i;
  }
  get parentNode() {
    return this._$AM.parentNode;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  u(t) {
    const { el: { content: i }, parts: s } = this._$AD, a = ((t == null ? void 0 : t.creationScope) ?? G).importNode(i, !0);
    V.currentNode = a;
    let r = V.nextNode(), o = 0, u = 0, h = s[0];
    for (; h !== void 0; ) {
      if (o === h.index) {
        let m;
        h.type === 2 ? m = new lt(r, r.nextSibling, this, t) : h.type === 1 ? m = new h.ctor(r, h.name, h.strings, this, t) : h.type === 6 && (m = new de(r, this, t)), this._$AV.push(m), h = s[++u];
      }
      o !== (h == null ? void 0 : h.index) && (r = V.nextNode(), o++);
    }
    return V.currentNode = G, a;
  }
  p(t) {
    let i = 0;
    for (const s of this._$AV) s !== void 0 && (s.strings !== void 0 ? (s._$AI(t, s, i), i += s.strings.length - 2) : s._$AI(t[i])), i++;
  }
}
class lt {
  get _$AU() {
    var t;
    return ((t = this._$AM) == null ? void 0 : t._$AU) ?? this._$Cv;
  }
  constructor(t, i, s, a) {
    this.type = 2, this._$AH = x, this._$AN = void 0, this._$AA = t, this._$AB = i, this._$AM = s, this.options = a, this._$Cv = (a == null ? void 0 : a.isConnected) ?? !0;
  }
  get parentNode() {
    let t = this._$AA.parentNode;
    const i = this._$AM;
    return i !== void 0 && (t == null ? void 0 : t.nodeType) === 11 && (t = i.parentNode), t;
  }
  get startNode() {
    return this._$AA;
  }
  get endNode() {
    return this._$AB;
  }
  _$AI(t, i = this) {
    t = tt(this, t, i), nt(t) ? t === x || t == null || t === "" ? (this._$AH !== x && this._$AR(), this._$AH = x) : t !== this._$AH && t !== Y && this._(t) : t._$litType$ !== void 0 ? this.$(t) : t.nodeType !== void 0 ? this.T(t) : ie(t) ? this.k(t) : this._(t);
  }
  O(t) {
    return this._$AA.parentNode.insertBefore(t, this._$AB);
  }
  T(t) {
    this._$AH !== t && (this._$AR(), this._$AH = this.O(t));
  }
  _(t) {
    this._$AH !== x && nt(this._$AH) ? this._$AA.nextSibling.data = t : this.T(G.createTextNode(t)), this._$AH = t;
  }
  $(t) {
    var r;
    const { values: i, _$litType$: s } = t, a = typeof s == "number" ? this._$AC(t) : (s.el === void 0 && (s.el = ot.createElement(Ht(s.h, s.h[0]), this.options)), s);
    if (((r = this._$AH) == null ? void 0 : r._$AD) === a) this._$AH.p(i);
    else {
      const o = new re(a, this), u = o.u(this.options);
      o.p(i), this.T(u), this._$AH = o;
    }
  }
  _$AC(t) {
    let i = Dt.get(t.strings);
    return i === void 0 && Dt.set(t.strings, i = new ot(t)), i;
  }
  k(t) {
    kt(this._$AH) || (this._$AH = [], this._$AR());
    const i = this._$AH;
    let s, a = 0;
    for (const r of t) a === i.length ? i.push(s = new lt(this.O(rt()), this.O(rt()), this, this.options)) : s = i[a], s._$AI(r), a++;
    a < i.length && (this._$AR(s && s._$AB.nextSibling, a), i.length = a);
  }
  _$AR(t = this._$AA.nextSibling, i) {
    var s;
    for ((s = this._$AP) == null ? void 0 : s.call(this, !1, !0, i); t !== this._$AB; ) {
      const a = It(t).nextSibling;
      It(t).remove(), t = a;
    }
  }
  setConnected(t) {
    var i;
    this._$AM === void 0 && (this._$Cv = t, (i = this._$AP) == null || i.call(this, t));
  }
}
class _t {
  get tagName() {
    return this.element.tagName;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  constructor(t, i, s, a, r) {
    this.type = 1, this._$AH = x, this._$AN = void 0, this.element = t, this.name = i, this._$AM = a, this.options = r, s.length > 2 || s[0] !== "" || s[1] !== "" ? (this._$AH = Array(s.length - 1).fill(new String()), this.strings = s) : this._$AH = x;
  }
  _$AI(t, i = this, s, a) {
    const r = this.strings;
    let o = !1;
    if (r === void 0) t = tt(this, t, i, 0), o = !nt(t) || t !== this._$AH && t !== Y, o && (this._$AH = t);
    else {
      const u = t;
      let h, m;
      for (t = r[0], h = 0; h < r.length - 1; h++) m = tt(this, u[s + h], i, h), m === Y && (m = this._$AH[h]), o || (o = !nt(m) || m !== this._$AH[h]), m === x ? t = x : t !== x && (t += (m ?? "") + r[h + 1]), this._$AH[h] = m;
    }
    o && !a && this.j(t);
  }
  j(t) {
    t === x ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, t ?? "");
  }
}
class ne extends _t {
  constructor() {
    super(...arguments), this.type = 3;
  }
  j(t) {
    this.element[this.name] = t === x ? void 0 : t;
  }
}
class oe extends _t {
  constructor() {
    super(...arguments), this.type = 4;
  }
  j(t) {
    this.element.toggleAttribute(this.name, !!t && t !== x);
  }
}
class le extends _t {
  constructor(t, i, s, a, r) {
    super(t, i, s, a, r), this.type = 5;
  }
  _$AI(t, i = this) {
    if ((t = tt(this, t, i, 0) ?? x) === Y) return;
    const s = this._$AH, a = t === x && s !== x || t.capture !== s.capture || t.once !== s.once || t.passive !== s.passive, r = t !== x && (s === x || a);
    a && this.element.removeEventListener(this.name, this, s), r && this.element.addEventListener(this.name, this, t), this._$AH = t;
  }
  handleEvent(t) {
    var i;
    typeof this._$AH == "function" ? this._$AH.call(((i = this.options) == null ? void 0 : i.host) ?? this.element, t) : this._$AH.handleEvent(t);
  }
}
class de {
  constructor(t, i, s) {
    this.element = t, this.type = 6, this._$AN = void 0, this._$AM = i, this.options = s;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  _$AI(t) {
    tt(this, t);
  }
}
const ft = at.litHtmlPolyfillSupport;
ft == null || ft(ot, lt), (at.litHtmlVersions ?? (at.litHtmlVersions = [])).push("3.3.3");
const ce = (e, t, i) => {
  const s = (i == null ? void 0 : i.renderBefore) ?? t;
  let a = s._$litPart$;
  if (a === void 0) {
    const r = (i == null ? void 0 : i.renderBefore) ?? null;
    s._$litPart$ = a = new lt(t.insertBefore(rt(), r), r, void 0, i ?? {});
  }
  return a._$AI(e), a;
};
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const Z = globalThis;
class N extends Q {
  constructor() {
    super(...arguments), this.renderOptions = { host: this }, this._$Do = void 0;
  }
  createRenderRoot() {
    var i;
    const t = super.createRenderRoot();
    return (i = this.renderOptions).renderBefore ?? (i.renderBefore = t.firstChild), t;
  }
  update(t) {
    const i = this.render();
    this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(t), this._$Do = ce(i, this.renderRoot, this.renderOptions);
  }
  connectedCallback() {
    var t;
    super.connectedCallback(), (t = this._$Do) == null || t.setConnected(!0);
  }
  disconnectedCallback() {
    var t;
    super.disconnectedCallback(), (t = this._$Do) == null || t.setConnected(!1);
  }
  render() {
    return Y;
  }
}
var Ot;
N._$litElement$ = !0, N.finalized = !0, (Ot = Z.litElementHydrateSupport) == null || Ot.call(Z, { LitElement: N });
const $t = Z.litElementPolyfillSupport;
$t == null || $t({ LitElement: N });
(Z.litElementVersions ?? (Z.litElementVersions = [])).push("4.2.2");
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const F = (e) => (t, i) => {
  i !== void 0 ? i.addInitializer(() => {
    customElements.define(e, t);
  }) : customElements.define(e, t);
};
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const pe = { attribute: !0, type: String, converter: ht, reflect: !1, hasChanged: xt }, he = (e = pe, t, i) => {
  const { kind: s, metadata: a } = i;
  let r = globalThis.litPropertyMetadata.get(a);
  if (r === void 0 && globalThis.litPropertyMetadata.set(a, r = /* @__PURE__ */ new Map()), s === "setter" && ((e = Object.create(e)).wrapped = !0), r.set(i.name, e), s === "accessor") {
    const { name: o } = i;
    return { set(u) {
      const h = t.get.call(this);
      t.set.call(this, u), this.requestUpdate(o, h, e, !0, u);
    }, init(u) {
      return u !== void 0 && this.C(o, void 0, e, u), u;
    } };
  }
  if (s === "setter") {
    const { name: o } = i;
    return function(u) {
      const h = this[o];
      t.call(this, u), this.requestUpdate(o, h, e, !0, u);
    };
  }
  throw Error("Unsupported decorator location: " + s);
};
function v(e) {
  return (t, i) => typeof i == "object" ? he(e, t, i) : ((s, a, r) => {
    const o = a.hasOwnProperty(r);
    return a.constructor.createProperty(r, s), o ? Object.getOwnPropertyDescriptor(a, r) : void 0;
  })(e, t, i);
}
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
function c(e) {
  return v({ ...e, state: !0, attribute: !1 });
}
const Mt = {
  de: {
    brand: "AWTRIX Fleet",
    nav_clocks: "Uhren",
    nav_content: "Inhalte",
    nav_notifications: "Notifications",
    nav_schedule: "Zeitplan",
    nav_icons: "Icons",
    nav_settings: "Einstellungen",
    scan_network: "Netzwerk durchsuchen",
    scanning: "Suche läuft …",
    add_clock_manual: "Uhr per IP hinzufügen",
    online: "Online",
    offline: "Offline",
    update_available: "Update verfügbar",
    up_to_date: "Aktuell",
    active_app: "Aktuelle Anzeige",
    source_label: "Quelle",
    details: "Details öffnen",
    identify: "Welche ist es?",
    identifying: "Blinkt …",
    inbox_title: "Neue Uhren gefunden",
    inbox_subtitle: "Klicke auf Einrichten, um die Uhr Schritt für Schritt in deine Flotte zu übernehmen.",
    adopt_btn: "Übernehmen",
    setup_btn: "Einrichten",
    empty_title: "Noch keine AWTRIX-Uhr eingerichtet",
    empty_desc: "Du brauchst kein MQTT-Wissen – der Assistent richtet deine Uhr in wenigen Klicks ein.",
    empty_step1: "1. AWTRIX NG auf deine Ulanzi TC001/TC002 flashen (Web-Flasher öffnen).",
    empty_step2: "2. Uhr ins WLAN bringen – danach taucht sie automatisch hier auf.",
    empty_step3: "3. Oder klicke auf „Netzwerk durchsuchen“ bzw. gib die IP direkt ein.",
    open_flasher: "AWTRIX NG Web-Flasher",
    back_to_clocks: "Zurück zu allen Uhren",
    test_on_clock: "Auf der Uhr testen",
    test_placeholder: "Hallo von AWTRIX Fleet",
    send_test: "Jetzt testen",
    firmware_title: "Firmware",
    firmware_install: "Jetzt aktualisieren",
    firmware_installing: "Update wird installiert …",
    firmware_webui: "Im Web-UI der Uhr öffnen",
    security_title: "Sicherheit",
    security_active: "Automatischer Schutz aktiv (eigene Zugangsdaten pro Uhr)",
    security_inactive: "Noch nicht geschützt",
    rotate_auth: "Zugangsdaten erneuern",
    rotation_title: "Apps in der Rotation",
    logs_title: "Protokoll (Logs)",
    logs_all_levels: "Alle Stufen",
    logs_search: "Im Protokoll suchen …",
    logs_empty: "Noch keine Protokolleinträge für diesen Filter.",
    logs_load_more: "Ältere Einträge laden",
    expert_section: "Experten-Ansicht (Rohdaten)",
    inventory_title: "Vorhandene Automationen & Skripte",
    inventory_subtitle: "Automatisch erkannt (nur lesend). Zeigt, welche bestehenden Automationen deine Uhren ansteuern.",
    inventory_rescan: "Neu scannen",
    inventory_search: "Nach Name, App oder Uhr filtern …",
    inventory_hardcoded_banner: "Hinweis: Einige Automationen verwenden noch fest eingetragene alte Netzwerknamen. Vor einer Umbenennung bitte umstellen.",
    inventory_open_editor: "In HA bearbeiten",
    inventory_empty: "Keine bestehenden AWTRIX-Automationen oder -Skripte gefunden.",
    inventory_apps: "Apps",
    inventory_clocks: "Ziel-Uhren",
    inventory_last_run: "Zuletzt ausgelöst",
    inventory_never: "noch nie",
    inventory_active: "Aktiv",
    inventory_disabled: "Deaktiviert",
    settings_title: "Einstellungen",
    settings_subtitle: "Grundeinstellungen für deine Uhren-Flotte.",
    settings_retention: "Protokoll-Aufbewahrung (Tage)",
    settings_retention_help: "Ältere Einträge werden automatisch aus der Datenbank bereinigt.",
    settings_expert: "Expertenmodus",
    settings_expert_help: "Zeigt zusätzlich Rohdaten, technische Adressen (Topics) und JSON-Nachrichten an.",
    settings_advanced: "Erweitert (Standard-Verbindung für fabrikneue Uhren)",
    settings_mqtt_host: "Adresse des MQTT-Servers",
    settings_mqtt_port: "Port",
    settings_mqtt_user: "Benutzername",
    settings_mqtt_pass: "Passwort (leer lassen, um aktuelles zu behalten)",
    settings_udp: "Netzwerk-Suchadresse (UDP-Broadcast)",
    settings_storage: "Speicherorte (nur lesend)",
    settings_save: "Einstellungen speichern",
    settings_saved: "Einstellungen gespeichert.",
    settings_unsaved: "Du hast ungespeicherte Änderungen.",
    wizard_title: "Uhr einrichten",
    wizard_adopt_title: "Bestehende Uhr übernehmen",
    wizard_step_connect: "1. Prüfen",
    wizard_step_room: "2. Raum & Name",
    wizard_step_review: "3. Prüfen & Anwenden",
    wizard_step_done: "4. Fertig",
    wizard_ip_label: "IP-Adresse der Uhr",
    wizard_inspect_btn: "Uhr prüfen",
    wizard_room_label: "In welchem Raum steht die Uhr?",
    wizard_position_label: "Position im Raum (optional, z. B. Sofa)",
    wizard_name_label: "Anzeigename in Home Assistant",
    wizard_netname_label: "Name der Uhr im Netzwerk",
    wizard_netname_help: "Nur Kleinbuchstaben, Zahlen und Bindestriche (z. B. wz-awtrix).",
    wizard_auth_label: "Uhr automatisch mit eigenen Zugangsdaten absichern (empfohlen)",
    wizard_collision_warn: "Dieser Netzwerkname ist bereits vergeben – bitte Position ergänzen oder Namen anpassen.",
    wizard_diff_title: "Geplante Änderungen an der Uhr",
    wizard_migration_warn: "Achtung: Diese Automationen sprechen noch den alten Netzwerknamen direkt an:",
    wizard_apply_btn: "Änderungen anwenden & prüfen",
    wizard_applying: "Wird angewendet & geprüft (Rollback bei Fehler aktiv) …",
    wizard_success: "Uhr erfolgreich eingerichtet und geprüft!",
    wizard_rollback: "Prüfung fehlgeschlagen – der vorherige Zustand wurde automatisch wiederhergestellt.",
    confirm_title: "Bitte bestätigen",
    confirm_cancel: "Abbrechen",
    confirm_ok: "Fortfahren",
    phase2_badge: "Kommt in Phase 2",
    phase2_content_title: "Einfacher Feed-Editor & Migrationsassistent",
    phase2_content_desc: "Ab Phase 2 legst du hier ohne MQTT-Wissen neue Anzeigen für Sensoren an, sortierst die Rotation per Drag & Drop und übernimmst bestehende Automationen mit einem Klick.",
    phase2_notif_title: "Einsteigerfreundliche Notifications",
    phase2_notif_desc: "Auslöser per Zustand, Grenzwert oder bestehender Automation, Text mit verschiebbaren Live-Bausteinen statt Jinja, Dauer/Wiederholung/Verschwinden und kompletter Verlauf.",
    phase2_schedule_title: "Zeitplan – Was läuft wann auf welcher Uhr?",
    phase2_schedule_desc: "Tagesübersicht über alle Uhren mit Verlauf, Prognose und Klick-zur-Quelle.",
    phase2_icons_title: "Icon-Bibliothek & LaMetric-Import",
    phase2_icons_desc: "Zentrale Icon-Sammlung mit LaMetric-Suche und automatischem Abgleich auf alle Uhren.",
    cancel: "Abbrechen",
    next: "Weiter",
    back: "Zurück",
    close: "Schließen"
  },
  en: {
    brand: "AWTRIX Fleet",
    nav_clocks: "Clocks",
    nav_content: "Content",
    nav_notifications: "Notifications",
    nav_schedule: "Schedule",
    nav_icons: "Icons",
    nav_settings: "Settings",
    scan_network: "Scan network",
    scanning: "Scanning…",
    add_clock_manual: "Add clock by IP",
    online: "Online",
    offline: "Offline",
    update_available: "Update available",
    up_to_date: "Up to date",
    active_app: "Now showing",
    source_label: "Source",
    details: "Open details",
    identify: "Which clock is this?",
    identifying: "Blinking…",
    inbox_title: "New clocks found",
    inbox_subtitle: "Click Set up to guide this clock into your fleet step by step.",
    adopt_btn: "Adopt",
    setup_btn: "Set up",
    empty_title: "No AWTRIX clock set up yet",
    empty_desc: "No MQTT knowledge needed – the wizard guides you through setup in a few clicks.",
    empty_step1: "1. Flash AWTRIX NG onto your Ulanzi TC001/TC002 using the Web Flasher.",
    empty_step2: "2. Connect the clock to Wi-Fi – it will appear here automatically.",
    empty_step3: "3. Or click 'Scan network' or enter the clock's IP address manually.",
    open_flasher: "AWTRIX NG Web Flasher",
    back_to_clocks: "Back to all clocks",
    test_on_clock: "Test on clock",
    test_placeholder: "Hello from AWTRIX Fleet",
    send_test: "Send test",
    firmware_title: "Firmware",
    firmware_install: "Update now",
    firmware_installing: "Installing update…",
    firmware_webui: "Open clock Web UI",
    security_title: "Security",
    security_active: "Automatic protection enabled (unique credentials per clock)",
    security_inactive: "Not protected yet",
    rotate_auth: "Rotate credentials",
    rotation_title: "Apps in rotation",
    logs_title: "Logs",
    logs_all_levels: "All levels",
    logs_search: "Search logs…",
    logs_empty: "No log entries match this filter yet.",
    logs_load_more: "Load older entries",
    expert_section: "Expert view (raw data)",
    inventory_title: "Existing automations & scripts",
    inventory_subtitle: "Detected automatically (read-only). Shows which existing automations target your clocks.",
    inventory_rescan: "Rescan",
    inventory_search: "Filter by name, app, or clock…",
    inventory_hardcoded_banner: "Note: Some automations still hardcode an old network name. Update them before renaming.",
    inventory_open_editor: "Edit in HA",
    inventory_empty: "No existing AWTRIX automations or scripts found.",
    inventory_apps: "Apps",
    inventory_clocks: "Target clocks",
    inventory_last_run: "Last triggered",
    inventory_never: "never",
    inventory_active: "Active",
    inventory_disabled: "Disabled",
    settings_title: "Settings",
    settings_subtitle: "General settings for your clock fleet.",
    settings_retention: "Log retention (days)",
    settings_retention_help: "Older log entries are automatically pruned from the database.",
    settings_expert: "Expert mode",
    settings_expert_help: "Additionally shows raw JSON data, technical topics, and payloads.",
    settings_advanced: "Advanced (default connection for brand-new clocks)",
    settings_mqtt_host: "MQTT server address",
    settings_mqtt_port: "Port",
    settings_mqtt_user: "Username",
    settings_mqtt_pass: "Password (leave empty to keep current)",
    settings_udp: "Network scan address (UDP broadcast)",
    settings_storage: "Storage locations (read-only)",
    settings_save: "Save settings",
    settings_saved: "Settings saved.",
    settings_unsaved: "You have unsaved changes.",
    wizard_title: "Set up clock",
    wizard_adopt_title: "Adopt existing clock",
    wizard_step_connect: "1. Check",
    wizard_step_room: "2. Room & name",
    wizard_step_review: "3. Review & apply",
    wizard_step_done: "4. Done",
    wizard_ip_label: "Clock IP address",
    wizard_inspect_btn: "Check clock",
    wizard_room_label: "Which room is this clock in?",
    wizard_position_label: "Position in room (optional, e.g. Sofa)",
    wizard_name_label: "Display name in Home Assistant",
    wizard_netname_label: "Clock name on the network",
    wizard_netname_help: "Lowercase letters, numbers, and hyphens only (e.g. wz-awtrix).",
    wizard_auth_label: "Automatically secure clock with generated credentials (recommended)",
    wizard_collision_warn: "This network name is already in use – please add a position or change the name.",
    wizard_diff_title: "Planned changes on the clock",
    wizard_migration_warn: "Warning: These automations still hardcode the old network name:",
    wizard_apply_btn: "Apply & verify",
    wizard_applying: "Applying & verifying (automatic rollback enabled)…",
    wizard_success: "Clock set up and verified!",
    wizard_rollback: "Verification failed – previous state was restored automatically.",
    confirm_title: "Please confirm",
    confirm_cancel: "Cancel",
    confirm_ok: "Continue",
    phase2_badge: "Coming in Phase 2",
    phase2_content_title: "Beginner Feed Editor & Migration Assistant",
    phase2_content_desc: "In Phase 2 you will create sensor displays without MQTT knowledge, reorder rotations via drag & drop, and migrate existing automations with one click.",
    phase2_notif_title: "Beginner-friendly Notifications",
    phase2_notif_desc: "Trigger by state, threshold, or existing automation, build messages with movable live tokens instead of Jinja, configure duration/repeat/dismiss, and inspect history.",
    phase2_schedule_title: "Schedule – What runs when on which clock?",
    phase2_schedule_desc: "Daily timeline across all clocks with history, forecast, and click-to-source.",
    phase2_icons_title: "Icon Library & LaMetric Import",
    phase2_icons_desc: "Central icon catalog with LaMetric search and automatic sync across all clocks.",
    cancel: "Cancel",
    next: "Next",
    back: "Back",
    close: "Close"
  }
};
function ue(e) {
  return e != null && e.toLowerCase().startsWith("en") ? "en" : "de";
}
function d(e, t) {
  return Mt[e][t] ?? Mt.en[t] ?? t;
}
const B = W`
  :host {
    display: block;
    color: var(--primary-text-color, #212121);
    font-family: var(--paper-font-body1_-_font-family, Roboto, system-ui, -apple-system, sans-serif);
    --af-bg: var(--primary-background-color, #fafafa);
    --af-card: var(--card-background-color, #ffffff);
    --af-surface: var(--secondary-background-color, #f1f3f5);
    --af-border: var(--divider-color, rgba(127, 127, 127, 0.24));
    --af-text: var(--primary-text-color, #212121);
    --af-muted: var(--secondary-text-color, #5f6368);
    --af-primary: var(--primary-color, #03a9f4);
    --af-primary-text: var(--text-primary-color, #ffffff);
    --af-success: var(--success-color, #2e7d32);
    --af-warning: var(--warning-color, #ed6c02);
    --af-error: var(--error-color, #d32f2f);
    --af-radius: var(--ha-card-border-radius, 12px);
    --af-transition: 180ms ease;
  }

  @media (prefers-reduced-motion: reduce) {
    :host {
      --af-transition: 0ms;
    }
    *, *::before, *::after {
      transition-duration: 0ms !important;
      animation-duration: 0ms !important;
    }
  }

  * {
    box-sizing: border-box;
  }

  .card {
    background: var(--af-card);
    border: 1px solid var(--af-border);
    border-radius: var(--af-radius);
    padding: 20px;
    transition: border-color var(--af-transition), box-shadow var(--af-transition);
  }

  .card-hover:hover {
    border-color: var(--af-primary);
  }

  h1, h2, h3 {
    margin: 0;
    font-weight: 600;
    color: var(--af-text);
  }

  h1 {
    font-size: 1.5rem;
    line-height: 1.3;
  }

  h2 {
    font-size: 1.125rem;
    line-height: 1.35;
  }

  h3 {
    font-size: 0.98rem;
  }

  p {
    margin: 0;
    line-height: 1.5;
  }

  .muted {
    color: var(--af-muted);
    font-size: 0.875rem;
  }

  .row {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }

  .between {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .stack {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .grid-2 {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
    gap: 16px;
  }

  button, .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-height: 44px;
    padding: 0 16px;
    border-radius: 10px;
    border: 1px solid var(--af-border);
    background: var(--af-surface);
    color: var(--af-text);
    font-size: 0.9rem;
    font-weight: 500;
    cursor: pointer;
    text-decoration: none;
    transition: background var(--af-transition), border-color var(--af-transition), opacity var(--af-transition);
  }

  button:hover:not(:disabled), .btn:hover {
    border-color: var(--af-primary);
  }

  button:focus-visible, .btn:focus-visible, input:focus-visible, select:focus-visible, a:focus-visible {
    outline: 2px solid var(--af-primary);
    outline-offset: 2px;
  }

  button:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .btn-primary {
    background: var(--af-primary);
    color: var(--af-primary-text);
    border-color: var(--af-primary);
  }

  .btn-primary:hover:not(:disabled) {
    opacity: 0.92;
  }

  .btn-danger {
    background: transparent;
    color: var(--af-error);
    border-color: var(--af-error);
  }

  .btn-ghost {
    background: transparent;
    border-color: transparent;
  }

  .badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 0.78rem;
    font-weight: 600;
    border: 1px solid var(--af-border);
    background: var(--af-surface);
    color: var(--af-text);
    white-space: nowrap;
  }

  .badge-ok {
    border-color: color-mix(in srgb, var(--af-success) 45%, transparent);
    background: color-mix(in srgb, var(--af-success) 15%, transparent);
    color: var(--af-success);
  }

  .badge-warn {
    border-color: color-mix(in srgb, var(--af-warning) 50%, transparent);
    background: color-mix(in srgb, var(--af-warning) 15%, transparent);
    color: var(--af-warning);
  }

  .badge-err {
    border-color: color-mix(in srgb, var(--af-error) 50%, transparent);
    background: color-mix(in srgb, var(--af-error) 15%, transparent);
    color: var(--af-error);
  }

  .badge-accent {
    border-color: color-mix(in srgb, var(--af-primary) 50%, transparent);
    background: color-mix(in srgb, var(--af-primary) 15%, transparent);
    color: var(--af-primary);
  }

  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: currentColor;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .field label {
    font-size: 0.875rem;
    font-weight: 500;
    color: var(--af-text);
  }

  input[type="text"],
  input[type="number"],
  input[type="password"],
  input[type="search"],
  select {
    min-height: 44px;
    padding: 0 12px;
    border-radius: 10px;
    border: 1px solid var(--af-border);
    background: var(--af-surface);
    color: var(--af-text);
    font-size: 0.94rem;
    width: 100%;
  }

  details {
    border: 1px solid var(--af-border);
    border-radius: 10px;
    padding: 12px 14px;
    background: var(--af-surface);
  }

  summary {
    cursor: pointer;
    font-weight: 500;
    min-height: 36px;
    display: flex;
    align-items: center;
  }

  .banner {
    border-radius: var(--af-radius);
    padding: 14px 16px;
    border: 1px solid var(--af-border);
    background: var(--af-surface);
  }

  .banner-warn {
    border-color: color-mix(in srgb, var(--af-warning) 55%, transparent);
    background: color-mix(in srgb, var(--af-warning) 12%, var(--af-card));
  }

  .banner-accent {
    border-color: color-mix(in srgb, var(--af-primary) 55%, transparent);
    background: color-mix(in srgb, var(--af-primary) 10%, var(--af-card));
  }

  .banner-err {
    border-color: color-mix(in srgb, var(--af-error) 55%, transparent);
    background: color-mix(in srgb, var(--af-error) 12%, var(--af-card));
  }

  code, pre {
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 0.82rem;
  }

  pre {
    margin: 8px 0 0;
    padding: 12px;
    border-radius: 8px;
    background: var(--af-bg);
    border: 1px solid var(--af-border);
    overflow-x: auto;
    max-height: 280px;
  }

  @media (max-width: 720px) {
    .grid-2 {
      grid-template-columns: 1fr;
    }
    .card {
      padding: 16px;
    }
  }
`;
var _e = Object.defineProperty, ge = Object.getOwnPropertyDescriptor, O = (e, t, i, s) => {
  for (var a = s > 1 ? void 0 : s ? ge(t, i) : t, r = e.length - 1, o; r >= 0; r--)
    (o = e[r]) && (a = (s ? o(t, i, a) : o(a)) || a);
  return s && a && _e(t, i, a), a;
};
const dt = {
  " ": { w: 2, rows: [0, 0, 0, 0, 0] },
  0: { w: 3, rows: [7, 5, 5, 5, 7] },
  1: { w: 2, rows: [1, 3, 1, 1, 1] },
  2: { w: 3, rows: [7, 1, 7, 4, 7] },
  3: { w: 3, rows: [7, 1, 7, 1, 7] },
  4: { w: 3, rows: [5, 5, 7, 1, 1] },
  5: { w: 3, rows: [7, 4, 7, 1, 7] },
  6: { w: 3, rows: [7, 4, 7, 5, 7] },
  7: { w: 3, rows: [7, 1, 1, 2, 2] },
  8: { w: 3, rows: [7, 5, 7, 5, 7] },
  9: { w: 3, rows: [7, 5, 7, 1, 7] },
  A: { w: 3, rows: [7, 5, 7, 5, 5] },
  B: { w: 3, rows: [6, 5, 6, 5, 6] },
  C: { w: 3, rows: [7, 4, 4, 4, 7] },
  D: { w: 3, rows: [6, 5, 5, 5, 6] },
  E: { w: 3, rows: [7, 4, 6, 4, 7] },
  F: { w: 3, rows: [7, 4, 6, 4, 4] },
  G: { w: 3, rows: [7, 4, 5, 5, 7] },
  H: { w: 3, rows: [5, 5, 7, 5, 5] },
  I: { w: 1, rows: [1, 1, 1, 1, 1] },
  J: { w: 3, rows: [1, 1, 1, 5, 7] },
  K: { w: 3, rows: [5, 5, 6, 5, 5] },
  L: { w: 3, rows: [4, 4, 4, 4, 7] },
  M: { w: 5, rows: [17, 27, 21, 17, 17] },
  N: { w: 4, rows: [9, 13, 11, 9, 9] },
  O: { w: 3, rows: [7, 5, 5, 5, 7] },
  P: { w: 3, rows: [7, 5, 7, 4, 4] },
  Q: { w: 3, rows: [7, 5, 5, 7, 1] },
  R: { w: 3, rows: [6, 5, 6, 5, 5] },
  S: { w: 3, rows: [7, 4, 7, 1, 7] },
  T: { w: 3, rows: [7, 2, 2, 2, 2] },
  U: { w: 3, rows: [5, 5, 5, 5, 7] },
  V: { w: 3, rows: [5, 5, 5, 5, 2] },
  W: { w: 5, rows: [17, 17, 21, 27, 17] },
  X: { w: 3, rows: [5, 5, 2, 5, 5] },
  Y: { w: 3, rows: [5, 5, 2, 2, 2] },
  Z: { w: 3, rows: [7, 1, 2, 4, 7] },
  ":": { w: 1, rows: [0, 1, 0, 1, 0] },
  ".": { w: 1, rows: [0, 0, 0, 0, 1] },
  ",": { w: 2, rows: [0, 0, 0, 1, 2] },
  "°": { w: 2, rows: [3, 3, 0, 0, 0] },
  "%": { w: 3, rows: [5, 1, 2, 4, 5] },
  "-": { w: 3, rows: [0, 0, 7, 0, 0] },
  "–": { w: 3, rows: [0, 0, 7, 0, 0] },
  _: { w: 3, rows: [0, 0, 0, 0, 7] },
  "+": { w: 3, rows: [0, 2, 7, 2, 0] },
  "!": { w: 1, rows: [1, 1, 1, 0, 1] },
  "?": { w: 3, rows: [7, 1, 2, 0, 2] },
  "/": { w: 3, rows: [1, 1, 2, 4, 4] }
};
function ve(e) {
  return e.replace(/Ä|ä/g, "AE").replace(/Ö|ö/g, "OE").replace(/Ü|ü/g, "UE").replace(/ß/g, "SS").replace(/₂/g, "2").toUpperCase();
}
let M = class extends N {
  constructor() {
    super(...arguments), this.width = 32, this.height = 8, this.text = "", this.textColor = "", this.color = "", this.online = !0, this.matrixOff = !1, this.pixels = null, this.label = "";
  }
  updated() {
    this._draw();
  }
  _measureText(e) {
    let t = 0;
    for (let i = 0; i < e.length; i++) {
      const s = dt[e[i]] ?? dt["?"];
      t += s.w + (i > 0 ? 1 : 0);
    }
    return t;
  }
  _draw() {
    const e = this.renderRoot.querySelector("canvas");
    if (!e) return;
    const t = Math.max(8, this.width || 32), i = Math.max(8, this.height || 8), s = t > 40 ? 8 : 11, a = 2;
    e.width = t * s, e.height = i * s;
    const r = e.getContext("2d");
    if (!r) return;
    r.fillStyle = "#0b0d10", r.fillRect(0, 0, e.width, e.height);
    for (let g = 0; g < i; g++)
      for (let b = 0; b < t; b++)
        r.fillStyle = "#191e26", r.fillRect(b * s + 1, g * s + 1, s - a, s - a);
    if (!this.online || this.matrixOff)
      return;
    if (this.pixels && this.pixels.length >= t * i) {
      for (let g = 0; g < i; g++)
        for (let b = 0; b < t; b++) {
          const D = this.pixels[g * t + b] ?? 0;
          if (D === 0) continue;
          const gt = D >> 16 & 255, et = D >> 8 & 255, K = D & 255;
          r.fillStyle = `rgb(${gt},${et},${K})`, r.fillRect(b * s + 1, g * s + 1, s - a, s - a);
        }
      return;
    }
    let o = (this.text || "").trim();
    if (!o || o.toLowerCase() === "time") {
      const g = /* @__PURE__ */ new Date();
      o = `${String(g.getHours()).padStart(2, "0")}:${String(g.getMinutes()).padStart(2, "0")}`;
    } else if (o.toLowerCase() === "date") {
      const g = /* @__PURE__ */ new Date();
      o = `${String(g.getDate()).padStart(2, "0")}.${String(g.getMonth() + 1).padStart(2, "0")}`;
    }
    const u = ve(o), h = this.textColor || this.color || "#FFFFFF", m = this._measureText(u), p = m <= t ? Math.floor((t - m) / 2) : 1, l = Math.max(0, Math.floor((i - 5) / 2));
    r.fillStyle = h;
    let _ = p;
    for (const g of u) {
      const b = dt[g] ?? dt["?"];
      if (_ >= t) break;
      for (let D = 0; D < 5; D++) {
        const gt = b.rows[D], et = l + D;
        if (!(et < 0 || et >= i))
          for (let K = 0; K < b.w; K++) {
            const vt = _ + K;
            if (vt < 0 || vt >= t) continue;
            const jt = 1 << b.w - 1 - K;
            gt & jt && r.fillRect(vt * s + 1, et * s + 1, s - a, s - a);
          }
      }
      _ += b.w + 1;
    }
  }
  render() {
    return n`
      <div
        class="bezel"
        role="img"
        aria-label=${this.label || `Matrix ${this.width}x${this.height}: ${this.text}`}
      >
        <div class="matrix-wrap">
          <canvas></canvas>
        </div>
      </div>
      ${this.label ? n`<div class="caption">
            <span>${this.matrixOff ? `${this.label} (Display aus)` : this.label}</span>
            <span>${this.width} × ${this.height}</span>
          </div>` : ""}
    `;
  }
};
M.styles = W`
    :host {
      display: block;
    }
    .bezel {
      background: #0b0d10;
      border-radius: 10px;
      padding: 10px 12px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      box-shadow: inset 0 1px 6px rgba(0, 0, 0, 0.65);
    }
    .matrix-wrap {
      position: relative;
      width: 100%;
      overflow: hidden;
    }
    canvas {
      display: block;
      width: 100%;
      height: auto;
      image-rendering: pixelated;
    }
    .caption {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 6px;
      font-size: 0.76rem;
      color: var(--secondary-text-color, #8e95a0);
    }
  `;
O([
  v({ type: Number })
], M.prototype, "width", 2);
O([
  v({ type: Number })
], M.prototype, "height", 2);
O([
  v({ type: String })
], M.prototype, "text", 2);
O([
  v({ type: String })
], M.prototype, "textColor", 2);
O([
  v({ type: String })
], M.prototype, "color", 2);
O([
  v({ type: Boolean })
], M.prototype, "online", 2);
O([
  v({ type: Boolean })
], M.prototype, "matrixOff", 2);
O([
  v({ attribute: !1 })
], M.prototype, "pixels", 2);
O([
  v({ type: String })
], M.prototype, "label", 2);
M = O([
  F("awtrix-pixel-preview")
], M);
var me = Object.defineProperty, be = Object.getOwnPropertyDescriptor, I = (e, t, i, s) => {
  for (var a = s > 1 ? void 0 : s ? be(t, i) : t, r = e.length - 1, o; r >= 0; r--)
    (o = e[r]) && (a = (s ? o(t, i, a) : o(a)) || a);
  return s && a && me(t, i, a), a;
};
let k = class extends N {
  constructor() {
    super(...arguments), this.lang = "de", this.expertMode = !1, this._testText = "", this._sendingTest = !1, this._updatingFw = !1, this._rotatingAuth = !1, this._creds = null, this._loadingCreds = !1, this._logs = [], this._logsTotal = 0, this._logLevel = "", this._logSearch = "", this._logLimit = 50;
  }
  updated(e) {
    e.has("clock") && this.clock && this._loadLogs();
  }
  async _loadLogs() {
    if (!(!this.hass || !this.clock))
      try {
        const e = await this.hass.callWS({
          type: "awtrix_fleet/logs/query",
          uid: this.clock.uid,
          level: this._logLevel || null,
          search: this._logSearch.trim() || null,
          limit: this._logLimit,
          offset: 0
        });
        this._logs = e.items, this._logsTotal = e.total;
      } catch {
      }
  }
  async _sendTest() {
    const e = this._testText.trim() || d(this.lang, "test_placeholder");
    this._sendingTest = !0;
    try {
      await this.hass.callWS({
        type: "awtrix_fleet/clock/test_message",
        uid: this.clock.uid,
        text: e
      }), this._toast("✓ Gesendet");
    } catch (t) {
      this._toast(t instanceof Error ? t.message : String(t), !0);
    } finally {
      this._sendingTest = !1;
    }
  }
  _confirmFirmwareUpdate() {
    const e = this.clock.breaking_warning ? `${this.clock.breaking_warning}

Firmware auf ${this.clock.latest_version} aktualisieren?` : `Firmware auf ${this.clock.latest_version} aktualisieren? Die Uhr startet danach neu.`;
    this.dispatchEvent(
      new CustomEvent("request-confirm", {
        detail: {
          message: e,
          onConfirm: () => void this._installFirmware()
        },
        bubbles: !0,
        composed: !0
      })
    );
  }
  async _installFirmware() {
    this._updatingFw = !0;
    try {
      await this.hass.callWS({
        type: "awtrix_fleet/clock/update_firmware",
        uid: this.clock.uid
      }), this._toast("✓ Firmware aktualisiert"), this.dispatchEvent(new CustomEvent("refresh-fleet", { bubbles: !0, composed: !0 }));
    } catch (e) {
      this._toast(e instanceof Error ? e.message : String(e), !0);
    } finally {
      this._updatingFw = !1;
    }
  }
  _confirmRotateAuth() {
    this.dispatchEvent(
      new CustomEvent("request-confirm", {
        detail: {
          message: "Neue zufällige Zugangsdaten für diese Uhr erzeugen und direkt anwenden?",
          onConfirm: () => void this._rotateAuth()
        },
        bubbles: !0,
        composed: !0
      })
    );
  }
  async _rotateAuth() {
    this._rotatingAuth = !0;
    try {
      await this.hass.callWS({
        type: "awtrix_fleet/clock/rotate_auth",
        uid: this.clock.uid
      }), this._creds = null, this._toast("✓ Zugangsdaten erneuert");
    } catch (e) {
      this._toast(e instanceof Error ? e.message : String(e), !0);
    } finally {
      this._rotatingAuth = !1;
    }
  }
  async _toggleCredentials() {
    if (this._creds) {
      this._creds = null;
      return;
    }
    this._loadingCreds = !0;
    try {
      this._creds = await this.hass.callWS({
        type: "awtrix_fleet/clock/credentials",
        uid: this.clock.uid
      });
    } catch (e) {
      this._toast(e instanceof Error ? e.message : String(e), !0);
    } finally {
      this._loadingCreds = !1;
    }
  }
  async _copyText(e, t) {
    try {
      await navigator.clipboard.writeText(e), this._toast(`✓ ${t} kopiert`);
    } catch {
      this._toast(`${t}: ${e}`);
    }
  }
  _toast(e, t = !1) {
    this.dispatchEvent(
      new CustomEvent("toast", {
        detail: { message: e, isError: t },
        bubbles: !0,
        composed: !0
      })
    );
  }
  render() {
    var a, r;
    const e = this.clock, t = ((a = e.display_size) == null ? void 0 : a[0]) ?? 32, i = ((r = e.display_size) == null ? void 0 : r[1]) ?? 8, s = Object.values(e.command_errors || {});
    return n`
      <div class="stack">
        <div class="between">
          <div class="row">
            <button
              @click=${() => this.dispatchEvent(new CustomEvent("back", { bubbles: !0, composed: !0 }))}
            >
              ← ${d(this.lang, "back_to_clocks")}
            </button>
            <h1>${e.device_name || e.hostname || e.uid}</h1>
            <span class="badge ${e.online ? "badge-ok" : "badge-err"}">
              <span class="dot"></span>
              ${e.online ? d(this.lang, "online") : d(this.lang, "offline")}
            </span>
          </div>
          <a class="btn" href=${e.web_ui_url} target="_blank" rel="noopener">
            ${d(this.lang, "firmware_webui")} ↗
          </a>
        </div>

        ${s.length > 0 ? n`
              <div class="banner banner-err stack">
                <strong>Abgelehnte Befehle an dieser Uhr:</strong>
                ${s.map(
      (o) => n`<div><code>${String(o.cmd || "")}</code>: ${String(o.message || "")}</div>`
    )}
              </div>
            ` : ""}

        <div class="detail-grid">
          <div class="card stack">
            <h2>${d(this.lang, "active_app")}</h2>
            <awtrix-pixel-preview
              .width=${t}
              .height=${i}
              .online=${e.online}
              .text=${this._testText || e.active_app || "Time"}
              .label=${e.active_app ? `${d(this.lang, "active_app")}: ${e.active_app}` : e.mqtt_prefix}
            ></awtrix-pixel-preview>

            ${e.active_app_sources.length > 0 ? n`
                  <div class="banner banner-accent between">
                    <span>
                      ${d(this.lang, "source_label")}:
                      <strong>${e.active_app_sources[0].name}</strong>
                    </span>
                    <a class="btn" href=${e.active_app_sources[0].edit_url}>
                      ${d(this.lang, "inventory_open_editor")}
                    </a>
                  </div>
                ` : ""}

            <div class="row">
              <input
                type="text"
                style="flex:1; min-width:180px;"
                aria-label=${d(this.lang, "test_on_clock")}
                placeholder=${d(this.lang, "test_placeholder")}
                .value=${this._testText}
                @input=${(o) => this._testText = o.target.value}
              />
              <button
                class="btn-primary"
                ?disabled=${this._sendingTest || !e.online}
                @click=${this._sendTest}
              >
                ${d(this.lang, "send_test")}
              </button>
            </div>
          </div>

          <div class="stack">
            <div class="card stack">
              <div class="between">
                <h2>${d(this.lang, "firmware_title")}</h2>
                <span class="badge ${e.update_available ? "badge-warn" : "badge-ok"}">
                  ${e.version || "?"}
                  ${e.update_available && e.latest_version ? ` → ${e.latest_version}` : ""}
                </span>
              </div>
              ${e.breaking_warning ? n`<div class="banner banner-warn">${e.breaking_warning}</div>` : ""}
              <div class="row">
                ${e.update_available && e.ota_supported ? n`
                      <button
                        class="btn-primary"
                        ?disabled=${this._updatingFw || !e.online}
                        @click=${this._confirmFirmwareUpdate}
                      >
                        ${this._updatingFw ? d(this.lang, "firmware_installing") : d(this.lang, "firmware_install")}
                      </button>
                    ` : n`<span class="muted">
                      ${e.update_available ? "OTA-Datei nicht eindeutig – bitte im Web-UI aktualisieren." : d(this.lang, "up_to_date")}
                    </span>`}
              </div>
            </div>

            <div class="card stack">
              <div class="between">
                <h2>${d(this.lang, "security_title")}</h2>
                <span class="badge ${e.auth_enabled ? "badge-ok" : "badge-warn"}">
                  ${e.auth_enabled ? d(this.lang, "security_active") : d(this.lang, "security_inactive")}
                </span>
              </div>
              <div class="row">
                ${e.auth_enabled ? n`
                      <button
                        ?disabled=${this._loadingCreds}
                        @click=${this._toggleCredentials}
                      >
                        ${this._creds ? this.lang === "de" ? "🙈 Login ausblenden" : "🙈 Hide login" : this.lang === "de" ? "👁️ Web-UI Login anzeigen" : "👁️ Show Web-UI login"}
                      </button>
                    ` : ""}
                <button
                  ?disabled=${this._rotatingAuth || !e.online}
                  @click=${this._confirmRotateAuth}
                >
                  🔑 ${d(this.lang, "rotate_auth")}
                </button>
              </div>
              ${this._creds && this._creds.auth_enabled ? n`
                    <div class="stack" style="gap:8px; padding:12px; border-radius:10px; background:var(--af-surface); border:1px solid var(--af-border);">
                      <div class="between">
                        <span>
                          <span class="muted">${this.lang === "de" ? "Benutzer:" : "User:"}</span>
                          <code>${this._creds.auth_user}</code>
                        </span>
                        <button
                          style="min-height:34px; padding:0 10px;"
                          @click=${() => this._copyText(this._creds.auth_user, "Benutzername")}
                        >
                          📋 ${this.lang === "de" ? "Kopieren" : "Copy"}
                        </button>
                      </div>
                      <div class="between">
                        <span>
                          <span class="muted">${this.lang === "de" ? "Passwort:" : "Password:"}</span>
                          <code>${this._creds.auth_pass}</code>
                        </span>
                        <button
                          style="min-height:34px; padding:0 10px;"
                          @click=${() => this._copyText(this._creds.auth_pass, "Passwort")}
                        >
                          📋 ${this.lang === "de" ? "Kopieren" : "Copy"}
                        </button>
                      </div>
                    </div>
                  ` : ""}
            </div>
          </div>
        </div>

        <div class="card stack">
          <h2>${d(this.lang, "rotation_title")}</h2>
          ${e.apps.length === 0 ? n`<p class="muted">Aktuelle Rotation wird geladen oder über die Uhr abgerufen.</p>` : e.apps.map(
      (o) => {
        var u, h;
        return n`
                  <div class="app-row">
                    <div class="row">
                      <strong>${o.name}</strong>
                      ${o.type ? n`<span class="badge">${o.type}</span>` : ""}
                      ${(u = o.sources) != null && u.length ? n`<span class="badge badge-accent">
                            ${d(this.lang, "source_label")}: ${o.sources[0].name}
                          </span>` : ""}
                    </div>
                    ${(h = o.sources) != null && h.length ? n`<a class="btn" href=${o.sources[0].edit_url}>
                          ${d(this.lang, "inventory_open_editor")}
                        </a>` : ""}
                  </div>
                `;
      }
    )}
        </div>

        <div class="card stack">
          <div class="between">
            <h2>${d(this.lang, "logs_title")} (${this._logsTotal})</h2>
            <div class="row">
              <select
                aria-label="Log-Level"
                style="width:auto; min-width:140px;"
                .value=${this._logLevel}
                @change=${(o) => {
      this._logLevel = o.target.value, this._loadLogs();
    }}
              >
                <option value="">${d(this.lang, "logs_all_levels")}</option>
                <option value="error">Error</option>
                <option value="warning">Warning</option>
                <option value="info">Info</option>
              </select>
              <input
                type="search"
                style="width:220px;"
                placeholder=${d(this.lang, "logs_search")}
                .value=${this._logSearch}
                @input=${(o) => {
      this._logSearch = o.target.value, this._loadLogs();
    }}
              />
            </div>
          </div>

          ${this._logs.length === 0 ? n`<p class="muted">${d(this.lang, "logs_empty")}</p>` : n`
                <div class="log-list">
                  ${this._logs.map(
      (o) => n`
                      <div class="log-row ${o.level}">
                        <span class="muted">${o.timestamp.slice(11, 19)}</span>
                        <span
                          class="badge ${o.level === "error" ? "badge-err" : o.level === "warning" ? "badge-warn" : ""}"
                        >
                          ${o.level.toUpperCase()}
                        </span>
                        <code>${o.message}</code>
                      </div>
                    `
    )}
                </div>
                ${this._logs.length < this._logsTotal ? n`
                      <button
                        @click=${() => {
      this._logLimit += 50, this._loadLogs();
    }}
                      >
                        ${d(this.lang, "logs_load_more")}
                      </button>
                    ` : ""}
              `}
        </div>

        ${this.expertMode ? n`
              <details open>
                <summary>${d(this.lang, "expert_section")}</summary>
                <p class="muted" style="margin-top:8px;">
                  MQTT Prefix: <code>${e.mqtt_prefix}</code> · Host: <code>${e.host}:${e.port}</code> · UID: <code>${e.uid}</code>
                </p>
                <pre>${JSON.stringify({ device: e.device, settings: e.settings, capabilities: e.capabilities }, null, 2)}</pre>
              </details>
            ` : ""}
      </div>
    `;
  }
};
k.styles = [
  B,
  W`
      .detail-grid {
        display: grid;
        grid-template-columns: 1.1fr 0.9fr;
        gap: 16px;
      }
      @media (max-width: 900px) {
        .detail-grid {
          grid-template-columns: 1fr;
        }
      }
      .app-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 10px 12px;
        border-radius: 10px;
        border: 1px solid var(--af-border);
        background: var(--af-surface);
        flex-wrap: wrap;
      }
      .log-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
        max-height: 360px;
        overflow-y: auto;
      }
      .log-row {
        display: grid;
        grid-template-columns: auto auto 1fr;
        gap: 10px;
        align-items: baseline;
        padding: 8px 10px;
        border-radius: 8px;
        background: var(--af-surface);
        border: 1px solid var(--af-border);
        font-size: 0.84rem;
      }
      .log-row.error {
        border-color: color-mix(in srgb, var(--af-error) 50%, transparent);
      }
      .log-row.warning {
        border-color: color-mix(in srgb, var(--af-warning) 50%, transparent);
      }
      @media (max-width: 600px) {
        .log-row {
          grid-template-columns: 1fr;
          gap: 4px;
        }
      }
    `
];
I([
  v({ attribute: !1 })
], k.prototype, "hass", 2);
I([
  v({ type: String })
], k.prototype, "lang", 2);
I([
  v({ attribute: !1 })
], k.prototype, "clock", 2);
I([
  v({ type: Boolean })
], k.prototype, "expertMode", 2);
I([
  c()
], k.prototype, "_testText", 2);
I([
  c()
], k.prototype, "_sendingTest", 2);
I([
  c()
], k.prototype, "_updatingFw", 2);
I([
  c()
], k.prototype, "_rotatingAuth", 2);
I([
  c()
], k.prototype, "_creds", 2);
I([
  c()
], k.prototype, "_loadingCreds", 2);
I([
  c()
], k.prototype, "_logs", 2);
I([
  c()
], k.prototype, "_logsTotal", 2);
I([
  c()
], k.prototype, "_logLevel", 2);
I([
  c()
], k.prototype, "_logSearch", 2);
I([
  c()
], k.prototype, "_logLimit", 2);
k = I([
  F("awtrix-clock-detail-view")
], k);
var fe = Object.defineProperty, $e = Object.getOwnPropertyDescriptor, w = (e, t, i, s) => {
  for (var a = s > 1 ? void 0 : s ? $e(t, i) : t, r = e.length - 1, o; r >= 0; r--)
    (o = e[r]) && (a = (s ? o(t, i, a) : o(a)) || a);
  return s && a && fe(t, i, a), a;
};
const Wt = ["#FFFFFF", "#38BDF8", "#22C55E", "#F59E0B", "#EF4444", "#A855F7"];
function ct() {
  return {
    name: "",
    app_name: "",
    enabled: !0,
    entity_id: "",
    attribute: "",
    text_pattern: "{value}°",
    decimals: 1,
    color_mode: "fixed",
    text_color: "#FFFFFF",
    color_steps: [
      { value: 18, color: "#38BDF8" },
      { value: 22, color: "#22C55E" },
      { value: 26, color: "#EF4444" }
    ],
    icon: "",
    show_progress: !1,
    progress_entity_id: "",
    progress_min: 0,
    progress_max: 100,
    progress_color: "#22C55E",
    duration_s: 7,
    update_mode: "on_change",
    min_interval_s: 30,
    time_window: { enabled: !1, start: "07:00", end: "23:00", days: [0, 1, 2, 3, 4, 5, 6] },
    hide_in_sleep_mode: !0,
    disappear_mode: "unavailable",
    stale_minutes: 30,
    visibility_entity_id: "",
    visibility_state: "",
    targets: { mode: "all", uids: [], area_ids: [] }
  };
}
let $ = class extends N {
  constructor() {
    super(...arguments), this.lang = "de", this.clocks = [], this.expertMode = !1, this.editFeedId = null, this._subtab = "feeds", this._feeds = [], this._templates = [], this._icons = [], this._indicators = [], this._migrations = [], this._migSummary = { direct: 0, partial: 0, manual: 0, migrated: 0 }, this._loading = !0, this._editing = null, this._preview = null, this._saving = !1, this._orderClockUid = null, this._clockApps = [], this._dragIndex = null, this._migModal = null, this._newIndicator = null, this._initialized = !1;
  }
  connectedCallback() {
    super.connectedCallback(), this.hass && !this._initialized && (this._initialized = !0, this._loadAll());
  }
  updated(e) {
    if (e.has("hass") && this.hass && !this._initialized && (this._initialized = !0, this._loadAll()), e.has("editFeedId") && this.editFeedId && this._feeds.length) {
      const t = this._feeds.find((i) => i.id === this.editFeedId);
      t && this._openEditor(t);
    }
  }
  _toast(e, t = !1) {
    this.dispatchEvent(
      new CustomEvent("toast", { detail: { message: e, isError: t }, bubbles: !0, composed: !0 })
    );
  }
  async _loadAll() {
    if (this.hass) {
      this._loading = !0;
      try {
        const [e, t, i, s] = await Promise.all([
          this.hass.callWS({
            type: "awtrix_fleet/feeds/list"
          }),
          this.hass.callWS({ type: "awtrix_fleet/indicators/list" }),
          this.hass.callWS({ type: "awtrix_fleet/icons/list", limit: 60 }),
          this.hass.callWS({ type: "awtrix_fleet/migration/analyze" })
        ]);
        if (this._feeds = e.items, this._templates = e.templates, this._indicators = t.items, this._icons = i.items, this._migrations = s.items, this._migSummary = s.summary, this.editFeedId) {
          const a = this._feeds.find((r) => r.id === this.editFeedId);
          a && this._openEditor(a);
        }
      } catch (e) {
        this._toast(e instanceof Error ? e.message : String(e), !0);
      } finally {
        this._loading = !1;
      }
    }
  }
  _openEditor(e) {
    var i;
    const t = {
      ...ct(),
      ...e,
      time_window: { ...ct().time_window, ...e.time_window || {} },
      targets: { ...ct().targets, ...e.targets || {} }
    };
    this._editing = t, this._orderClockUid = ((i = this.clocks[0]) == null ? void 0 : i.uid) ?? null, this._refreshPreview(), this._orderClockUid && this._loadClockOrder(this._orderClockUid);
  }
  async _refreshPreview() {
    if (!(!this._editing || !this.hass))
      try {
        this._preview = await this.hass.callWS({
          type: "awtrix_fleet/feeds/preview",
          feed: this._editing
        });
      } catch {
      }
  }
  async _loadClockOrder(e) {
    this._orderClockUid = e;
    try {
      const t = await this.hass.callWS({
        type: "awtrix_fleet/apps/order/get",
        uid: e
      });
      this._clockApps = [...t.apps];
    } catch {
      const t = this.clocks.find((i) => i.uid === e);
      this._clockApps = t ? [...t.apps] : [];
    }
  }
  _moveApp(e, t) {
    if (t < 0 || t >= this._clockApps.length) return;
    const i = [...this._clockApps], [s] = i.splice(e, 1);
    i.splice(t, 0, s), this._clockApps = i;
  }
  async _saveClockOrder() {
    if (!this._orderClockUid) return;
    const e = this._clockApps.filter((i) => i.enabled !== !1).map((i) => i.name), t = this._clockApps.filter((i) => i.enabled === !1).map((i) => i.name);
    try {
      await this.hass.callWS({
        type: "awtrix_fleet/apps/order/set",
        uid: this._orderClockUid,
        order: e,
        disabled: t
      }), this._toast(
        this.lang === "de" ? "Ablaufplan auf der Uhr gespeichert" : "App rotation saved to clock"
      );
    } catch (i) {
      this._toast(i instanceof Error ? i.message : String(i), !0);
    }
  }
  _updateEditing(e) {
    this._editing && (this._editing = { ...this._editing, ...e }, this._refreshPreview());
  }
  async _saveFeed() {
    if (this._editing) {
      this._saving = !0;
      try {
        await this.hass.callWS({
          type: "awtrix_fleet/feeds/save",
          feed: this._editing
        }), this._toast(this.lang === "de" ? "Inhalt gespeichert" : "Content saved"), this._editing = null, await this._loadAll(), this.dispatchEvent(new CustomEvent("refresh-fleet", { bubbles: !0, composed: !0 }));
      } catch (e) {
        this._toast(e instanceof Error ? e.message : String(e), !0);
      } finally {
        this._saving = !1;
      }
    }
  }
  async _deleteFeed(e) {
    try {
      await this.hass.callWS({ type: "awtrix_fleet/feeds/delete", id: e }), this._toast(this.lang === "de" ? "Inhalt gelöscht" : "Content deleted"), await this._loadAll();
    } catch (t) {
      this._toast(t instanceof Error ? t.message : String(t), !0);
    }
  }
  async _testFeed() {
    if (this._editing)
      try {
        const e = await this.hass.callWS({
          type: "awtrix_fleet/feeds/test",
          feed: this._editing
        });
        this._toast(
          this.lang === "de" ? `Test gesendet („${e.text}“) an ${e.sent_uids.length} Uhr(en)` : `Test sent (“${e.text}”) to ${e.sent_uids.length} clock(s)`
        );
      } catch (e) {
        this._toast(e instanceof Error ? e.message : String(e), !0);
      }
  }
  async _applyMigration(e) {
    if (!(!e.target_kind || !e.proposal))
      try {
        await this.hass.callWS({
          type: "awtrix_fleet/migration/apply",
          automation_entity_id: e.entity_id,
          target_kind: e.target_kind,
          proposal: e.proposal,
          disable_original: !0
        }), this._migModal = null, this._toast(
          this.lang === "de" ? "Übernommen! Alte Automation wurde deaktiviert (14 Tage rückgängig machbar)." : "Migrated! Old automation disabled (14-day undo available)."
        ), await this._loadAll();
      } catch (t) {
        this._toast(t instanceof Error ? t.message : String(t), !0);
      }
  }
  async _undoMigration(e) {
    try {
      await this.hass.callWS({ type: "awtrix_fleet/migration/undo", migration_id: e }), this._toast(
        this.lang === "de" ? "Migration rückgängig gemacht – alte Automation wieder aktiv." : "Migration undone – original automation re-enabled."
      ), await this._loadAll();
    } catch (t) {
      this._toast(t instanceof Error ? t.message : String(t), !0);
    }
  }
  async _saveIndicator() {
    if (this._newIndicator)
      try {
        await this.hass.callWS({
          type: "awtrix_fleet/indicators/save",
          indicator: this._newIndicator
        }), this._newIndicator = null, this._toast(this.lang === "de" ? "Indikator gespeichert" : "Indicator saved"), await this._loadAll();
      } catch (e) {
        this._toast(e instanceof Error ? e.message : String(e), !0);
      }
  }
  async _deleteIndicator(e) {
    await this.hass.callWS({ type: "awtrix_fleet/indicators/delete", id: e }), await this._loadAll();
  }
  _entityDatalist() {
    var t;
    const e = Object.keys(((t = this.hass) == null ? void 0 : t.states) || {}).sort();
    return n`
      <datalist id="af-entities">
        ${e.slice(0, 300).map((i) => n`<option value=${i}></option>`)}
      </datalist>
    `;
  }
  _renderFeedEditor() {
    var r, o, u, h, m;
    const e = this._editing, t = this.lang === "de", i = ((r = this._preview) == null ? void 0 : r.text) || e.name || "21.4°", s = ((o = this._preview) == null ? void 0 : o.color) || e.text_color, a = this._clockApps.filter((p) => p.enabled !== !1).reduce((p, l) => p + (l.name === e.app_name ? e.duration_s : 7), 0);
    return n`
      ${this._entityDatalist()}
      <div class="stack">
        <div class="between">
          <div>
            <button class="btn-ghost" @click=${() => this._editing = null}>
              ← ${t ? "Zurück zu Inhalte" : "Back to content"}
            </button>
            <h1>${e.name || (t ? "Neuer Inhalt" : "New content")}</h1>
          </div>
          <div class="row">
            <button @click=${() => this._editing = null}>${t ? "Abbrechen" : "Cancel"}</button>
            <button class="btn-primary" ?disabled=${this._saving} @click=${this._saveFeed}>
              ${t ? "Inhalt speichern" : "Save content"}
            </button>
          </div>
        </div>

        <div class="editor-layout">
          <div class="stack">
            <div class="card stack">
              <h3>1 · ${t ? "Was soll angezeigt werden?" : "What should be displayed?"}</h3>
              <div class="grid-2">
                <div class="field">
                  <label>${t ? "Name des Inhalts" : "Content name"}</label>
                  <input
                    type="text"
                    placeholder="KI Temperatur anzeigen"
                    .value=${e.name}
                    @input=${(p) => {
      const l = p.target.value;
      this._updateEditing({
        name: l,
        app_name: e.app_name || l.toLowerCase().replace(/[^a-z0-9_-]+/g, "_").slice(0, 24)
      });
    }}
                  />
                </div>
                <div class="field">
                  <label>${t ? "Entität" : "Entity"}</label>
                  <input
                    type="text"
                    list="af-entities"
                    placeholder="sensor.ki_thermometer_temperatur"
                    .value=${e.entity_id}
                    @input=${(p) => this._updateEditing({ entity_id: p.target.value })}
                  />
                </div>
              </div>
              <div class="row">
                <div class="field" style="flex:1; min-width:160px;">
                  <label>${"Text"}</label>
                  <input
                    type="text"
                    .value=${e.text_pattern}
                    @input=${(p) => this._updateEditing({ text_pattern: p.target.value })}
                  />
                </div>
                <div class="field">
                  <label>${t ? "Nachkommastellen" : "Decimals"}</label>
                  <div class="row">
                    ${[null, 0, 1, 2].map(
      (p) => n`
                        <button
                          class="pill ${e.decimals === p ? "active" : ""}"
                          @click=${() => this._updateEditing({ decimals: p })}
                        >
                          ${p === null ? t ? "keine" : "auto" : p}
                        </button>
                      `
    )}
                  </div>
                </div>
              </div>
            </div>

            <div class="card stack">
              <h3>2 · ${t ? "Wie soll es aussehen?" : "How should it look?"}</h3>
              <div class="row">
                ${Wt.map(
      (p) => n`
                    <button
                      class="swatch ${e.color_mode === "fixed" && e.text_color === p ? "active" : ""}"
                      style="background:${p}"
                      aria-label=${p}
                      @click=${() => this._updateEditing({ color_mode: "fixed", text_color: p })}
                    ></button>
                  `
    )}
                <button
                  class="pill ${e.color_mode !== "fixed" ? "active" : ""}"
                  @click=${() => this._updateEditing({
      color_mode: e.color_mode === "gradient" ? "thresholds" : "gradient"
    })}
                >
                  ${t ? "Nach Wert färben" : "Color by value"}
                  ${e.color_mode !== "fixed" ? ` (${e.color_mode})` : ""}
                </button>
              </div>

              <div class="field">
                <label>${t ? "Icon-ID (oder aus deiner Library wählen)" : "Icon ID (or pick from library)"}</label>
                <input
                  type="text"
                  placeholder="z. B. 2422"
                  .value=${e.icon}
                  @input=${(p) => this._updateEditing({ icon: p.target.value })}
                />
              </div>

              ${this._icons.length ? n`
                    <div class="icon-grid">
                      ${this._icons.slice(0, 12).map(
      (p) => n`
                          <button
                            class="icon-tile ${e.icon === p.icon_id ? "active" : ""}"
                            @click=${() => this._updateEditing({ icon: p.icon_id })}
                          >
                            ${p.data_url ? n`<img src=${p.data_url} alt=${p.icon_id} />` : ""}
                            <span class="muted" style="font-size:0.75rem;">
                              ${p.alias || p.icon_id}
                            </span>
                          </button>
                        `
    )}
                    </div>
                  ` : ""}

              <label class="row">
                <input
                  type="checkbox"
                  .checked=${e.show_progress}
                  @change=${(p) => this._updateEditing({ show_progress: p.target.checked })}
                />
                <span>${t ? "Fortschrittsbalken unten anzeigen" : "Show bottom progress bar"}</span>
              </label>
            </div>

            <div class="card stack">
              <h3>3 · ${t ? "Wie lange und wie oft?" : "How long and how often?"}</h3>
              <div class="field">
                <div class="between">
                  <label>${t ? "Anzeigedauer pro Durchlauf" : "Duration per cycle"}</label>
                  <strong>${e.duration_s} s</strong>
                </div>
                <input
                  type="range"
                  min="3"
                  max="30"
                  .value=${String(e.duration_s)}
                  @input=${(p) => this._updateEditing({ duration_s: Number(p.target.value) })}
                />
              </div>
              <div class="row">
                ${[
      ["on_change", t ? "Bei jeder Änderung" : "On change"],
      ["1m", t ? "Jede Minute" : "Every minute"],
      ["5m", t ? "Alle 5 Minuten" : "Every 5 minutes"]
    ].map(
      ([p, l]) => n`
                    <button
                      class="pill ${e.update_mode === p ? "active" : ""}"
                      @click=${() => this._updateEditing({ update_mode: p })}
                    >
                      ${l}
                    </button>
                  `
    )}
              </div>
            </div>

            <div class="card stack">
              <h3>4 · ${t ? "Wann sichtbar, wann weg?" : "When visible, when hidden?"}</h3>
              <div class="row">
                <label class="row">
                  <input
                    type="checkbox"
                    .checked=${e.time_window.enabled}
                    @change=${(p) => this._updateEditing({
      time_window: {
        ...e.time_window,
        enabled: p.target.checked
      }
    })}
                  />
                  <span>${t ? "Zeitfenster" : "Time window"}</span>
                </label>
                ${e.time_window.enabled ? n`
                      <input
                        type="text"
                        style="width:90px"
                        .value=${e.time_window.start}
                        @input=${(p) => this._updateEditing({
      time_window: {
        ...e.time_window,
        start: p.target.value
      }
    })}
                      />
                      <span>–</span>
                      <input
                        type="text"
                        style="width:90px"
                        .value=${e.time_window.end}
                        @input=${(p) => this._updateEditing({
      time_window: {
        ...e.time_window,
        end: p.target.value
      }
    })}
                      />
                    ` : ""}
                <label class="row">
                  <input
                    type="checkbox"
                    .checked=${e.hide_in_sleep_mode}
                    @change=${(p) => this._updateEditing({
      hide_in_sleep_mode: p.target.checked
    })}
                  />
                  <span>${t ? "Schlafmodus: ausblenden" : "Hide in sleep mode"}</span>
                </label>
              </div>
              <div class="row">
                ${[
      ["never", t ? "Nie – bleibt in der Rotation" : "Never – stay in rotation"],
      ["unavailable", t ? "Wenn Sensor nicht verfügbar" : "When sensor unavailable"],
      ["zero", t ? "Bei 0 ausblenden" : "Hide when 0"],
      ["stale", t ? "Nach 30 min ohne Update" : "After 30m stale"]
    ].map(
      ([p, l]) => n`
                    <button
                      class="pill ${e.disappear_mode === p ? "active" : ""}"
                      @click=${() => this._updateEditing({ disappear_mode: p })}
                    >
                      ${l}
                    </button>
                  `
    )}
              </div>
            </div>

            <div class="card stack">
              <h3>5 · ${t ? "Auf welchen Uhren?" : "On which clocks?"}</h3>
              <div class="row">
                <button
                  class="pill ${e.targets.mode === "all" ? "active" : ""}"
                  @click=${() => this._updateEditing({ targets: { mode: "all", uids: [], area_ids: [] } })}
                >
                  ${t ? "Alle Uhren" : "All clocks"}
                </button>
                <button
                  class="pill ${e.targets.mode === "presence" ? "active" : ""}"
                  @click=${() => this._updateEditing({ targets: { mode: "presence", uids: [], area_ids: [] } })}
                >
                  ${t ? "Wo ich gerade bin" : "Where I am"}
                </button>
                ${this.clocks.map((p) => {
      const l = e.targets.mode === "clocks" && e.targets.uids.includes(p.uid);
      return n`
                    <button
                      class="pill ${l ? "active" : ""}"
                      @click=${() => {
        const _ = e.targets.mode === "clocks" ? [...e.targets.uids] : [], g = _.includes(p.uid) ? _.filter((b) => b !== p.uid) : [..._, p.uid];
        this._updateEditing({
          targets: g.length ? { mode: "clocks", uids: g, area_ids: [] } : { mode: "all", uids: [], area_ids: [] }
        });
      }}
                    >
                      ${p.room_code.toUpperCase() || p.hostname}
                    </button>
                  `;
    })}
              </div>
            </div>

            ${this.clocks.length ? n`
                  <div class="card stack">
                    <div class="between">
                      <h3>6 · ${t ? "Ablaufplan: wo in der Rotation?" : "App rotation order"}</h3>
                      <span class="muted">
                        ${t ? "Ein Durchlauf:" : "Cycle:"} <strong>${a} s</strong>
                      </span>
                    </div>
                    <div class="row">
                      ${this.clocks.map(
      (p) => n`
                          <button
                            class="pill ${this._orderClockUid === p.uid ? "active" : ""}"
                            @click=${() => this._loadClockOrder(p.uid)}
                          >
                            ${p.room_code.toUpperCase()} AWTRIX
                          </button>
                        `
    )}
                    </div>
                    <div class="stack" style="gap:8px;">
                      ${this._clockApps.map(
      (p, l) => n`
                          <div
                            class="order-row ${p.name === e.app_name ? "highlight" : ""}"
                            draggable="true"
                            @dragstart=${() => this._dragIndex = l}
                            @dragover=${(_) => _.preventDefault()}
                            @drop=${() => {
        this._dragIndex !== null && this._dragIndex !== l && this._moveApp(this._dragIndex, l), this._dragIndex = null;
      }}
                          >
                            <div class="row">
                              <span class="muted" style="min-width:20px;">${l + 1}</span>
                              <strong>${p.name}</strong>
                              <span class="badge">${p.origin || "builtin"}</span>
                            </div>
                            <div class="row" style="gap:6px;">
                              <button
                                class="icon-btn"
                                aria-label="Up"
                                ?disabled=${l === 0}
                                @click=${() => this._moveApp(l, l - 1)}
                              >
                                ↑
                              </button>
                              <button
                                class="icon-btn"
                                aria-label="Down"
                                ?disabled=${l === this._clockApps.length - 1}
                                @click=${() => this._moveApp(l, l + 1)}
                              >
                                ↓
                              </button>
                              <input
                                type="checkbox"
                                aria-label=${p.name}
                                .checked=${p.enabled !== !1}
                                @change=${(_) => {
        const g = _.target.checked;
        this._clockApps = this._clockApps.map(
          (b, D) => D === l ? { ...b, enabled: g } : b
        );
      }}
                              />
                            </div>
                          </div>
                        `
    )}
                    </div>
                    <div class="between">
                      <span class="muted">
                        ${t ? "Ziehen oder Pfeile zum Sortieren." : "Drag or use arrows to reorder."}
                      </span>
                      <button @click=${this._saveClockOrder}>
                        ${t ? "Reihenfolge an Uhr senden" : "Apply order to clock"}
                      </button>
                    </div>
                  </div>
                ` : ""}
          </div>

          <div class="sticky-col">
            <div class="card stack">
              <h3>${t ? "Vorschau" : "Preview"}</h3>
              <p class="muted">${t ? "So sieht es auf der Uhr aus (32 × 8)" : "Live 32 × 8 clock preview"}</p>
              <awtrix-pixel-preview
                .text=${i}
                .color=${s}
                .width=${32}
                .height=${8}
              ></awtrix-pixel-preview>
              <button @click=${this._testFeed}>
                ${t ? "Jetzt testweise auf Uhr anzeigen" : "Test on clock now"}
              </button>
            </div>

            ${this.expertMode || (u = this._preview) != null && u.payload ? n`
                  <details ?open=${this.expertMode}>
                    <summary>
                      ${t ? "Was an die Uhr gesendet wird" : "Payload sent to clock"}
                    </summary>
                    <p class="muted" style="margin:8px 0;">
                      <code>&lt;prefix&gt;/${((h = this._preview) == null ? void 0 : h.topic_suffix) || `cmd/apps/pushed/${e.app_name || "app"}`}</code>
                    </p>
                    <pre class="code-box">${JSON.stringify(((m = this._preview) == null ? void 0 : m.payload) || {}, null, 2)}</pre>
                  </details>
                ` : ""}
          </div>
        </div>
      </div>
    `;
  }
  _renderFeedsList() {
    const e = this.lang === "de";
    return n`
      <div class="stack">
        <div class="between">
          <div>
            <h2>${e ? "Verwaltete Inhalte (Feeds)" : "Managed content (Feeds)"}</h2>
            <p class="muted">
              ${e ? "Zustände aus Home Assistant direkt auf eine oder mehrere Uhren bringen." : "Show Home Assistant states on one or more clocks."}
            </p>
          </div>
          <button class="btn-primary" @click=${() => this._openEditor(ct())}>
            + ${e ? "Neuer Inhalt" : "New content"}
          </button>
        </div>

        ${this._feeds.length === 0 ? n`
              <div class="card stack">
                <h3>${e ? "Noch keine Inhalte – starte mit einer Vorlage" : "No content yet – pick a template"}</h3>
                <div class="grid-2">
                  ${this._templates.map(
      (t) => n`
                      <div class="card card-hover stack" style="gap:10px;">
                        <strong>${e ? t.title_de : t.title_en}</strong>
                        <p class="muted">${e ? t.description_de : t.description_en}</p>
                        <div>
                          <button class="btn-primary" @click=${() => this._openEditor(t.feed)}>
                            ${e ? "Vorlage öffnen" : "Use template"}
                          </button>
                        </div>
                      </div>
                    `
    )}
                </div>
              </div>
            ` : n`
              <div class="grid-2">
                ${this._feeds.map(
      (t) => {
        var i, s;
        return n`
                    <div class="card card-hover stack" style="gap:12px;">
                      <div class="between">
                        <div>
                          <h3>${t.name}</h3>
                          <span class="muted">${t.entity_id || t.app_name}</span>
                        </div>
                        <span class="badge ${t.enabled ? "badge-ok" : ""}">
                          ${t.paused_until ? e ? "Pausiert" : "Paused" : t.enabled ? e ? "Aktiv" : "Active" : e ? "Aus" : "Off"}
                        </span>
                      </div>
                      <awtrix-pixel-preview
                        .text=${((i = t.preview) == null ? void 0 : i.text) || t.name}
                        .color=${((s = t.preview) == null ? void 0 : s.color) || t.text_color}
                      ></awtrix-pixel-preview>
                      <div class="row">
                        <span class="badge">${t.duration_s} s</span>
                        <span class="badge">
                          ${t.targets.mode === "all" ? e ? "Alle Uhren" : "All clocks" : t.targets.mode === "presence" ? e ? "Wo ich bin" : "Presence" : `${t.targets.uids.length} Uhr(en)`}
                        </span>
                      </div>
                      <div class="between">
                        <button @click=${() => this._openEditor(t)}>
                          ${e ? "Bearbeiten" : "Edit"}
                        </button>
                        <button class="btn-danger" @click=${() => t.id && this._deleteFeed(t.id)}>
                          ${e ? "Löschen" : "Delete"}
                        </button>
                      </div>
                    </div>
                  `;
      }
    )}
              </div>
            `}
      </div>
    `;
  }
  _renderIndicators() {
    const e = this.lang === "de";
    return n`
      ${this._entityDatalist()}
      <div class="stack">
        <div class="between">
          <div>
            <h2>${e ? "Eck-Indikatoren (1–3)" : "Corner indicators (1–3)"}</h2>
            <p class="muted">
              ${e ? "Kleine farbige Status-LEDs in den Ecken deiner Uhren." : "Colored status LEDs in the corners of your clocks."}
            </p>
          </div>
          <button
            class="btn-primary"
            @click=${() => this._newIndicator = {
      name: "",
      enabled: !0,
      indicator_slot: 1,
      entity_id: "",
      active_state: "on",
      color: "#F59E0B",
      blink_ms: 0,
      fade_ms: 0,
      targets: { mode: "all", uids: [], area_ids: [] }
    }}
          >
            + ${e ? "Neuer Indikator" : "New indicator"}
          </button>
        </div>

        ${this._newIndicator ? n`
              <div class="card stack">
                <div class="grid-2">
                  <div class="field">
                    <label>${"Name"}</label>
                    <input
                      type="text"
                      placeholder="Fenster offen"
                      .value=${this._newIndicator.name}
                      @input=${(t) => this._newIndicator = {
      ...this._newIndicator,
      name: t.target.value
    }}
                    />
                  </div>
                  <div class="field">
                    <label>${e ? "Entität" : "Entity"}</label>
                    <input
                      type="text"
                      list="af-entities"
                      placeholder="binary_sensor.fenster"
                      .value=${this._newIndicator.entity_id}
                      @input=${(t) => this._newIndicator = {
      ...this._newIndicator,
      entity_id: t.target.value
    }}
                    />
                  </div>
                  <div class="field">
                    <label>${e ? "Aktiv bei Zustand" : "Active state"}</label>
                    <input
                      type="text"
                      .value=${this._newIndicator.active_state}
                      @input=${(t) => this._newIndicator = {
      ...this._newIndicator,
      active_state: t.target.value
    }}
                    />
                  </div>
                  <div class="field">
                    <label>${e ? "Indikator-Platz (1–3)" : "Slot (1–3)"}</label>
                    <select
                      .value=${String(this._newIndicator.indicator_slot)}
                      @change=${(t) => this._newIndicator = {
      ...this._newIndicator,
      indicator_slot: Number(t.target.value)
    }}
                    >
                      <option value="1">1 (${e ? "oben rechts" : "top right"})</option>
                      <option value="2">2 (${e ? "mitte rechts" : "middle right"})</option>
                      <option value="3">3 (${e ? "unten rechts" : "bottom right"})</option>
                    </select>
                  </div>
                </div>
                <div class="row">
                  ${Wt.map(
      (t) => n`
                      <button
                        class="swatch ${this._newIndicator.color === t ? "active" : ""}"
                        style="background:${t}"
                        @click=${() => this._newIndicator = { ...this._newIndicator, color: t }}
                      ></button>
                    `
    )}
                </div>
                <div class="row">
                  <button class="btn-primary" @click=${this._saveIndicator}>
                    ${e ? "Speichern" : "Save"}
                  </button>
                  <button @click=${() => this._newIndicator = null}>
                    ${e ? "Abbrechen" : "Cancel"}
                  </button>
                </div>
              </div>
            ` : ""}

        <div class="grid-2">
          ${this._indicators.map(
      (t) => n`
              <div class="card between">
                <div class="row">
                  <span class="dot" style="width:14px;height:14px;color:${t.color};"></span>
                  <div>
                    <strong>${t.name}</strong>
                    <p class="muted">
                      #${t.indicator_slot} · ${t.entity_id} = ${t.active_state}
                    </p>
                  </div>
                </div>
                <button class="btn-danger" @click=${() => t.id && this._deleteIndicator(t.id)}>
                  ${e ? "Löschen" : "Delete"}
                </button>
              </div>
            `
    )}
        </div>
      </div>
    `;
  }
  _renderMigration() {
    var t;
    const e = this.lang === "de";
    return n`
      <div class="stack">
        <div class="between">
          <div>
            <h2>${e ? "Vorhandene Automationen & Migrationsassistent" : "Existing automations & migration"}</h2>
            <p class="muted">
              ${e ? "Einstufung deiner HA-Automationen. Bei Übernahme wird die alte Automation nur deaktiviert (14 Tage rückgängig)." : "Classification of existing HA automations. Migrating only disables the original (14-day undo)."}
            </p>
          </div>
          <div class="row">
            <span class="badge badge-ok">${e ? "Direkt:" : "Direct:"} ${this._migSummary.direct}</span>
            <span class="badge badge-warn">${e ? "Teilweise:" : "Partial:"} ${this._migSummary.partial}</span>
            <span class="badge">${e ? "Bleibt HA:" : "HA only:"} ${this._migSummary.manual}</span>
          </div>
        </div>

        <div class="stack" style="gap:10px;">
          ${this._migrations.map(
      (i) => n`
              <div class="card between">
                <div class="stack" style="gap:6px; flex:1;">
                  <div class="row">
                    <strong>${i.name}</strong>
                    <span
                      class="badge ${i.classification === "direct" ? "badge-ok" : i.classification === "partial" ? "badge-warn" : ""}"
                    >
                      ${i.classification === "direct" ? e ? "Direkt übernehmbar" : "Direct" : i.classification === "partial" ? e ? "Teilweise" : "Partial" : e ? "Bleibt HA-Quelle" : "Stays in HA"}
                    </span>
                    ${i.enabled ? "" : n`<span class="badge">${e ? "Deaktiviert" : "Disabled"}</span>`}
                  </div>
                  <p class="muted">${e ? i.reason_de : i.reason_en}</p>
                  <div class="row">
                    ${i.target_clocks.map((s) => n`<span class="badge">${s}</span>`)}
                    ${i.pushed_apps.map((s) => n`<span class="badge badge-accent">${s}</span>`)}
                  </div>
                </div>
                <div class="row">
                  <a class="btn" href=${i.edit_url} target="_top">
                    ${e ? "In HA öffnen" : "Open in HA"}
                  </a>
                  ${i.migration && i.can_undo ? n`
                        <button @click=${() => this._undoMigration(i.migration.id)}>
                          ${e ? "Rückgängig (14 Tage)" : "Undo (14d)"}
                        </button>
                      ` : i.proposal && i.classification !== "manual" ? n`
                          <button class="btn-primary" @click=${() => this._migModal = i}>
                            ${e ? "Übernehmen …" : "Migrate …"}
                          </button>
                        ` : ""}
                </div>
              </div>
            `
    )}
        </div>
      </div>

      ${this._migModal ? n`
            <div class="modal-backdrop">
              <div class="card modal-card stack">
                <h2>${e ? "Automation übernehmen" : "Migrate automation"}: ${this._migModal.name}</h2>
                <div class="grid-2">
                  <div class="card stack" style="gap:6px;">
                    <span class="badge">${e ? "Alt (Home Assistant)" : "Old (Home Assistant)"}</span>
                    <strong>${this._migModal.name}</strong>
                    <p class="muted">${this._migModal.entity_id}</p>
                    <p class="muted">
                      ${e ? "Wird nach Bestätigung deaktiviert (nicht gelöscht)." : "Will be disabled (never deleted) upon confirmation."}
                    </p>
                  </div>
                  <div class="card stack" style="gap:6px;">
                    <span class="badge badge-accent">
                      ${e ? "Neu (AWTRIX Fleet)" : "New (AWTRIX Fleet)"} · ${this._migModal.target_kind}
                    </span>
                    <strong>${String(((t = this._migModal.proposal) == null ? void 0 : t.name) || this._migModal.name)}</strong>
                    <pre class="code-box">${JSON.stringify(this._migModal.proposal, null, 2)}</pre>
                  </div>
                </div>
                <div class="row" style="justify-content:flex-end;">
                  <button @click=${() => this._migModal = null}>
                    ${e ? "Abbrechen" : "Cancel"}
                  </button>
                  <button class="btn-primary" @click=${() => this._applyMigration(this._migModal)}>
                    ${e ? "Übernehmen & alte Automation deaktivieren" : "Confirm & disable old"}
                  </button>
                </div>
              </div>
            </div>
          ` : ""}
    `;
  }
  render() {
    if (this._editing)
      return this._renderFeedEditor();
    const e = this.lang === "de";
    return n`
      <div class="stack">
        <div class="between">
          <h1>${e ? "Inhalte" : "Content"}</h1>
          <div class="subtabs">
            <button
              class="pill ${this._subtab === "feeds" ? "active" : ""}"
              @click=${() => this._subtab = "feeds"}
            >
              ${e ? "Inhalte (Feeds)" : "Feeds"} (${this._feeds.length})
            </button>
            <button
              class="pill ${this._subtab === "indicators" ? "active" : ""}"
              @click=${() => this._subtab = "indicators"}
            >
              ${e ? "Indikatoren" : "Indicators"} (${this._indicators.length})
            </button>
            <button
              class="pill ${this._subtab === "migration" ? "active" : ""}"
              @click=${() => this._subtab = "migration"}
            >
              ${e ? "Automationen & Migration" : "Automations & Migration"} (${this._migrations.length})
            </button>
          </div>
        </div>

        ${this._loading ? n`<div class="card"><p class="muted">${e ? "Lade …" : "Loading …"}</p></div>` : this._subtab === "feeds" ? this._renderFeedsList() : this._subtab === "indicators" ? this._renderIndicators() : this._renderMigration()}
      </div>
    `;
  }
};
$.styles = [
  B,
  W`
      .subtabs {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
      }
      .pill {
        min-height: 40px;
        padding: 0 14px;
        border-radius: 999px;
        border: 1px solid var(--af-border);
        background: var(--af-surface);
        color: var(--af-text);
        cursor: pointer;
        font-weight: 500;
      }
      .pill.active {
        background: color-mix(in srgb, var(--af-primary) 18%, transparent);
        border-color: var(--af-primary);
        color: var(--af-primary);
      }
      .editor-layout {
        display: grid;
        grid-template-columns: minmax(0, 1.5fr) minmax(300px, 1fr);
        gap: 20px;
        align-items: start;
      }
      .sticky-col {
        position: sticky;
        top: 84px;
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .swatch {
        width: 36px;
        height: 36px;
        border-radius: 50%;
        border: 2px solid var(--af-border);
        cursor: pointer;
        padding: 0;
        min-height: 36px;
      }
      .swatch.active {
        border-color: var(--af-primary);
        box-shadow: 0 0 0 3px color-mix(in srgb, var(--af-primary) 35%, transparent);
      }
      .icon-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(84px, 1fr));
        gap: 8px;
      }
      .icon-tile {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
        padding: 8px 6px;
        border-radius: 10px;
        border: 1px solid var(--af-border);
        background: var(--af-surface);
        cursor: pointer;
        min-height: 76px;
      }
      .icon-tile.active {
        border-color: var(--af-primary);
        background: color-mix(in srgb, var(--af-primary) 15%, transparent);
      }
      .icon-tile img {
        width: 32px;
        height: 32px;
        image-rendering: pixelated;
        background: #0b0d10;
        border-radius: 4px;
      }
      .order-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 10px 12px;
        border-radius: 10px;
        border: 1px solid var(--af-border);
        background: var(--af-surface);
      }
      .order-row.highlight {
        border-color: var(--af-primary);
        background: color-mix(in srgb, var(--af-primary) 14%, transparent);
      }
      .icon-btn {
        min-height: 36px;
        min-width: 36px;
        padding: 0 8px;
      }
      .modal-backdrop {
        position: fixed;
        inset: 0;
        z-index: 70;
        background: rgba(0, 0, 0, 0.55);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
      }
      .modal-card {
        max-width: 640px;
        width: 100%;
        max-height: 90vh;
        overflow: auto;
      }
      pre.code-box {
        margin: 0;
        padding: 12px;
        border-radius: 10px;
        background: #0b0d10;
        color: #d7e5f0;
        font-size: 0.8rem;
        overflow-x: auto;
      }
      @media (max-width: 900px) {
        .editor-layout {
          grid-template-columns: 1fr;
        }
        .sticky-col {
          position: static;
        }
      }
    `
];
w([
  v({ attribute: !1 })
], $.prototype, "hass", 2);
w([
  v({ type: String })
], $.prototype, "lang", 2);
w([
  v({ attribute: !1 })
], $.prototype, "clocks", 2);
w([
  v({ type: Boolean })
], $.prototype, "expertMode", 2);
w([
  v({ type: String })
], $.prototype, "editFeedId", 2);
w([
  c()
], $.prototype, "_subtab", 2);
w([
  c()
], $.prototype, "_feeds", 2);
w([
  c()
], $.prototype, "_templates", 2);
w([
  c()
], $.prototype, "_icons", 2);
w([
  c()
], $.prototype, "_indicators", 2);
w([
  c()
], $.prototype, "_migrations", 2);
w([
  c()
], $.prototype, "_migSummary", 2);
w([
  c()
], $.prototype, "_loading", 2);
w([
  c()
], $.prototype, "_editing", 2);
w([
  c()
], $.prototype, "_preview", 2);
w([
  c()
], $.prototype, "_saving", 2);
w([
  c()
], $.prototype, "_orderClockUid", 2);
w([
  c()
], $.prototype, "_clockApps", 2);
w([
  c()
], $.prototype, "_dragIndex", 2);
w([
  c()
], $.prototype, "_migModal", 2);
w([
  c()
], $.prototype, "_newIndicator", 2);
$ = w([
  F("awtrix-feeds-view")
], $);
var ye = Object.defineProperty, we = Object.getOwnPropertyDescriptor, C = (e, t, i, s) => {
  for (var a = s > 1 ? void 0 : s ? we(t, i) : t, r = e.length - 1, o; r >= 0; r--)
    (o = e[r]) && (a = (s ? o(t, i, a) : o(a)) || a);
  return s && a && ye(t, i, a), a;
};
let A = class extends N {
  constructor() {
    super(...arguments), this.lang = "de", this._tab = "library", this._icons = [], this._search = "", this._lmQuery = "", this._lmPage = 0, this._lmTotal = 0, this._lmItems = [], this._lmLoading = !1, this._syncing = !1, this._syncReport = null, this._uploadId = "", this._uploadAlias = "", this._uploadB64 = "", this._initialized = !1;
  }
  connectedCallback() {
    super.connectedCallback(), this.hass && !this._initialized && (this._initialized = !0, this._loadIcons());
  }
  updated(e) {
    e.has("hass") && this.hass && !this._initialized && (this._initialized = !0, this._loadIcons());
  }
  _toast(e, t = !1) {
    this.dispatchEvent(
      new CustomEvent("toast", { detail: { message: e, isError: t }, bubbles: !0, composed: !0 })
    );
  }
  async _loadIcons() {
    if (this.hass)
      try {
        const e = await this.hass.callWS({
          type: "awtrix_fleet/icons/list",
          search: this._search || null,
          limit: 200
        });
        this._icons = e.items;
      } catch (e) {
        this._toast(e instanceof Error ? e.message : String(e), !0);
      }
  }
  async _searchLaMetric(e = 0, t = !1) {
    this._lmLoading = !0, this._lmPage = e;
    try {
      const i = await this.hass.callWS({
        type: "awtrix_fleet/icons/lametric/search",
        query: this._lmQuery,
        page: e,
        page_size: 24,
        refresh_remote: t
      });
      this._lmItems = i.items, this._lmTotal = i.total;
    } catch (i) {
      this._toast(i instanceof Error ? i.message : String(i), !0);
    } finally {
      this._lmLoading = !1;
    }
  }
  async _importLaMetric(e) {
    try {
      await this.hass.callWS({
        type: "awtrix_fleet/icons/lametric/import",
        lametric_id: e.id,
        alias: e.title
      }), this._toast(`Icon #${e.id} (${e.title}) importiert!`), await this._loadIcons();
    } catch (t) {
      this._toast(t instanceof Error ? t.message : String(t), !0);
    }
  }
  async _deleteIcon(e) {
    await this.hass.callWS({ type: "awtrix_fleet/icons/delete", icon_id: e }), await this._loadIcons();
  }
  _handleFileChange(e) {
    var s;
    const t = (s = e.target.files) == null ? void 0 : s[0];
    if (!t) return;
    this._uploadId || (this._uploadId = t.name.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_-]+/g, "_"));
    const i = new FileReader();
    i.onload = () => {
      this._uploadB64 = String(i.result || "");
    }, i.readAsDataURL(t);
  }
  async _uploadCustom() {
    if (!(!this._uploadId || !this._uploadB64))
      try {
        await this.hass.callWS({
          type: "awtrix_fleet/icons/upload",
          icon_id: this._uploadId,
          alias: this._uploadAlias || null,
          data_base64: this._uploadB64
        }), this._uploadId = "", this._uploadAlias = "", this._uploadB64 = "", this._tab = "library", this._toast(this.lang === "de" ? "Icon als 8×8 GIF gespeichert" : "Icon saved as 8×8 GIF"), await this._loadIcons();
      } catch (e) {
        this._toast(e instanceof Error ? e.message : String(e), !0);
      }
  }
  async _syncAllClocks() {
    this._syncing = !0, this._syncReport = null;
    try {
      const e = await this.hass.callWS({ type: "awtrix_fleet/icons/sync" }), t = Object.entries(e.clocks).map(
        ([i, s]) => `${i.slice(-4)}: +${s.uploaded.length} hochgeladen, ${s.skipped.length} aktuell` + (s.errors.length ? ` (${s.errors.length} Fehler)` : "")
      );
      this._syncReport = t.join(" · ") || "Keine Uhren verbunden", this._toast(this.lang === "de" ? "Icon-Sync abgeschlossen" : "Icon sync finished");
    } catch (e) {
      this._toast(e instanceof Error ? e.message : String(e), !0);
    } finally {
      this._syncing = !1;
    }
  }
  render() {
    const e = this.lang === "de";
    return n`
      <div class="stack">
        <div class="between">
          <div>
            <h1>${e ? "Icon-Library" : "Icon library"}</h1>
            <p class="muted">
              ${e ? "8×8-GIF-Icons zentral verwalten, aus LaMetric importieren und per SHA-256-Abgleich auf alle Uhren synchronisieren." : "Manage 8×8 GIF icons centrally, import from LaMetric, and sync to all clocks."}
            </p>
          </div>
          <div class="row">
            <button
              class="btn-primary"
              ?disabled=${this._syncing || this._icons.length === 0}
              @click=${this._syncAllClocks}
            >
              ${this._syncing ? e ? "Synchronisiere …" : "Syncing …" : e ? "Mit allen Uhren synchronisieren" : "Sync to all clocks"}
            </button>
          </div>
        </div>

        ${this._syncReport ? n`<div class="banner">${this._syncReport}</div>` : ""}

        <div class="row">
          <button
            class="pill ${this._tab === "library" ? "active" : ""}"
            @click=${() => this._tab = "library"}
          >
            ${e ? "Meine Icons" : "My icons"} (${this._icons.length})
          </button>
          <button
            class="pill ${this._tab === "lametric" ? "active" : ""}"
            @click=${() => {
      this._tab = "lametric", this._lmItems.length === 0 && this._searchLaMetric(0, !1);
    }}
          >
            ${e ? "LaMetric durchsuchen" : "Browse LaMetric"}
          </button>
          <button
            class="pill ${this._tab === "upload" ? "active" : ""}"
            @click=${() => this._tab = "upload"}
          >
            + ${e ? "Eigenes Icon hochladen" : "Upload custom icon"}
          </button>
        </div>

        ${this._tab === "library" ? n`
              <div class="row">
                <input
                  type="search"
                  style="max-width:340px"
                  placeholder=${e ? "Nach ID oder Name suchen …" : "Search ID or name …"}
                  .value=${this._search}
                  @input=${(t) => {
      this._search = t.target.value, this._loadIcons();
    }}
                />
              </div>

              ${this._icons.length === 0 ? n`
                    <div class="card stack">
                      <h3>${e ? "Deine Library ist noch leer" : "Your library is empty"}</h3>
                      <p class="muted">
                        ${e ? "Importiere Icons direkt aus dem LaMetric-Katalog (Original-ID bleibt erhalten) oder lade eigene Bilder hoch." : "Import icons from LaMetric (numeric IDs are preserved) or upload your own images."}
                      </p>
                      <div class="row">
                        <button
                          class="btn-primary"
                          @click=${() => {
      this._tab = "lametric", this._searchLaMetric(0, !1);
    }}
                        >
                          ${e ? "LaMetric-Katalog öffnen" : "Open LaMetric catalog"}
                        </button>
                        <button @click=${() => this._tab = "upload"}>
                          ${e ? "Bild hochladen" : "Upload image"}
                        </button>
                      </div>
                    </div>
                  ` : n`
                    <div class="icon-grid">
                      ${this._icons.map(
      (t) => n`
                          <div class="icon-card">
                            ${t.data_url ? n`<img class="pixel-thumb" src=${t.data_url} alt=${t.icon_id} />` : n`<div class="pixel-thumb"></div>`}
                            <strong>${t.alias || t.icon_id}</strong>
                            <span class="muted" style="font-size:0.78rem;">
                              ID: <code>${t.icon_id}</code> · ${t.size_bytes} B
                            </span>
                            <div class="row" style="gap:6px;">
                              <span class="badge">${t.source}</span>
                              ${t.animated ? n`<span class="badge badge-accent">GIF</span>` : ""}
                            </div>
                            <button class="btn-danger" style="min-height:34px;font-size:0.8rem;" @click=${() => this._deleteIcon(t.icon_id)}>
                              ${e ? "Löschen" : "Delete"}
                            </button>
                          </div>
                        `
    )}
                    </div>
                  `}
            ` : this._tab === "lametric" ? n`
                <div class="row">
                  <input
                    type="search"
                    style="max-width:340px"
                    placeholder=${e ? "LaMetric suchen (z. B. temp, bell, 5453) …" : "Search LaMetric …"}
                    .value=${this._lmQuery}
                    @input=${(t) => this._lmQuery = t.target.value}
                    @keydown=${(t) => t.key === "Enter" && this._searchLaMetric(0, !0)}
                  />
                  <button class="btn-primary" @click=${() => this._searchLaMetric(0, !0)}>
                    ${e ? "Suchen" : "Search"}
                  </button>
                </div>

                ${this._lmLoading ? n`<div class="card"><p class="muted">${e ? "Lade Katalog …" : "Loading catalog …"}</p></div>` : n`
                      <div class="icon-grid">
                        ${this._lmItems.map(
      (t) => n`
                            <div class="icon-card">
                              <img
                                class="pixel-thumb"
                                src=${t.thumb_url}
                                alt=${t.title}
                                loading="lazy"
                              />
                              <strong>${t.title}</strong>
                              <span class="muted">#${t.id}</span>
                              <button
                                class="btn-primary"
                                style="min-height:36px;"
                                @click=${() => this._importLaMetric(t)}
                              >
                                ${e ? "Importieren" : "Import"}
                              </button>
                            </div>
                          `
    )}
                      </div>
                      ${this._lmTotal > 24 ? n`
                            <div class="row" style="justify-content:center;">
                              <button
                                ?disabled=${this._lmPage === 0}
                                @click=${() => this._searchLaMetric(this._lmPage - 1, !1)}
                              >
                                ← ${e ? "Zurück" : "Prev"}
                              </button>
                              <span class="muted">Seite ${this._lmPage + 1}</span>
                              <button
                                ?disabled=${(this._lmPage + 1) * 24 >= this._lmTotal}
                                @click=${() => this._searchLaMetric(this._lmPage + 1, !1)}
                              >
                                ${e ? "Weiter" : "Next"} →
                              </button>
                            </div>
                          ` : ""}
                    `}
              ` : n`
                <div class="card stack" style="max-width:520px;">
                  <h3>${e ? "Eigenes Icon hochladen (wird zu 8×8 GIF)" : "Upload custom icon (converted to 8×8 GIF)"}</h3>
                  <div class="field">
                    <label>${e ? "Bilddatei (GIF, PNG, JPG)" : "Image file (GIF, PNG, JPG)"}</label>
                    <input type="file" accept="image/gif,image/png,image/jpeg" @change=${this._handleFileChange} />
                  </div>
                  <div class="field">
                    <label>${e ? "Icon-ID (Dateiname auf der Uhr)" : "Icon ID"}</label>
                    <input
                      type="text"
                      placeholder="z. B. klingel oder 5453"
                      .value=${this._uploadId}
                      @input=${(t) => this._uploadId = t.target.value}
                    />
                  </div>
                  <div class="field">
                    <label>${e ? "Anzeigename (optional)" : "Alias (optional)"}</label>
                    <input
                      type="text"
                      placeholder="Türklingel"
                      .value=${this._uploadAlias}
                      @input=${(t) => this._uploadAlias = t.target.value}
                    />
                  </div>
                  <button
                    class="btn-primary"
                    ?disabled=${!this._uploadId || !this._uploadB64}
                    @click=${this._uploadCustom}
                  >
                    ${e ? "In Library speichern" : "Save to library"}
                  </button>
                </div>
              `}
      </div>
    `;
  }
};
A.styles = [
  B,
  W`
      .icon-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
        gap: 12px;
      }
      .icon-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 8px;
        padding: 14px;
        border-radius: var(--af-radius);
        border: 1px solid var(--af-border);
        background: var(--af-card);
        text-align: center;
      }
      .pixel-thumb {
        width: 48px;
        height: 48px;
        image-rendering: pixelated;
        background: #0b0d10;
        border-radius: 8px;
        border: 1px solid var(--af-border);
        object-fit: contain;
      }
      .pill {
        min-height: 40px;
        padding: 0 14px;
        border-radius: 999px;
        border: 1px solid var(--af-border);
        background: var(--af-surface);
        color: var(--af-text);
        cursor: pointer;
        font-weight: 500;
      }
      .pill.active {
        background: color-mix(in srgb, var(--af-primary) 18%, transparent);
        border-color: var(--af-primary);
        color: var(--af-primary);
      }
    `
];
C([
  v({ attribute: !1 })
], A.prototype, "hass", 2);
C([
  v({ type: String })
], A.prototype, "lang", 2);
C([
  c()
], A.prototype, "_tab", 2);
C([
  c()
], A.prototype, "_icons", 2);
C([
  c()
], A.prototype, "_search", 2);
C([
  c()
], A.prototype, "_lmQuery", 2);
C([
  c()
], A.prototype, "_lmPage", 2);
C([
  c()
], A.prototype, "_lmTotal", 2);
C([
  c()
], A.prototype, "_lmItems", 2);
C([
  c()
], A.prototype, "_lmLoading", 2);
C([
  c()
], A.prototype, "_syncing", 2);
C([
  c()
], A.prototype, "_syncReport", 2);
C([
  c()
], A.prototype, "_uploadId", 2);
C([
  c()
], A.prototype, "_uploadAlias", 2);
C([
  c()
], A.prototype, "_uploadB64", 2);
A = C([
  F("awtrix-icons-view")
], A);
var xe = Object.defineProperty, ke = Object.getOwnPropertyDescriptor, X = (e, t, i, s) => {
  for (var a = s > 1 ? void 0 : s ? ke(t, i) : t, r = e.length - 1, o; r >= 0; r--)
    (o = e[r]) && (a = (s ? o(t, i, a) : o(a)) || a);
  return s && a && xe(t, i, a), a;
};
let R = class extends N {
  constructor() {
    super(...arguments), this.lang = "de", this._items = [], this._hardcodedCount = 0, this._loading = !1, this._query = "", this._initialized = !1;
  }
  connectedCallback() {
    super.connectedCallback(), this.hass && !this._initialized && (this._initialized = !0, this._load(!1));
  }
  updated(e) {
    e.has("hass") && this.hass && !this._initialized && (this._initialized = !0, this._load(!1));
  }
  async _load(e) {
    if (this.hass) {
      this._loading = !0;
      try {
        const t = await this.hass.callWS({
          type: "awtrix_fleet/inventory/get",
          rescan: e
        });
        this._items = t.items, this._hardcodedCount = t.hardcoded_count;
      } finally {
        this._loading = !1;
      }
    }
  }
  render() {
    const e = this._query.trim().toLowerCase(), t = e ? this._items.filter(
      (i) => i.name.toLowerCase().includes(e) || i.pushed_apps.some((s) => s.toLowerCase().includes(e)) || i.target_clocks.some((s) => s.toLowerCase().includes(e))
    ) : this._items;
    return n`
      <div class="stack">
        <div class="card banner-accent stack">
          <div class="between">
            <div>
              <h2>${d(this.lang, "phase2_content_title")}</h2>
              <p class="muted" style="margin-top:4px;">${d(this.lang, "phase2_content_desc")}</p>
            </div>
            <span class="badge badge-accent">${d(this.lang, "phase2_badge")}</span>
          </div>
        </div>

        <div class="between">
          <div>
            <h2>${d(this.lang, "inventory_title")} (${t.length})</h2>
            <p class="muted">${d(this.lang, "inventory_subtitle")}</p>
          </div>
          <div class="row">
            <input
              type="search"
              style="width:240px;"
              aria-label=${d(this.lang, "inventory_search")}
              placeholder=${d(this.lang, "inventory_search")}
              .value=${this._query}
              @input=${(i) => this._query = i.target.value}
            />
            <button ?disabled=${this._loading} @click=${() => void this._load(!0)}>
              ↻ ${d(this.lang, "inventory_rescan")}
            </button>
          </div>
        </div>

        ${this._hardcodedCount > 0 ? n`<div class="banner banner-warn">
              ⚠ ${d(this.lang, "inventory_hardcoded_banner")} (${this._hardcodedCount})
            </div>` : ""}

        ${t.length === 0 ? n`<div class="card"><p class="muted">${d(this.lang, "inventory_empty")}</p></div>` : n`
              <div class="grid-2">
                ${t.map(
      (i) => n`
                    <div class="card inv-card">
                      <div class="between">
                        <h3>${i.name}</h3>
                        <span class="badge ${i.enabled ? "badge-ok" : ""}">
                          ${i.enabled ? d(this.lang, "inventory_active") : d(this.lang, "inventory_disabled")}
                        </span>
                      </div>

                      <div class="chips">
                        ${i.target_clocks.map(
        (s) => n`<span class="badge badge-accent">${s}</span>`
      )}
                        ${i.pushed_apps.map(
        (s) => n`<span class="badge">App: ${s}</span>`
      )}
                        ${i.commands.filter((s) => s !== "apps/pushed").map((s) => n`<span class="badge">${s}</span>`)}
                        ${i.blueprint_name ? n`<span class="badge badge-accent">${i.blueprint_name}</span>` : ""}
                        ${i.hardcoded_prefixes.map(
        (s) => n`<span class="badge badge-warn">Fest kodiert: ${s}</span>`
      )}
                      </div>

                      <div class="between">
                        <span class="muted">
                          ${d(this.lang, "inventory_last_run")}:
                          ${i.last_triggered ? i.last_triggered.slice(0, 16).replace("T", " ") : d(this.lang, "inventory_never")}
                        </span>
                        <a class="btn" href=${i.edit_url}>
                          ${d(this.lang, "inventory_open_editor")} ↗
                        </a>
                      </div>
                    </div>
                  `
    )}
              </div>
            `}
      </div>
    `;
  }
};
R.styles = [
  B,
  W`
      .inv-card {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .chips {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
      }
    `
];
X([
  v({ attribute: !1 })
], R.prototype, "hass", 2);
X([
  v({ type: String })
], R.prototype, "lang", 2);
X([
  c()
], R.prototype, "_items", 2);
X([
  c()
], R.prototype, "_hardcodedCount", 2);
X([
  c()
], R.prototype, "_loading", 2);
X([
  c()
], R.prototype, "_query", 2);
R = X([
  F("awtrix-inventory-view")
], R);
var Ae = Object.defineProperty, Se = Object.getOwnPropertyDescriptor, T = (e, t, i, s) => {
  for (var a = s > 1 ? void 0 : s ? Se(t, i) : t, r = e.length - 1, o; r >= 0; r--)
    (o = e[r]) && (a = (s ? o(t, i, a) : o(a)) || a);
  return s && a && Ae(t, i, a), a;
};
const Ee = ["#F59E0B", "#EF4444", "#FFFFFF", "#38BDF8", "#22C55E"], ze = [
  { chip: "name", labelDe: "+ Name", labelEn: "+ Name" },
  { chip: "state", labelDe: "+ Zustand", labelEn: "+ State" },
  { chip: "duration", labelDe: "+ Dauer", labelEn: "+ Duration" },
  { chip: "time", labelDe: "+ Uhrzeit", labelEn: "+ Time" },
  { chip: "previous_state", labelDe: "+ Vorher", labelEn: "+ Previous" },
  { chip: "other_entity", labelDe: "+ Wert eines anderen Sensors", labelEn: "+ Other sensor value" }
];
function Ft() {
  return {
    name: "",
    enabled: !0,
    trigger: {
      type: "state",
      entity_id: "",
      to_state: "on",
      for_seconds: 0,
      operator: "above",
      threshold: 1e3,
      automation_entity_id: ""
    },
    tokens: [
      { type: "text", value: "Wohnungstür seit " },
      { type: "chip", chip: "duration" },
      { type: "text", value: " offen" }
    ],
    icon: "",
    color: "#F59E0B",
    sound: "",
    wakeup: !0,
    stack: !0,
    priority: "normal",
    also_mobile_service: "",
    behavior: {
      display_mode: "once",
      duration_s: 20,
      repeat_mode: "none",
      repeat_interval_min: 10,
      repeat_max_count: 3,
      dismiss_mode: "after_duration",
      dismiss_state: "off",
      dismiss_entity_id: "",
      dismiss_entity_state: "off"
    },
    targets: { mode: "all", uids: [], area_ids: [] },
    quiet: {
      cooldown_s: 0,
      sleep_behavior: "indicator_only",
      sleep_indicator_id: 1,
      sleep_indicator_color: "#F59E0B"
    }
  };
}
let S = class extends N {
  constructor() {
    super(...arguments), this.lang = "de", this.clocks = [], this.expertMode = !1, this._items = [], this._history = [], this._loading = !0, this._editing = null, this._preview = null, this._showJinja = !1, this._appendText = "", this._dragTokenIdx = null, this._selectedTokenIdx = null, this._saving = !1, this._initialized = !1;
  }
  connectedCallback() {
    super.connectedCallback(), this.hass && !this._initialized && (this._initialized = !0, this._loadAll());
  }
  updated(e) {
    e.has("hass") && this.hass && !this._initialized && (this._initialized = !0, this._loadAll());
  }
  _toast(e, t = !1) {
    this.dispatchEvent(
      new CustomEvent("toast", { detail: { message: e, isError: t }, bubbles: !0, composed: !0 })
    );
  }
  async _loadAll() {
    if (this.hass) {
      this._loading = !0;
      try {
        const [e, t] = await Promise.all([
          this.hass.callWS({
            type: "awtrix_fleet/notifications/list"
          }),
          this.hass.callWS({
            type: "awtrix_fleet/notifications/history",
            limit: 40
          })
        ]);
        this._items = e.items, this._history = t.items;
      } catch (e) {
        this._toast(e instanceof Error ? e.message : String(e), !0);
      } finally {
        this._loading = !1;
      }
    }
  }
  _openEditor(e) {
    this._editing = structuredClone(e), this._selectedTokenIdx = null, this._refreshPreview();
  }
  _patch(e) {
    this._editing && (this._editing = { ...this._editing, ...e }, this._refreshPreview());
  }
  async _refreshPreview() {
    if (!(!this._editing || !this.hass))
      try {
        this._preview = await this.hass.callWS({
          type: "awtrix_fleet/notifications/preview",
          notification: this._editing,
          lang: this.lang
        });
      } catch {
      }
  }
  _addTextToken() {
    !this._editing || !this._appendText || (this._patch({
      tokens: [...this._editing.tokens, { type: "text", value: this._appendText }]
    }), this._appendText = "");
  }
  _addChip(e) {
    if (!this._editing) return;
    const t = { type: "chip", chip: e }, i = [...this._editing.tokens, t];
    this._patch({ tokens: i }), this._selectedTokenIdx = i.length - 1;
  }
  _moveToken(e, t) {
    if (!this._editing || t < 0 || t >= this._editing.tokens.length) return;
    const i = [...this._editing.tokens], [s] = i.splice(e, 1);
    i.splice(t, 0, s), this._patch({ tokens: i }), this._selectedTokenIdx = t;
  }
  _removeToken(e) {
    if (!this._editing) return;
    const t = this._editing.tokens.filter((i, s) => s !== e);
    this._patch({ tokens: t.length ? t : [{ type: "text", value: "" }] }), this._selectedTokenIdx = null;
  }
  async _save() {
    if (this._editing) {
      this._saving = !0;
      try {
        await this.hass.callWS({
          type: "awtrix_fleet/notifications/save",
          notification: this._editing
        }), this._toast(this.lang === "de" ? "Notification gespeichert" : "Notification saved"), this._editing = null, await this._loadAll(), this.dispatchEvent(new CustomEvent("refresh-fleet", { bubbles: !0, composed: !0 }));
      } catch (e) {
        this._toast(e instanceof Error ? e.message : String(e), !0);
      } finally {
        this._saving = !1;
      }
    }
  }
  async _delete(e) {
    await this.hass.callWS({ type: "awtrix_fleet/notifications/delete", id: e }), this._toast(this.lang === "de" ? "Notification gelöscht" : "Notification deleted"), await this._loadAll();
  }
  async _test(e) {
    try {
      const t = await this.hass.callWS({
        type: "awtrix_fleet/notifications/test",
        notification: e
      });
      this._toast(`Test (${t.status}): ${t.text}`), await this._loadAll();
    } catch (t) {
      this._toast(t instanceof Error ? t.message : String(t), !0);
    }
  }
  async _resend(e) {
    try {
      await this.hass.callWS({ type: "awtrix_fleet/notifications/resend", record_id: e }), this._toast(this.lang === "de" ? "Erneut gesendet" : "Resent"), await this._loadAll();
    } catch (t) {
      this._toast(t instanceof Error ? t.message : String(t), !0);
    }
  }
  _chipLabel(e) {
    return e.type === "text" ? e.value || "…" : {
      name: (this.lang === "de", "Name"),
      state: this.lang === "de" ? "Zustand" : "State",
      duration: this.lang === "de" ? "Dauer" : "Duration",
      time: this.lang === "de" ? "Uhrzeit" : "Time",
      previous_state: this.lang === "de" ? "Vorher" : "Previous",
      other_entity: e.entity_id || (this.lang === "de" ? "Anderer Sensor" : "Other sensor")
    }[e.chip || "state"] || "Chip";
  }
  _renderEditor() {
    var o, u, h, m, p;
    const e = this._editing, t = this.lang === "de", i = e.trigger, s = e.behavior, a = this._selectedTokenIdx !== null && e.tokens[this._selectedTokenIdx] || null, r = this._history.filter((l) => !e.id || l.item_id === e.id).slice(0, 8);
    return n`
      <div class="stack">
        <div class="between">
          <div>
            <button class="btn-ghost" @click=${() => this._editing = null}>
              ← ${t ? "Zurück zu Notifications" : "Back to notifications"}
            </button>
            <h1>${e.name || (t ? "Neue Notification" : "New notification")}</h1>
          </div>
          <div class="row">
            <button @click=${() => this._editing = null}>${t ? "Abbrechen" : "Cancel"}</button>
            <button class="btn-primary" ?disabled=${this._saving} @click=${this._save}>
              ${t ? "Notification speichern" : "Save notification"}
            </button>
          </div>
        </div>

        <div class="editor-layout">
          <div class="stack">
            <div class="card stack">
              <div class="field">
                <label>${t ? "Name der Notification" : "Notification name"}</label>
                <input
                  type="text"
                  placeholder="Wohnungstür offen gelassen"
                  .value=${e.name}
                  @input=${(l) => this._patch({ name: l.target.value })}
                />
              </div>

              <h3>1 · ${t ? "Wann soll sie kommen?" : "When should it trigger?"}</h3>
              <div class="trigger-grid">
                ${[
      ["state", t ? "Zustand ändert sich" : "State changes", t ? "z. B. Tür geht auf" : "e.g. door opens"],
      ["threshold", t ? "Wert über/unter …" : "Above/below …", t ? "z. B. CO₂ über 1200" : "e.g. CO₂ > 1200"],
      ["automation", t ? "Wenn eine Automation läuft" : "When automation runs", t ? "koppelt an Bestehendes" : "hooks existing"],
      ["action_only", t ? "Nur per Action" : "Action only", "awtrix_fleet.notify"]
    ].map(
      ([l, _, g]) => n`
                    <button
                      class="trigger-card ${i.type === l ? "active" : ""}"
                      @click=${() => this._patch({ trigger: { ...i, type: l } })}
                    >
                      <strong>${_}</strong>
                      <span class="muted" style="font-size:0.78rem;">${g}</span>
                    </button>
                  `
    )}
              </div>

              ${i.type === "state" ? n`
                    <div class="grid-2">
                      <div class="field">
                        <label>${t ? "Entität" : "Entity"}</label>
                        <input
                          type="text"
                          placeholder="binary_sensor.wohnungstur"
                          .value=${i.entity_id}
                          @input=${(l) => this._patch({
      trigger: { ...i, entity_id: l.target.value }
    })}
                        />
                      </div>
                      <div class="field">
                        <label>${t ? "Wechselt zu" : "Changes to"}</label>
                        <input
                          type="text"
                          .value=${i.to_state}
                          @input=${(l) => this._patch({
      trigger: { ...i, to_state: l.target.value }
    })}
                        />
                      </div>
                      <div class="field">
                        <label>${t ? "Für mindestens (Sekunden)" : "For at least (seconds)"}</label>
                        <input
                          type="number"
                          min="0"
                          .value=${String(i.for_seconds)}
                          @input=${(l) => this._patch({
      trigger: {
        ...i,
        for_seconds: Number(l.target.value) || 0
      }
    })}
                        />
                      </div>
                    </div>
                  ` : i.type === "threshold" ? n`
                      <div class="grid-2">
                        <div class="field">
                          <label>${"Sensor"}</label>
                          <input
                            type="text"
                            placeholder="sensor.bu_co2"
                            .value=${i.entity_id}
                            @input=${(l) => this._patch({
      trigger: { ...i, entity_id: l.target.value }
    })}
                          />
                        </div>
                        <div class="row">
                          <select
                            .value=${i.operator}
                            @change=${(l) => this._patch({
      trigger: {
        ...i,
        operator: l.target.value
      }
    })}
                          >
                            <option value="above">${t ? "über" : "above"}</option>
                            <option value="below">${t ? "unter" : "below"}</option>
                          </select>
                          <input
                            type="number"
                            .value=${String(i.threshold)}
                            @input=${(l) => this._patch({
      trigger: {
        ...i,
        threshold: Number(l.target.value) || 0
      }
    })}
                          />
                        </div>
                      </div>
                    ` : i.type === "automation" ? n`
                        <div class="field">
                          <label>${t ? "Bestehende HA-Automation" : "Existing HA automation"}</label>
                          <input
                            type="text"
                            placeholder="automation.klingel_awtrix_ding_dong"
                            .value=${i.automation_entity_id}
                            @input=${(l) => this._patch({
      trigger: {
        ...i,
        automation_entity_id: l.target.value
      }
    })}
                          />
                          <span class="muted">
                            ${t ? "Die bestehende Automation bleibt unverändert – wir lauschen auf automation_triggered." : "Existing automation stays untouched – we listen to automation_triggered."}
                          </span>
                        </div>
                      ` : n`
                        <p class="muted">
                          ${t ? `Aufrufbar über Aktion awtrix_fleet.notify mit notification_id: "${e.slug || e.id || "…"}".` : `Call via action awtrix_fleet.notify with notification_id: "${e.slug || e.id || "…"}".`}
                        </p>
                      `}
            </div>

            <div class="card stack">
              <h3>2 · ${t ? "Was soll draufstehen?" : "Message content"}</h3>
              <p class="muted">
                ${t ? "Text einfach tippen. Blaue Bausteine sind Live-Werte – ziehe sie (oder nutze ←/→) an die gewünschte Stelle." : "Type text and add blue live-value chips. Drag or use ←/→ arrows to reorder."}
              </p>

              <div class="token-canvas">
                ${e.tokens.map(
      (l, _) => n`
                    <span
                      class="token-pill ${l.type === "chip" ? "chip" : ""} ${this._selectedTokenIdx === _ ? "selected" : ""}"
                      draggable="true"
                      @click=${() => this._selectedTokenIdx = _}
                      @dragstart=${() => this._dragTokenIdx = _}
                      @dragover=${(g) => g.preventDefault()}
                      @drop=${() => {
        this._dragTokenIdx !== null && this._dragTokenIdx !== _ && this._moveToken(this._dragTokenIdx, _), this._dragTokenIdx = null;
      }}
                    >
                      <span>${this._chipLabel(l)}</span>
                      <button
                        class="mini-btn btn-ghost"
                        aria-label="Remove"
                        @click=${(g) => {
        g.stopPropagation(), this._removeToken(_);
      }}
                      >
                        ×
                      </button>
                    </span>
                  `
    )}
              </div>

              ${a && this._selectedTokenIdx !== null ? n`
                    <div class="row" style="padding:10px;border-radius:10px;background:var(--af-surface);">
                      <button
                        class="mini-btn"
                        aria-label="Move left"
                        ?disabled=${this._selectedTokenIdx === 0}
                        @click=${() => this._moveToken(this._selectedTokenIdx, this._selectedTokenIdx - 1)}
                      >
                        ←
                      </button>
                      <button
                        class="mini-btn"
                        aria-label="Move right"
                        ?disabled=${this._selectedTokenIdx === e.tokens.length - 1}
                        @click=${() => this._moveToken(this._selectedTokenIdx, this._selectedTokenIdx + 1)}
                      >
                        →
                      </button>
                      ${a.type === "chip" ? n`
                            ${a.chip === "other_entity" ? n`
                                  <input
                                    type="text"
                                    style="max-width:220px"
                                    placeholder="sensor.andere_entitaet"
                                    .value=${a.entity_id || ""}
                                    @input=${(l) => {
      const _ = [...e.tokens];
      _[this._selectedTokenIdx] = {
        ...a,
        entity_id: l.target.value
      }, this._patch({ tokens: _ });
    }}
                                  />
                                ` : ""}
                            <input
                              type="text"
                              style="max-width:84px"
                              placeholder=${t ? "Einheit" : "Unit"}
                              .value=${a.unit || ""}
                              @input=${(l) => {
      const _ = [...e.tokens];
      _[this._selectedTokenIdx] = {
        ...a,
        unit: l.target.value
      }, this._patch({ tokens: _ });
    }}
                            />
                            <input
                              type="text"
                              style="max-width:100px"
                              placeholder="#FFAA00"
                              .value=${a.color || ""}
                              @input=${(l) => {
      const _ = [...e.tokens];
      _[this._selectedTokenIdx] = {
        ...a,
        color: l.target.value
      }, this._patch({ tokens: _ });
    }}
                            />
                          ` : n`
                            <input
                              type="text"
                              style="flex:1"
                              .value=${a.value || ""}
                              @input=${(l) => {
      const _ = [...e.tokens];
      _[this._selectedTokenIdx] = {
        ...a,
        value: l.target.value
      }, this._patch({ tokens: _ });
    }}
                            />
                          `}
                    </div>
                  ` : ""}

              <div class="row">
                <input
                  type="text"
                  style="flex:1"
                  placeholder=${t ? "Text anhängen, z. B. – bitte schließen" : "Append text"}
                  .value=${this._appendText}
                  @input=${(l) => this._appendText = l.target.value}
                  @keydown=${(l) => l.key === "Enter" && this._addTextToken()}
                />
                <button @click=${this._addTextToken}>${t ? "Hinzufügen" : "Add"}</button>
              </div>

              <div>
                <span class="muted">${t ? "Baustein einfügen:" : "Insert chip:"}</span>
                <div class="row" style="margin-top:6px;">
                  ${ze.map(
      (l) => n`
                      <button class="chip-add" @click=${() => this._addChip(l.chip)}>
                        ${t ? l.labelDe : l.labelEn}
                      </button>
                    `
    )}
                </div>
              </div>
            </div>

            <div class="card stack">
              <h3>3 · ${t ? "Wie soll sie aussehen?" : "Appearance"}</h3>
              <div class="row">
                ${Ee.map(
      (l) => n`
                    <button
                      class="swatch ${e.color === l ? "active" : ""}"
                      style="background:${l}"
                      aria-label=${l}
                      @click=${() => this._patch({ color: l })}
                    ></button>
                  `
    )}
                <input
                  type="text"
                  style="max-width:120px"
                  placeholder="Icon-ID"
                  .value=${e.icon}
                  @input=${(l) => this._patch({ icon: l.target.value })}
                />
              </div>
              <div class="row">
                <button
                  class="pill ${e.wakeup ? "active" : ""}"
                  @click=${() => this._patch({ wakeup: !e.wakeup })}
                >
                  ${t ? "Display aufwecken" : "Wake display"}
                </button>
                <button
                  class="pill ${e.stack ? "" : "active"}"
                  @click=${() => this._patch({ stack: !e.stack })}
                >
                  ${t ? "Sofort vordrängeln (wichtig)" : "High priority (replace)"}
                </button>
                <input
                  type="text"
                  style="max-width:210px"
                  placeholder=${t ? "Auch aufs Handy (z. B. notify.n)" : "Mobile notify service"}
                  .value=${e.also_mobile_service}
                  @input=${(l) => this._patch({ also_mobile_service: l.target.value })}
                />
              </div>
            </div>

            <div class="card stack">
              <h3>4 · ${t ? "Wie lange, wie oft, wann weg?" : "Duration, repeat, dismiss"}</h3>

              <div class="field">
                <label>${t ? "Anzeigen" : "Display"}</label>
                <div class="row">
                  ${[
      ["once", t ? "Einmal kurz" : "Once briefly"],
      ["hold", t ? "Stehen lassen, bis ich es wegdrücke" : "Hold until dismissed"],
      ["while_active", t ? "Solange der Auslöser zutrifft" : "While trigger active"]
    ].map(
      ([l, _]) => n`
                      <button
                        class="pill ${s.display_mode === l ? "active" : ""}"
                        @click=${() => this._patch({ behavior: { ...s, display_mode: l } })}
                      >
                        ${_}
                      </button>
                    `
    )}
                </div>
              </div>

              ${s.display_mode === "once" ? n`
                    <div class="field">
                      <div class="between">
                        <label>${t ? "Dauer" : "Duration"}</label>
                        <strong>${s.duration_s} s</strong>
                      </div>
                      <input
                        type="range"
                        min="3"
                        max="60"
                        .value=${String(s.duration_s)}
                        @input=${(l) => this._patch({
      behavior: {
        ...s,
        duration_s: Number(l.target.value)
      }
    })}
                      />
                    </div>
                  ` : ""}

              <div class="field">
                <label>${t ? "Wiederholen" : "Repeat"}</label>
                <div class="row">
                  ${[
      ["none", t ? "Nein" : "No"],
      ["interval", t ? "In Abständen erinnern" : "Remind at intervals"],
      ["every_trigger", t ? "Bei jeder neuen Auslösung" : "On every trigger"]
    ].map(
      ([l, _]) => n`
                      <button
                        class="pill ${s.repeat_mode === l ? "active" : ""}"
                        @click=${() => this._patch({ behavior: { ...s, repeat_mode: l } })}
                      >
                        ${_}
                      </button>
                    `
    )}
                </div>
                ${s.repeat_mode === "interval" ? n`
                      <div class="row" style="margin-top:6px;">
                        <span>${t ? "alle" : "every"}</span>
                        <input
                          type="number"
                          min="1"
                          style="width:76px"
                          .value=${String(s.repeat_interval_min)}
                          @input=${(l) => this._patch({
      behavior: {
        ...s,
        repeat_interval_min: Number(l.target.value) || 5
      }
    })}
                        />
                        <span>min · ${t ? "höchstens" : "max"}</span>
                        <input
                          type="number"
                          min="1"
                          max="20"
                          style="width:68px"
                          .value=${String(s.repeat_max_count)}
                          @input=${(l) => this._patch({
      behavior: {
        ...s,
        repeat_max_count: Number(l.target.value) || 3
      }
    })}
                        />
                        <span>×</span>
                      </div>
                    ` : ""}
              </div>

              <div class="field">
                <label>${t ? "Verschwinden" : "Dismiss"}</label>
                <div class="row">
                  ${[
      ["after_duration", t ? "Nach der Anzeigedauer" : "After duration"],
      ["on_state_change", t ? "Wenn sich der Zustand ändert" : "When state changes"],
      ["on_button", t ? "Per Taste an der Uhr" : "On clock button"],
      ["on_other_entity", t ? "Wenn eine andere Entität …" : "Other entity …"]
    ].map(
      ([l, _]) => n`
                      <button
                        class="pill ${s.dismiss_mode === l ? "active" : ""}"
                        @click=${() => this._patch({ behavior: { ...s, dismiss_mode: l } })}
                      >
                        ${_}
                      </button>
                    `
    )}
                </div>
                ${s.dismiss_mode === "on_state_change" ? n`
                      <input
                        type="text"
                        style="max-width:220px;margin-top:6px;"
                        placeholder=${t ? "Zielzustand, z. B. off" : "Target state, e.g. off"}
                        .value=${s.dismiss_state}
                        @input=${(l) => this._patch({
      behavior: {
        ...s,
        dismiss_state: l.target.value
      }
    })}
                      />
                    ` : s.dismiss_mode === "on_other_entity" ? n`
                        <div class="row" style="margin-top:6px;">
                          <input
                            type="text"
                            style="max-width:220px"
                            placeholder="binary_sensor.andere"
                            .value=${s.dismiss_entity_id}
                            @input=${(l) => this._patch({
      behavior: {
        ...s,
        dismiss_entity_id: l.target.value
      }
    })}
                          />
                          <input
                            type="text"
                            style="max-width:120px"
                            placeholder="off"
                            .value=${s.dismiss_entity_state}
                            @input=${(l) => this._patch({
      behavior: {
        ...s,
        dismiss_entity_state: l.target.value
      }
    })}
                          />
                        </div>
                      ` : ""}
              </div>

              <div class="summary-box">
                ${((o = this._preview) == null ? void 0 : o.summary) || ""}
              </div>
            </div>

            <div class="card stack">
              <h3>5 · ${t ? "Wohin?" : "Target clocks"}</h3>
              <div class="row">
                <button
                  class="pill ${e.targets.mode === "all" ? "active" : ""}"
                  @click=${() => this._patch({ targets: { mode: "all", uids: [], area_ids: [] } })}
                >
                  ${t ? "Alle Uhren" : "All clocks"}
                </button>
                <button
                  class="pill ${e.targets.mode === "presence" ? "active" : ""}"
                  @click=${() => this._patch({ targets: { mode: "presence", uids: [], area_ids: [] } })}
                >
                  ${t ? "Wo ich gerade bin" : "Where I am"}
                </button>
                ${this.clocks.map((l) => {
      const _ = e.targets.mode === "clocks" && e.targets.uids.includes(l.uid);
      return n`
                    <button
                      class="pill ${_ ? "active" : ""}"
                      @click=${() => {
        const g = e.targets.mode === "clocks" ? [...e.targets.uids] : [], b = g.includes(l.uid) ? g.filter((D) => D !== l.uid) : [...g, l.uid];
        this._patch({
          targets: b.length ? { mode: "clocks", uids: b, area_ids: [] } : { mode: "all", uids: [], area_ids: [] }
        });
      }}
                    >
                      ${l.room_code.toUpperCase() || l.hostname}
                    </button>
                  `;
    })}
              </div>
            </div>

            <details>
              <summary>6 · ${t ? "Ruhe & Sonderfälle (erweitert)" : "Quiet hours & edge cases"}</summary>
              <div class="stack" style="margin-top:12px;">
                <div class="grid-2">
                  <div class="field">
                    <label>${t ? "Mindestabstand gegen Dauerfeuer (s)" : "Cooldown (s)"}</label>
                    <input
                      type="number"
                      min="0"
                      .value=${String(e.quiet.cooldown_s)}
                      @input=${(l) => this._patch({
      quiet: {
        ...e.quiet,
        cooldown_s: Number(l.target.value) || 0
      }
    })}
                    />
                  </div>
                  <div class="field">
                    <label>${t ? "Verhalten im Schlafmodus" : "Sleep mode behavior"}</label>
                    <select
                      .value=${e.quiet.sleep_behavior}
                      @change=${(l) => this._patch({
      quiet: {
        ...e.quiet,
        sleep_behavior: l.target.value
      }
    })}
                    >
                      <option value="normal">${t ? "Normal senden" : "Send normally"}</option>
                      <option value="indicator_only">
                        ${t ? "Nur Eck-Indikator zeigen" : "Corner indicator only"}
                      </option>
                      <option value="suppress">${t ? "Unterdrücken" : "Suppress"}</option>
                    </select>
                  </div>
                </div>
              </div>
            </details>
          </div>

          <div class="sticky-col">
            <div class="card stack">
              <h3>${t ? "Vorschau" : "Preview"}</h3>
              <awtrix-pixel-preview
                .text=${((u = this._preview) == null ? void 0 : u.text) || e.name || "Notification"}
                .color=${e.color}
              ></awtrix-pixel-preview>
              <p class="muted">
                ${t ? "So mit aktuellen Werten:" : "Live rendered:"}
                <strong>${((h = this._preview) == null ? void 0 : h.text) || "–"}</strong>
              </p>
              <button @click=${() => this._test(e)}>
                ${t ? "Jetzt testweise senden" : "Send test now"}
              </button>
              ${this.expertMode ? n`
                    <button
                      class="btn-ghost"
                      @click=${() => this._showJinja = !this._showJinja}
                    >
                      ${t ? "Erzeugtes Template zeigen (Experte)" : "Show generated template"}
                    </button>
                    ${this._showJinja ? n`<code style="word-break:break-all;">${(m = this._preview) == null ? void 0 : m.jinja}</code>` : ""}
                  ` : ""}
            </div>

            <div class="card stack">
              <div class="between">
                <h3>${t ? "Verlauf" : "History"}</h3>
                <span class="muted">${((p = e.stats) == null ? void 0 : p.count_30d) || r.length}× / 30d</span>
              </div>
              ${r.length === 0 ? n`<p class="muted">${t ? "Noch keine Auslösungen." : "No deliveries yet."}</p>` : r.map(
      (l) => n`
                      <div class="history-row">
                        <div class="between">
                          <span class="muted">${l.timestamp.slice(0, 16).replace("T", " ")}</span>
                          <span
                            class="badge ${l.status === "sent" ? "badge-ok" : l.status === "suppressed" ? "badge-warn" : "badge-err"}"
                          >
                            ${l.status}
                          </span>
                        </div>
                        <span>${l.rendered_text || l.reason || "–"}</span>
                        <div>
                          <button class="mini-btn" @click=${() => this._resend(l.id)}>
                            ${t ? "Erneut senden" : "Resend"}
                          </button>
                        </div>
                      </div>
                    `
    )}
            </div>
          </div>
        </div>
      </div>
    `;
  }
  render() {
    if (this._editing)
      return this._renderEditor();
    const e = this.lang === "de";
    return n`
      <div class="stack">
        <div class="between">
          <div>
            <h1>${"Notifications"}</h1>
            <p class="muted">
              ${e ? "Ereignisse mit Bausteinen statt Jinja, Wiederholungen, Auto-Dismiss und Verlauf." : "Event notifications with drag-and-drop chips, reminders, auto-dismiss, and history."}
            </p>
          </div>
          <button class="btn-primary" @click=${() => this._openEditor(Ft())}>
            + ${e ? "Neue Notification" : "New notification"}
          </button>
        </div>

        ${this._loading ? n`<div class="card"><p class="muted">${e ? "Lade …" : "Loading …"}</p></div>` : n`
              <div class="grid-2">
                ${this._items.length === 0 ? n`
                      <div class="card stack">
                        <h3>${e ? "Noch keine Notifications angelegt" : "No notifications yet"}</h3>
                        <p class="muted">
                          ${e ? "Lege z. B. „Wohnungstür offen“ oder „Klingel“ an – ganz ohne Jinja-Templates." : "Create your first alert rule with drag-and-drop live-value chips."}
                        </p>
                        <div>
                          <button
                            class="btn-primary"
                            @click=${() => this._openEditor(Ft())}
                          >
                            + ${e ? "Erste Notification anlegen" : "Create first notification"}
                          </button>
                        </div>
                      </div>
                    ` : this._items.map(
      (t) => {
        var i, s, a;
        return n`
                        <div class="card card-hover stack" style="gap:10px;">
                          <div class="between">
                            <strong>${t.name}</strong>
                            <span class="badge ${t.enabled ? "badge-ok" : ""}">
                              ${((i = t.stats) == null ? void 0 : i.count_30d) || 0}× / 30d
                            </span>
                          </div>
                          <p class="muted">${(s = t.preview) == null ? void 0 : s.summary}</p>
                          <awtrix-pixel-preview
                            .text=${((a = t.preview) == null ? void 0 : a.text) || t.name}
                            .color=${t.color}
                          ></awtrix-pixel-preview>
                          <div class="between">
                            <div class="row">
                              <button @click=${() => this._openEditor(t)}>
                                ${e ? "Bearbeiten" : "Edit"}
                              </button>
                              <button @click=${() => this._test(t)}>
                                ${e ? "Testen" : "Test"}
                              </button>
                            </div>
                            <button class="btn-danger" @click=${() => t.id && this._delete(t.id)}>
                              ${e ? "Löschen" : "Delete"}
                            </button>
                          </div>
                        </div>
                      `;
      }
    )}
              </div>

              <div class="card stack">
                <h3>${e ? "Gesamtverlauf (zuletzt gesendet)" : "Global delivery history"}</h3>
                ${this._history.length === 0 ? n`<p class="muted">${e ? "Noch keine Einträge im Verlauf." : "No history entries yet."}</p>` : this._history.slice(0, 15).map(
      (t) => n`
                        <div class="history-row">
                          <div class="between">
                            <strong>${t.rendered_text || t.item_id}</strong>
                            <div class="row">
                              <span class="muted">${t.timestamp.slice(0, 16).replace("T", " ")}</span>
                              <span
                                class="badge ${t.status === "sent" ? "badge-ok" : t.status === "suppressed" ? "badge-warn" : "badge-err"}"
                              >
                                ${t.status}
                              </span>
                              <button class="mini-btn" @click=${() => this._resend(t.id)}>
                                ${e ? "Erneut" : "Resend"}
                              </button>
                            </div>
                          </div>
                          ${t.reason ? n`<span class="muted">${t.reason}</span>` : ""}
                        </div>
                      `
    )}
              </div>
            `}
      </div>
    `;
  }
};
S.styles = [
  B,
  W`
      .editor-layout {
        display: grid;
        grid-template-columns: minmax(0, 1.5fr) minmax(300px, 1fr);
        gap: 20px;
        align-items: start;
      }
      .sticky-col {
        position: sticky;
        top: 84px;
        display: flex;
        flex-direction: column;
        gap: 16px;
      }
      .trigger-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 10px;
      }
      .trigger-card {
        text-align: left;
        flex-direction: column;
        align-items: flex-start;
        padding: 12px;
        min-height: 72px;
        border-radius: 10px;
        border: 1px solid var(--af-border);
        background: var(--af-surface);
        cursor: pointer;
      }
      .trigger-card.active {
        border-color: var(--af-primary);
        background: color-mix(in srgb, var(--af-primary) 14%, transparent);
      }
      .token-canvas {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
        min-height: 60px;
        padding: 12px;
        border-radius: 10px;
        border: 1px solid var(--af-border);
        background: var(--af-surface);
      }
      .token-pill {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 6px 10px;
        border-radius: 999px;
        font-size: 0.85rem;
        cursor: grab;
        border: 1px solid var(--af-border);
        background: var(--af-card);
      }
      .token-pill.chip {
        background: color-mix(in srgb, var(--af-primary) 22%, transparent);
        border-color: var(--af-primary);
        color: var(--af-primary);
        font-weight: 600;
      }
      .token-pill.selected {
        box-shadow: 0 0 0 2px var(--af-primary);
      }
      .chip-add {
        min-height: 36px;
        padding: 0 12px;
        border-radius: 999px;
        border: 1px dashed var(--af-primary);
        background: transparent;
        color: var(--af-primary);
        font-size: 0.84rem;
      }
      .pill {
        min-height: 40px;
        padding: 0 14px;
        border-radius: 999px;
        border: 1px solid var(--af-border);
        background: var(--af-surface);
        color: var(--af-text);
        cursor: pointer;
        font-weight: 500;
      }
      .pill.active {
        background: color-mix(in srgb, var(--af-primary) 18%, transparent);
        border-color: var(--af-primary);
        color: var(--af-primary);
      }
      .swatch {
        width: 36px;
        height: 36px;
        border-radius: 50%;
        border: 2px solid var(--af-border);
        min-height: 36px;
        padding: 0;
      }
      .swatch.active {
        border-color: var(--af-primary);
        box-shadow: 0 0 0 3px color-mix(in srgb, var(--af-primary) 35%, transparent);
      }
      .summary-box {
        padding: 12px 14px;
        border-radius: 10px;
        border: 1px solid color-mix(in srgb, var(--af-primary) 40%, transparent);
        background: color-mix(in srgb, var(--af-primary) 8%, transparent);
        font-size: 0.9rem;
      }
      .history-row {
        padding: 10px 12px;
        border-radius: 10px;
        border: 1px solid var(--af-border);
        background: var(--af-surface);
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .mini-btn {
        min-height: 28px;
        padding: 0 8px;
        font-size: 0.78rem;
      }
      @media (max-width: 900px) {
        .editor-layout {
          grid-template-columns: 1fr;
        }
        .sticky-col {
          position: static;
        }
      }
    `
];
T([
  v({ attribute: !1 })
], S.prototype, "hass", 2);
T([
  v({ type: String })
], S.prototype, "lang", 2);
T([
  v({ attribute: !1 })
], S.prototype, "clocks", 2);
T([
  v({ type: Boolean })
], S.prototype, "expertMode", 2);
T([
  c()
], S.prototype, "_items", 2);
T([
  c()
], S.prototype, "_history", 2);
T([
  c()
], S.prototype, "_loading", 2);
T([
  c()
], S.prototype, "_editing", 2);
T([
  c()
], S.prototype, "_preview", 2);
T([
  c()
], S.prototype, "_showJinja", 2);
T([
  c()
], S.prototype, "_appendText", 2);
T([
  c()
], S.prototype, "_dragTokenIdx", 2);
T([
  c()
], S.prototype, "_selectedTokenIdx", 2);
T([
  c()
], S.prototype, "_saving", 2);
S = T([
  F("awtrix-notifications-view")
], S);
var Ie = Object.defineProperty, Ce = Object.getOwnPropertyDescriptor, P = (e, t, i, s) => {
  for (var a = s > 1 ? void 0 : s ? Ce(t, i) : t, r = e.length - 1, o; r >= 0; r--)
    (o = e[r]) && (a = (s ? o(t, i, a) : o(a)) || a);
  return s && a && Ie(t, i, a), a;
};
let E = class extends N {
  constructor() {
    super(...arguments), this.lang = "de", this.storage = { yaml_mirror: "", database: "", icons_dir: "" }, this._retention = 30, this._expertMode = !1, this._mqttHost = "", this._mqttPort = 1883, this._mqttUser = "", this._mqttPass = "", this._udpBroadcast = "192.168.99.255", this._sleepModeEntity = "input_boolean.schlafmodus", this._dirty = !1, this._saving = !1;
  }
  updated(e) {
    e.has("options") && this.options && !this._dirty && (this._retention = this.options.log_retention_days, this._expertMode = this.options.expert_mode, this._mqttHost = this.options.mqtt_host, this._mqttPort = this.options.mqtt_port, this._mqttUser = this.options.mqtt_user, this._udpBroadcast = this.options.udp_broadcast, this._sleepModeEntity = this.options.sleep_mode_entity || "input_boolean.schlafmodus");
  }
  _markDirty() {
    this._dirty = !0;
  }
  async _save() {
    this._saving = !0;
    try {
      await this.hass.callWS({
        type: "awtrix_fleet/settings/update",
        log_retention_days: this._retention,
        expert_mode: this._expertMode,
        mqtt_host: this._mqttHost,
        mqtt_port: this._mqttPort,
        mqtt_user: this._mqttUser,
        mqtt_pass: this._mqttPass,
        udp_broadcast: this._udpBroadcast,
        sleep_mode_entity: this._sleepModeEntity
      }), this._dirty = !1, this._mqttPass = "", this.dispatchEvent(
        new CustomEvent("toast", {
          detail: { message: d(this.lang, "settings_saved") },
          bubbles: !0,
          composed: !0
        })
      ), this.dispatchEvent(new CustomEvent("refresh-fleet", { bubbles: !0, composed: !0 }));
    } catch (e) {
      this.dispatchEvent(
        new CustomEvent("toast", {
          detail: { message: e instanceof Error ? e.message : String(e), isError: !0 },
          bubbles: !0,
          composed: !0
        })
      );
    } finally {
      this._saving = !1;
    }
  }
  render() {
    var e;
    return n`
      <div class="stack" style="max-width:760px;">
        <div>
          <h1>${d(this.lang, "settings_title")}</h1>
          <p class="muted">${d(this.lang, "settings_subtitle")}</p>
        </div>

        ${this._dirty ? n`<div class="banner banner-warn">${d(this.lang, "settings_unsaved")}</div>` : ""}

        <div class="card stack">
          <div class="field">
            <label for="set-ret">${d(this.lang, "settings_retention")}</label>
            <input
              id="set-ret"
              type="number"
              min="1"
              max="365"
              .value=${String(this._retention)}
              @input=${(t) => {
      this._retention = Number(t.target.value) || 30, this._markDirty();
    }}
            />
            <span class="muted">${d(this.lang, "settings_retention_help")}</span>
          </div>

          <div class="field">
            <label for="set-sleep">
              ${this.lang === "de" ? "Schlafmodus-Schalter (Ruhezeit)" : "Sleep mode entity"}
            </label>
            <input
              id="set-sleep"
              type="text"
              placeholder="input_boolean.schlafmodus"
              .value=${this._sleepModeEntity}
              @input=${(t) => {
      this._sleepModeEntity = t.target.value, this._markDirty();
    }}
            />
            <span class="muted">
              ${this.lang === "de" ? "Wenn dieser Schalter aktiv ist, greifen Ruhe-Regeln bei Inhalten und Notifications." : "When this entity is on, quiet rules apply to feeds and notifications."}
            </span>
          </div>

          <label class="toggle-row">
            <div>
              <strong>${d(this.lang, "settings_expert")}</strong>
              <p class="muted">${d(this.lang, "settings_expert_help")}</p>
            </div>
            <input
              type="checkbox"
              aria-label=${d(this.lang, "settings_expert")}
              .checked=${this._expertMode}
              @change=${(t) => {
      this._expertMode = t.target.checked, this._markDirty();
    }}
            />
          </label>
        </div>

        <details>
          <summary>${d(this.lang, "settings_advanced")}</summary>
          <div class="stack" style="margin-top:14px;">
            <div class="field">
              <label for="set-mhost">${d(this.lang, "settings_mqtt_host")}</label>
              <input
                id="set-mhost"
                type="text"
                placeholder="192.168.42.10"
                .value=${this._mqttHost}
                @input=${(t) => {
      this._mqttHost = t.target.value, this._markDirty();
    }}
              />
            </div>
            <div class="field">
              <label for="set-mport">${d(this.lang, "settings_mqtt_port")}</label>
              <input
                id="set-mport"
                type="number"
                .value=${String(this._mqttPort)}
                @input=${(t) => {
      this._mqttPort = Number(t.target.value) || 1883, this._markDirty();
    }}
              />
            </div>
            <div class="field">
              <label for="set-muser">${d(this.lang, "settings_mqtt_user")}</label>
              <input
                id="set-muser"
                type="text"
                .value=${this._mqttUser}
                @input=${(t) => {
      this._mqttUser = t.target.value, this._markDirty();
    }}
              />
            </div>
            <div class="field">
              <label for="set-mpass">${d(this.lang, "settings_mqtt_pass")}</label>
              <input
                id="set-mpass"
                type="password"
                placeholder=${(e = this.options) != null && e.has_mqtt_pass ? "••••••••" : ""}
                .value=${this._mqttPass}
                @input=${(t) => {
      this._mqttPass = t.target.value, this._markDirty();
    }}
              />
            </div>
            <div class="field">
              <label for="set-udp">${d(this.lang, "settings_udp")}</label>
              <input
                id="set-udp"
                type="text"
                .value=${this._udpBroadcast}
                @input=${(t) => {
      this._udpBroadcast = t.target.value, this._markDirty();
    }}
              />
            </div>
            <div>
              <strong>${d(this.lang, "settings_storage")}</strong>
              <p class="muted">YAML: <code>${this.storage.yaml_mirror}</code></p>
              <p class="muted">SQLite: <code>${this.storage.database}</code></p>
              <p class="muted">Icons: <code>${this.storage.icons_dir}</code></p>
            </div>
          </div>
        </details>

        <div class="row">
          <button
            class="btn-primary"
            ?disabled=${this._saving || !this._dirty}
            @click=${this._save}
          >
            ${d(this.lang, "settings_save")}
          </button>
        </div>
      </div>
    `;
  }
};
E.styles = [
  B,
  W`
      .toggle-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        min-height: 44px;
      }
      .toggle-row input {
        width: 22px;
        height: 22px;
      }
    `
];
P([
  v({ attribute: !1 })
], E.prototype, "hass", 2);
P([
  v({ type: String })
], E.prototype, "lang", 2);
P([
  v({ attribute: !1 })
], E.prototype, "options", 2);
P([
  v({ attribute: !1 })
], E.prototype, "storage", 2);
P([
  c()
], E.prototype, "_retention", 2);
P([
  c()
], E.prototype, "_expertMode", 2);
P([
  c()
], E.prototype, "_mqttHost", 2);
P([
  c()
], E.prototype, "_mqttPort", 2);
P([
  c()
], E.prototype, "_mqttUser", 2);
P([
  c()
], E.prototype, "_mqttPass", 2);
P([
  c()
], E.prototype, "_udpBroadcast", 2);
P([
  c()
], E.prototype, "_sleepModeEntity", 2);
P([
  c()
], E.prototype, "_dirty", 2);
P([
  c()
], E.prototype, "_saving", 2);
E = P([
  F("awtrix-settings-view")
], E);
var Te = Object.defineProperty, Pe = Object.getOwnPropertyDescriptor, J = (e, t, i, s) => {
  for (var a = s > 1 ? void 0 : s ? Pe(t, i) : t, r = e.length - 1, o; r >= 0; r--)
    (o = e[r]) && (a = (s ? o(t, i, a) : o(a)) || a);
  return s && a && Te(t, i, a), a;
};
let L = class extends N {
  constructor() {
    super(...arguments), this.lang = "de", this._data = null, this._loading = !0, this._selectedBlock = null, this._selectedEvent = null, this._initialized = !1;
  }
  connectedCallback() {
    super.connectedCallback(), this.hass && !this._initialized && (this._initialized = !0, this._load());
  }
  updated(e) {
    e.has("hass") && this.hass && !this._initialized && (this._initialized = !0, this._load());
  }
  async _load() {
    if (this.hass) {
      this._loading = !0;
      try {
        this._data = await this.hass.callWS({ type: "awtrix_fleet/timeline/get" });
      } catch (e) {
        this.dispatchEvent(
          new CustomEvent("toast", {
            detail: { message: e instanceof Error ? e.message : String(e), isError: !0 },
            bubbles: !0,
            composed: !0
          })
        );
      } finally {
        this._loading = !1;
      }
    }
  }
  async _pauseFeed(e, t) {
    await this.hass.callWS({ type: "awtrix_fleet/feeds/pause", id: e, resume: t }), this.dispatchEvent(
      new CustomEvent("toast", {
        detail: {
          message: t ? this.lang === "de" ? "Inhalt fortgesetzt" : "Feed resumed" : this.lang === "de" ? "Heute pausiert" : "Paused for today"
        },
        bubbles: !0,
        composed: !0
      })
    ), await this._load();
  }
  _pct(e) {
    return Math.max(0, Math.min(100, e / 1440 * 100));
  }
  _renderInspector() {
    const e = this.lang === "de";
    if (this._selectedEvent) {
      const t = this._selectedEvent;
      return n`
        <div class="card stack">
          <span class="muted">${e ? "Woher kommt das?" : "Source details"}</span>
          <h2>${t.name}</h2>
          <div class="row">
            <span class="badge badge-accent">${e ? "Ereignis · Notification" : "Notification event"}</span>
            <span class="badge">${t.time_label}</span>
            <span class="badge ${t.status === "sent" ? "badge-ok" : "badge-warn"}">${t.status}</span>
          </div>
          <p>${t.rendered_text || "–"}</p>
          ${t.reason ? n`<p class="muted">${t.reason}</p>` : ""}
          <button
            class="btn-primary"
            @click=${() => this.dispatchEvent(
        new CustomEvent("navigate-tab", {
          detail: { tab: "notifications" },
          bubbles: !0,
          composed: !0
        })
      )}
          >
            ${e ? "Notifications öffnen" : "Open notifications"}
          </button>
        </div>
      `;
    }
    if (this._selectedBlock) {
      const t = this._selectedBlock;
      return n`
        <div class="card stack">
          <span class="muted">${e ? "Woher kommt das?" : "Source details"}</span>
          <h2>${t.name}</h2>
          <div class="row">
            <span class="badge">
              ${t.conditional ? e ? "Nur wenn Bedingung erfüllt" : "Conditional" : e ? "Dauerhaft" : "Continuous"}
            </span>
            <span class="badge badge-accent">
              ${t.source_kind === "fleet_feed" ? "AWTRIX Fleet" : e ? "HA-Automation" : "HA Automation"}
            </span>
          </div>
          ${t.entity_id ? n`<p class="muted">${e ? "Quelle:" : "Source:"} <code>${t.entity_id}</code></p>` : ""}
          ${t.app_name ? n`<p class="muted">App: <code>${t.app_name}</code></p>` : ""}
          ${t.duration_s ? n`<p class="muted">${e ? "Anzeigedauer:" : "Duration:"} <strong>${t.duration_s} s</strong></p>` : ""}

          <div class="row">
            ${t.source_kind === "fleet_feed" && t.feed_id ? n`
                  <button @click=${() => this._pauseFeed(t.feed_id, !!t.paused_until)}>
                    ${t.paused_until ? e ? "Fortsetzen" : "Resume" : e ? "Heute pausieren" : "Pause today"}
                  </button>
                  <button
                    class="btn-primary"
                    @click=${() => this.dispatchEvent(
        new CustomEvent("open-feed-editor", {
          detail: { feedId: t.feed_id },
          bubbles: !0,
          composed: !0
        })
      )}
                  >
                    ${e ? "Im Editor öffnen" : "Open in editor"}
                  </button>
                ` : t.edit_url ? n`
                    <a class="btn btn-primary" href=${t.edit_url} target="_top">
                      ${e ? "In Home Assistant öffnen" : "Open in Home Assistant"}
                    </a>
                  ` : ""}
          </div>
        </div>
      `;
    }
    return n`
      <div class="card stack">
        <h3>${e ? "Woher kommt das?" : "Source inspector"}</h3>
        <p class="muted">
          ${e ? "Klicke links auf einen Balken oder ein lila Ereignis-Symbol, um Quelle, Entität und Steuerung zu sehen." : "Click any bar or purple event diamond on the left to inspect its source and controls."}
        </p>
      </div>
    `;
  }
  render() {
    const e = this.lang === "de";
    return this._loading || !this._data ? n`<div class="card"><p class="muted">${e ? "Lade Zeitplan …" : "Loading schedule …"}</p></div>` : n`
      <div class="stack">
        <div class="between">
          <div>
            <h1>${e ? "Was läuft wann auf welcher Uhr?" : "What runs when on which clock?"}</h1>
            <p class="muted">
              ${this._data.date} · ${e ? "jetzt" : "now"} ${this._data.now_label} ·
              ${this._data.deliveries_today} ${e ? "Versand-Ereignisse heute" : "deliveries today"}
            </p>
          </div>
          <div class="row">
            <span class="badge">
              <span class="legend-dot" style="background:var(--af-primary);"></span>
              ${e ? "Dauerhaft" : "Continuous"}
            </span>
            <span class="badge">
              <span class="legend-dot" style="background:var(--af-warning);"></span>
              ${e ? "Bedingt" : "Conditional"}
            </span>
            <span class="badge">
              <span class="legend-dot" style="background:#a855f7;"></span>
              ${e ? "Ereignis" : "Event"}
            </span>
            <button @click=${this._load}>↻</button>
          </div>
        </div>

        <div class="timeline-layout">
          <div class="card stack" style="gap:0;">
            <div class="axis">
              <span></span>
              <span>00:00</span>
              <span>04:00</span>
              <span>08:00</span>
              <span>12:00</span>
              <span>16:00</span>
              <span>20:00</span>
            </div>

            ${this._data.lanes.map(
      (t) => n`
                <div class="lane">
                  <div>
                    <strong>${t.room_code}</strong>
                    <div class="muted" style="font-size:0.75rem;">${t.board_type}</div>
                  </div>
                  <div class="track">
                    <div
                      class="now-line"
                      style="left:${this._pct(this._data.now_minute)}%"
                      title=${this._data.now_label}
                    ></div>

                    ${t.blocks.length === 0 ? n`<span class="muted" style="padding:8px 12px;">${e ? "Nur Built-in-Apps" : "Built-in apps only"}</span>` : t.blocks.map((i) => {
        var r;
        const s = this._pct(i.start_min), a = Math.max(8, this._pct(i.end_min) - s);
        return n`
                            <div class="bar-row">
                              <button
                                class="bar ${i.conditional ? "conditional" : ""} ${((r = this._selectedBlock) == null ? void 0 : r.id) === i.id ? "selected" : ""}"
                                style="left:${s}%; width:${a}%;"
                                @click=${() => {
          this._selectedEvent = null, this._selectedBlock = i;
        }}
                              >
                                ${i.name}
                              </button>
                            </div>
                          `;
      })}

                    ${t.events.map(
        (i) => n`
                        <button
                          class="diamond"
                          style="left:${this._pct(i.minute)}%"
                          title="${i.time_label}: ${i.name}"
                          aria-label="${i.time_label} ${i.name}"
                          @click=${() => {
          this._selectedBlock = null, this._selectedEvent = i;
        }}
                        ></button>
                      `
      )}
                  </div>
                </div>
              `
    )}

            <div class="stack" style="margin-top:16px; padding-top:14px; border-top:1px solid var(--af-border); gap:10px;">
              <h3>${e ? "Gerade in der Rotation" : "Currently in rotation"}</h3>
              ${this._data.lanes.map(
      (t) => n`
                  <div class="row">
                    <strong style="min-width:44px;">${t.room_code}</strong>
                    ${t.rotation.length === 0 ? n`<span class="muted">–</span>` : t.rotation.map(
        (i) => n`
                            <span class="badge ${i.origin === "pushed" ? "badge-accent" : ""}">
                              ${i.name}
                            </span>
                          `
      )}
                  </div>
                `
    )}
            </div>
          </div>

          <div>${this._renderInspector()}</div>
        </div>
      </div>
    `;
  }
};
L.styles = [
  B,
  W`
      .timeline-layout {
        display: grid;
        grid-template-columns: minmax(0, 1.8fr) minmax(280px, 1fr);
        gap: 20px;
        align-items: start;
      }
      .axis {
        display: grid;
        grid-template-columns: 76px repeat(6, 1fr);
        font-size: 0.78rem;
        color: var(--af-muted);
        margin-bottom: 8px;
      }
      .lane {
        display: grid;
        grid-template-columns: 76px 1fr;
        gap: 10px;
        align-items: stretch;
        padding: 12px 0;
        border-top: 1px solid var(--af-border);
      }
      .track {
        position: relative;
        min-height: 76px;
        border-radius: 10px;
        background: var(--af-surface);
        overflow: hidden;
        padding: 8px 0;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .now-line {
        position: absolute;
        top: 0;
        bottom: 0;
        width: 2px;
        background: var(--af-error);
        z-index: 4;
        pointer-events: none;
      }
      .bar-row {
        position: relative;
        height: 28px;
      }
      .bar {
        position: absolute;
        top: 0;
        height: 26px;
        border-radius: 8px;
        padding: 0 8px;
        font-size: 0.78rem;
        font-weight: 500;
        display: flex;
        align-items: center;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        cursor: pointer;
        border: 1px solid var(--af-primary);
        background: color-mix(in srgb, var(--af-primary) 18%, transparent);
        color: var(--af-text);
        min-height: 26px;
      }
      .bar.conditional {
        border-style: dashed;
        border-color: var(--af-warning);
        background: color-mix(in srgb, var(--af-warning) 16%, transparent);
      }
      .bar.selected {
        box-shadow: 0 0 0 2px var(--af-primary);
      }
      .diamond {
        position: absolute;
        bottom: 8px;
        width: 14px;
        height: 14px;
        transform: translateX(-50%) rotate(45deg);
        background: #a855f7;
        border: 2px solid var(--af-card);
        cursor: pointer;
        z-index: 3;
        min-height: 14px;
        padding: 0;
      }
      .legend-dot {
        display: inline-block;
        width: 12px;
        height: 12px;
        border-radius: 3px;
        margin-right: 4px;
      }
      @media (max-width: 900px) {
        .timeline-layout {
          grid-template-columns: 1fr;
        }
      }
    `
];
J([
  v({ attribute: !1 })
], L.prototype, "hass", 2);
J([
  v({ type: String })
], L.prototype, "lang", 2);
J([
  c()
], L.prototype, "_data", 2);
J([
  c()
], L.prototype, "_loading", 2);
J([
  c()
], L.prototype, "_selectedBlock", 2);
J([
  c()
], L.prototype, "_selectedEvent", 2);
L = J([
  F("awtrix-timeline-view")
], L);
var Ne = Object.defineProperty, Ue = Object.getOwnPropertyDescriptor, y = (e, t, i, s) => {
  for (var a = s > 1 ? void 0 : s ? Ue(t, i) : t, r = e.length - 1, o; r >= 0; r--)
    (o = e[r]) && (a = (s ? o(t, i, a) : o(a)) || a);
  return s && a && Ne(t, i, a), a;
};
let f = class extends N {
  constructor() {
    super(...arguments), this.lang = "de", this.areas = [], this.initialClock = null, this._step = 0, this._host = "", this._port = 80, this._currentAuthUser = "", this._currentAuthPass = "", this._inspecting = !1, this._inspectData = null, this._areaId = "", this._position = "", this._roomCode = "", this._deviceName = "", this._hostname = "", this._mqttPrefix = "", this._enableAuth = !0, this._suggestion = null, this._diff = null, this._applying = !1, this._applyResult = null, this._error = "";
  }
  connectedCallback() {
    var e;
    super.connectedCallback(), (e = this.initialClock) != null && e.host && (this._host = this.initialClock.host, this._port = this.initialClock.port || 80);
  }
  async _inspect() {
    if (this._host.trim()) {
      this._inspecting = !0, this._error = "";
      try {
        const e = await this.hass.callWS({
          type: "awtrix_fleet/wizard/inspect",
          host: this._host.trim(),
          port: this._port,
          auth_user: this._currentAuthUser,
          auth_pass: this._currentAuthPass
        });
        this._inspectData = e, this._step = 1, this.areas.length > 0 && !this._areaId && (this._areaId = this.areas[0].area_id, await this._refreshSuggestion());
      } catch (e) {
        this._error = e instanceof Error ? e.message : String(e);
      } finally {
        this._inspecting = !1;
      }
    }
  }
  async _identify() {
    if (this._inspectData)
      try {
        await this.hass.callWS({
          type: "awtrix_fleet/clock/identify",
          host: this._inspectData.host,
          port: this._inspectData.port,
          label: this._roomCode ? `${this._roomCode.toUpperCase()} HIER` : "AWTRIX FLEET"
        }), this.dispatchEvent(
          new CustomEvent("toast", {
            detail: { message: d(this.lang, "identifying") },
            bubbles: !0,
            composed: !0
          })
        );
      } catch (e) {
        this._error = e instanceof Error ? e.message : String(e);
      }
  }
  async _refreshSuggestion() {
    var t;
    const e = this.areas.find((i) => i.area_id === this._areaId);
    try {
      const i = await this.hass.callWS({
        type: "awtrix_fleet/wizard/suggest",
        area_id: this._areaId || null,
        area_name: (e == null ? void 0 : e.name) || "",
        position: this._position,
        uid: ((t = this._inspectData) == null ? void 0 : t.uid) || null
      });
      this._suggestion = i, this._roomCode = i.room_code, this._deviceName = i.device_name, this._hostname = i.hostname, this._mqttPrefix = i.mqtt_prefix;
    } catch (i) {
      this._error = i instanceof Error ? i.message : String(i);
    }
  }
  async _loadPlan() {
    if (this._inspectData) {
      this._error = "";
      try {
        this._diff = await this.hass.callWS({
          type: "awtrix_fleet/wizard/plan",
          current_system: this._inspectData.system,
          hostname: this._hostname,
          mqtt_prefix: this._mqttPrefix,
          enable_auth: this._enableAuth
        }), this._step = 2;
      } catch (e) {
        this._error = e instanceof Error ? e.message : String(e);
      }
    }
  }
  async _apply() {
    if (this._inspectData) {
      this._applying = !0, this._error = "";
      try {
        const e = await this.hass.callWS({
          type: "awtrix_fleet/wizard/apply",
          uid: this._inspectData.uid,
          host: this._inspectData.host,
          port: this._inspectData.port,
          room_code: this._roomCode,
          position: this._position,
          area_id: this._areaId || null,
          device_name: this._deviceName,
          hostname: this._hostname,
          mqtt_prefix: this._mqttPrefix,
          enable_auth: this._enableAuth,
          current_auth_user: this._currentAuthUser,
          current_auth_pass: this._currentAuthPass
        });
        this._applyResult = e, this._step = 3, e.ok && this.dispatchEvent(new CustomEvent("wizard-done", { bubbles: !0, composed: !0 }));
      } catch (e) {
        this._error = e instanceof Error ? e.message : String(e);
      } finally {
        this._applying = !1;
      }
    }
  }
  _close() {
    this.dispatchEvent(new CustomEvent("wizard-cancel", { bubbles: !0, composed: !0 }));
  }
  render() {
    var i, s, a;
    const e = [
      d(this.lang, "wizard_step_connect"),
      d(this.lang, "wizard_step_room"),
      d(this.lang, "wizard_step_review"),
      d(this.lang, "wizard_step_done")
    ], t = (i = this._inspectData) != null && i.is_adoption ? d(this.lang, "wizard_adopt_title") : d(this.lang, "wizard_title");
    return n`
      <div class="card stack">
        <div class="between">
          <h2>${t}</h2>
          <button class="btn-ghost" @click=${this._close} aria-label=${d(this.lang, "close")}>
            ✕ ${d(this.lang, "close")}
          </button>
        </div>

        <div class="stepper" role="list">
          ${e.map(
      (r, o) => n`
              <span
                role="listitem"
                class="step-pill ${o === this._step ? "active" : o < this._step ? "done" : ""}"
              >
                ${r}
              </span>
            `
    )}
        </div>

        ${this._error ? n`<div class="banner banner-err">${this._error}</div>` : ""}

        ${this._step === 0 ? n`
              <div class="stack">
                <div class="field">
                  <label for="wiz-ip">${d(this.lang, "wizard_ip_label")}</label>
                  <input
                    id="wiz-ip"
                    type="text"
                    placeholder="192.168.99.157"
                    .value=${this._host}
                    @input=${(r) => this._host = r.target.value}
                  />
                </div>
                <details>
                  <summary>${d(this.lang, "settings_advanced")}</summary>
                  <div class="stack" style="margin-top:12px;">
                    <div class="field">
                      <label for="wiz-port">HTTP-Port</label>
                      <input
                        id="wiz-port"
                        type="number"
                        .value=${String(this._port)}
                        @input=${(r) => this._port = Number(r.target.value) || 80}
                      />
                    </div>
                    <div class="field">
                      <label for="wiz-auth-u">HTTP-Benutzer (falls bereits geschützt)</label>
                      <input
                        id="wiz-auth-u"
                        type="text"
                        .value=${this._currentAuthUser}
                        @input=${(r) => this._currentAuthUser = r.target.value}
                      />
                    </div>
                    <div class="field">
                      <label for="wiz-auth-p">HTTP-Passwort (falls bereits geschützt)</label>
                      <input
                        id="wiz-auth-p"
                        type="password"
                        .value=${this._currentAuthPass}
                        @input=${(r) => this._currentAuthPass = r.target.value}
                      />
                    </div>
                  </div>
                </details>
                <div class="row">
                  <button
                    class="btn-primary"
                    ?disabled=${this._inspecting || !this._host.trim()}
                    @click=${this._inspect}
                  >
                    ${this._inspecting ? "…" : d(this.lang, "wizard_inspect_btn")}
                  </button>
                  <button @click=${this._close}>${d(this.lang, "cancel")}</button>
                </div>
              </div>
            ` : ""}

        ${this._step === 1 && this._inspectData ? n`
              <div class="stack">
                <div class="banner banner-accent between">
                  <div>
                    <strong>${String(this._inspectData.device.boardType || "AWTRIX NG")}</strong>
                    · NG ${String(this._inspectData.device.version || "?")} · UID
                    <code>${this._inspectData.uid}</code>
                  </div>
                  <button @click=${this._identify}>💡 ${d(this.lang, "identify")}</button>
                </div>

                <div class="field">
                  <label for="wiz-area">${d(this.lang, "wizard_room_label")}</label>
                  <select
                    id="wiz-area"
                    .value=${this._areaId}
                    @change=${async (r) => {
      this._areaId = r.target.value, await this._refreshSuggestion();
    }}
                  >
                    <option value="">–</option>
                    ${this.areas.map(
      (r) => n`<option value=${r.area_id}>${r.name}</option>`
    )}
                  </select>
                </div>

                <div class="field">
                  <label for="wiz-pos">${d(this.lang, "wizard_position_label")}</label>
                  <input
                    id="wiz-pos"
                    type="text"
                    .value=${this._position}
                    @input=${async (r) => {
      this._position = r.target.value, await this._refreshSuggestion();
    }}
                  />
                </div>

                <div class="field">
                  <label for="wiz-name">${d(this.lang, "wizard_name_label")}</label>
                  <input
                    id="wiz-name"
                    type="text"
                    .value=${this._deviceName}
                    @input=${(r) => this._deviceName = r.target.value}
                  />
                </div>

                <div class="field">
                  <label for="wiz-prefix">${d(this.lang, "wizard_netname_label")}</label>
                  <input
                    id="wiz-prefix"
                    type="text"
                    .value=${this._mqttPrefix}
                    @input=${(r) => {
      const o = r.target.value;
      this._mqttPrefix = o, this._hostname = o;
    }}
                  />
                  <span class="muted">${d(this.lang, "wizard_netname_help")}</span>
                </div>

                ${(s = this._suggestion) != null && s.collision ? n`<div class="banner banner-warn">
                      ${d(this.lang, "wizard_collision_warn")}
                    </div>` : ""}

                <label class="checkbox-row">
                  <input
                    type="checkbox"
                    .checked=${this._enableAuth}
                    @change=${(r) => this._enableAuth = r.target.checked}
                  />
                  <span>${d(this.lang, "wizard_auth_label")}</span>
                </label>

                <div class="row">
                  <button @click=${() => this._step = 0}>${d(this.lang, "back")}</button>
                  <button
                    class="btn-primary"
                    ?disabled=${!this._mqttPrefix.trim() || !this._deviceName.trim()}
                    @click=${this._loadPlan}
                  >
                    ${d(this.lang, "next")}
                  </button>
                </div>
              </div>
            ` : ""}

        ${this._step === 2 && this._diff ? n`
              <div class="stack">
                <h3>${d(this.lang, "wizard_diff_title")}</h3>
                <table class="diff-table">
                  <thead>
                    <tr>
                      <th>Feld</th>
                      <th>Vorher</th>
                      <th>Nachher</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${Object.entries(this._diff.system_changes).map(
      ([r, o]) => n`
                        <tr>
                          <td><code>${r}</code></td>
                          <td class="muted">${String(o.old ?? "–")}</td>
                          <td><strong>${String(o.new ?? "–")}</strong></td>
                        </tr>
                      `
    )}
                  </tbody>
                </table>

                ${this._diff.migration_warnings.length > 0 ? n`
                      <div class="banner banner-warn stack">
                        <strong>${d(this.lang, "wizard_migration_warn")}</strong>
                        ${this._diff.migration_warnings.map(
      (r) => n`
                            <div class="between">
                              <span>${r.name} (<code>${r.old_prefix}</code>)</span>
                              <a class="btn" href=${r.edit_url}>${d(this.lang, "inventory_open_editor")}</a>
                            </div>
                          `
    )}
                      </div>
                    ` : ""}

                <div class="row">
                  <button @click=${() => this._step = 1} ?disabled=${this._applying}>
                    ${d(this.lang, "back")}
                  </button>
                  <button class="btn-primary" ?disabled=${this._applying} @click=${this._apply}>
                    ${this._applying ? d(this.lang, "wizard_applying") : d(this.lang, "wizard_apply_btn")}
                  </button>
                </div>
              </div>
            ` : ""}

        ${this._step === 3 && this._applyResult ? n`
              <div class="stack">
                ${this._applyResult.ok ? n`
                      <div class="banner banner-accent">
                        <strong>✓ ${d(this.lang, "wizard_success")}</strong>
                        ${(a = this._applyResult.cleaned_mqtt_entities) != null && a.length ? n`<p class="muted" style="margin-top:6px;">
                              Bereinigte Alt-Einträge:
                              ${this._applyResult.cleaned_mqtt_entities.join(", ")}
                            </p>` : ""}
                      </div>
                    ` : n`
                      <div class="banner banner-err">
                        <strong>${this._applyResult.error || "Fehler"}</strong>
                        ${this._applyResult.rolled_back ? n`<p style="margin-top:6px;">
                              ${d(this.lang, "wizard_rollback")}
                            </p>` : ""}
                      </div>
                    `}
                <div class="row">
                  <button class="btn-primary" @click=${this._close}>
                    ${d(this.lang, "close")}
                  </button>
                </div>
              </div>
            ` : ""}
      </div>
    `;
  }
};
f.styles = [
  B,
  W`
      .stepper {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
        margin-bottom: 16px;
      }
      .step-pill {
        padding: 6px 12px;
        border-radius: 999px;
        font-size: 0.82rem;
        font-weight: 600;
        border: 1px solid var(--af-border);
        background: var(--af-surface);
        color: var(--af-muted);
      }
      .step-pill.active {
        background: var(--af-primary);
        border-color: var(--af-primary);
        color: var(--af-primary-text);
      }
      .step-pill.done {
        border-color: var(--af-success);
        color: var(--af-success);
      }
      .diff-table {
        width: 100%;
        border-collapse: collapse;
        font-size: 0.88rem;
      }
      .diff-table th,
      .diff-table td {
        text-align: left;
        padding: 8px 10px;
        border-bottom: 1px solid var(--af-border);
      }
      .checkbox-row {
        display: flex;
        align-items: center;
        gap: 10px;
        min-height: 44px;
        cursor: pointer;
      }
      .checkbox-row input {
        width: 20px;
        height: 20px;
      }
    `
];
y([
  v({ attribute: !1 })
], f.prototype, "hass", 2);
y([
  v({ type: String })
], f.prototype, "lang", 2);
y([
  v({ attribute: !1 })
], f.prototype, "areas", 2);
y([
  v({ attribute: !1 })
], f.prototype, "initialClock", 2);
y([
  c()
], f.prototype, "_step", 2);
y([
  c()
], f.prototype, "_host", 2);
y([
  c()
], f.prototype, "_port", 2);
y([
  c()
], f.prototype, "_currentAuthUser", 2);
y([
  c()
], f.prototype, "_currentAuthPass", 2);
y([
  c()
], f.prototype, "_inspecting", 2);
y([
  c()
], f.prototype, "_inspectData", 2);
y([
  c()
], f.prototype, "_areaId", 2);
y([
  c()
], f.prototype, "_position", 2);
y([
  c()
], f.prototype, "_roomCode", 2);
y([
  c()
], f.prototype, "_deviceName", 2);
y([
  c()
], f.prototype, "_hostname", 2);
y([
  c()
], f.prototype, "_mqttPrefix", 2);
y([
  c()
], f.prototype, "_enableAuth", 2);
y([
  c()
], f.prototype, "_suggestion", 2);
y([
  c()
], f.prototype, "_diff", 2);
y([
  c()
], f.prototype, "_applying", 2);
y([
  c()
], f.prototype, "_applyResult", 2);
y([
  c()
], f.prototype, "_error", 2);
f = y([
  F("awtrix-wizard-view")
], f);
var De = Object.defineProperty, Me = Object.getOwnPropertyDescriptor, U = (e, t, i, s) => {
  for (var a = s > 1 ? void 0 : s ? Me(t, i) : t, r = e.length - 1, o; r >= 0; r--)
    (o = e[r]) && (a = (s ? o(t, i, a) : o(a)) || a);
  return s && a && De(t, i, a), a;
};
let z = class extends N {
  constructor() {
    super(...arguments), this.narrow = !1, this._tab = "clocks", this._fleet = null, this._loading = !0, this._scanning = !1, this._selectedClockUid = null, this._editFeedId = null, this._wizardOpen = !1, this._wizardClock = null, this._toast = null, this._confirm = null, this._screens = {}, this._initialized = !1;
  }
  get _lang() {
    var e;
    return ue((e = this.hass) == null ? void 0 : e.language);
  }
  connectedCallback() {
    super.connectedCallback(), this.hass && !this._initialized && (this._initialized = !0, this._loadFleet());
  }
  updated(e) {
    e.has("hass") && this.hass && !this._initialized && (this._initialized = !0, this._loadFleet());
  }
  async _loadFleet() {
    if (this.hass) {
      this._loading = !0;
      try {
        this._fleet = await this.hass.callWS({ type: "awtrix_fleet/fleet/get" }), this._loadLiveScreens();
      } catch (e) {
        this._showToast(e instanceof Error ? e.message : String(e), !0);
      } finally {
        this._loading = !1;
      }
    }
  }
  async _loadLiveScreens() {
    if (!this.hass || !this._fleet) return;
    const e = this._fleet.clocks.filter(
      (t) => {
        var i;
        return t.online && ((i = t.settings) == null ? void 0 : i.matrixPower) !== !1;
      }
    );
    await Promise.all(
      e.map(async (t) => {
        try {
          const i = await this.hass.callWS({
            type: "awtrix_fleet/clock/screen",
            uid: t.uid
          });
          Array.isArray(i == null ? void 0 : i.pixels) && i.pixels.length > 0 && (this._screens = { ...this._screens, [t.uid]: i.pixels });
        } catch {
        }
      })
    );
  }
  async _dismissInboxItem(e) {
    try {
      await this.hass.callWS({
        type: "awtrix_fleet/discovery/dismiss",
        uid: e.uid,
        host: e.host,
        mqtt_prefix: e.mqtt_prefix,
        clear_retained_mqtt: !!(e.mqtt_prefix && !e.host)
      }), await this._loadFleet();
    } catch (t) {
      this._showToast(t instanceof Error ? t.message : String(t), !0);
    }
  }
  async _scanNetwork() {
    this._scanning = !0;
    try {
      await this.hass.callWS({ type: "awtrix_fleet/discovery/scan" }), await this._loadFleet();
    } catch (e) {
      this._showToast(e instanceof Error ? e.message : String(e), !0);
    } finally {
      this._scanning = !1;
    }
  }
  async _identifyClock(e) {
    try {
      await this.hass.callWS({
        type: "awtrix_fleet/clock/identify",
        uid: e.uid,
        host: e.host,
        port: e.port,
        label: e.room_code ? e.room_code.toUpperCase() : "AWTRIX"
      }), this._showToast(`💡 ${e.device_name || e.hostname}: ${d(this._lang, "identifying")}`);
    } catch (t) {
      this._showToast(t instanceof Error ? t.message : String(t), !0);
    }
  }
  _showToast(e, t = !1) {
    this._toast = { message: e, isError: t }, window.clearTimeout(this._toastTimer), this._toastTimer = window.setTimeout(() => {
      this._toast = null;
    }, 4e3);
  }
  _renderClocksTab() {
    if (!this._fleet)
      return n`<div class="card"><p class="muted">Lade AWTRIX Fleet …</p></div>`;
    if (this._wizardOpen)
      return n`
        <awtrix-wizard-view
          .hass=${this.hass}
          .lang=${this._lang}
          .areas=${this._fleet.areas}
          .initialClock=${this._wizardClock}
          @wizard-cancel=${() => {
        this._wizardOpen = !1, this._wizardClock = null;
      }}
          @wizard-done=${() => {
        this._loadFleet();
      }}
        ></awtrix-wizard-view>
      `;
    if (this._selectedClockUid) {
      const e = this._fleet.clocks.find((t) => t.uid === this._selectedClockUid);
      if (e)
        return n`
          <awtrix-clock-detail-view
            .hass=${this.hass}
            .lang=${this._lang}
            .clock=${e}
            .expertMode=${this._fleet.options.expert_mode}
            @back=${() => this._selectedClockUid = null}
            @refresh-fleet=${() => void this._loadFleet()}
          ></awtrix-clock-detail-view>
        `;
    }
    return n`
      <div class="stack">
        <div class="between">
          <div>
            <h1>${d(this._lang, "nav_clocks")}</h1>
            <p class="muted">
              ${this._fleet.clocks.length} verwaltet
              ${this._fleet.inbox.length > 0 ? ` · ${this._fleet.inbox.length} neu entdeckt` : ""}
            </p>
          </div>
          <div class="row">
            <button ?disabled=${this._scanning} @click=${this._scanNetwork}>
              🔍 ${this._scanning ? d(this._lang, "scanning") : d(this._lang, "scan_network")}
            </button>
            <button
              class="btn-primary"
              @click=${() => {
      this._wizardClock = null, this._wizardOpen = !0;
    }}
            >
              + ${d(this._lang, "add_clock_manual")}
            </button>
          </div>
        </div>

        ${this._fleet.inbox.length > 0 ? n`
              <div class="banner banner-accent stack">
                <div>
                  <h2>${d(this._lang, "inbox_title")} (${this._fleet.inbox.length})</h2>
                  <p class="muted">${d(this._lang, "inbox_subtitle")}</p>
                </div>
                ${this._fleet.inbox.map(
      (e) => n`
                    <div class="inbox-item">
                      <div>
                        <strong>${e.hostname || e.mqtt_prefix || e.host || e.uid}</strong>
                        <p class="muted">
                          ${[
        e.board_type,
        e.version ? `NG ${e.version}` : null,
        e.host,
        e.mqtt_prefix ? `Netzwerkname: ${e.mqtt_prefix}` : null
      ].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <div class="row">
                        <button
                          class="btn-primary"
                          @click=${() => {
        this._wizardClock = e, this._wizardOpen = !0;
      }}
                        >
                          ${e.mqtt_prefix ? d(this._lang, "adopt_btn") : d(this._lang, "setup_btn")}
                        </button>
                        <button
                          class="btn-ghost"
                          aria-label=${this._lang === "de" ? "Ausblenden" : "Dismiss"}
                          title=${this._lang === "de" ? "Ausblenden" : "Dismiss"}
                          @click=${() => void this._dismissInboxItem(e)}
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  `
    )}
              </div>
            ` : ""}

        ${this._fleet.clocks.length === 0 ? n`
              <div class="card stack">
                <h2>${d(this._lang, "empty_title")}</h2>
                <p class="muted">${d(this._lang, "empty_desc")}</p>
                <div class="stack" style="gap:8px;">
                  <p>${d(this._lang, "empty_step1")}</p>
                  <p>${d(this._lang, "empty_step2")}</p>
                  <p>${d(this._lang, "empty_step3")}</p>
                </div>
                <div class="row">
                  <a
                    class="btn"
                    href="https://blueforcer.github.io/awtrix-ng/getting-started/flashing/"
                    target="_blank"
                    rel="noopener"
                  >
                    ${d(this._lang, "open_flasher")} ↗
                  </a>
                  <button class="btn-primary" @click=${this._scanNetwork}>
                    🔍 ${d(this._lang, "scan_network")}
                  </button>
                </div>
              </div>
            ` : n`
              <div class="grid-2">
                ${this._fleet.clocks.map(
      (e) => {
        var t, i, s;
        return n`
                    <article class="card card-hover clock-card">
                      <div class="between">
                        <div>
                          <h2>${e.device_name || e.hostname || e.uid}</h2>
                          <p class="muted">
                            ${e.mqtt_prefix} · ${e.host}
                          </p>
                        </div>
                        <span class="badge ${e.online ? "badge-ok" : "badge-err"}">
                          <span class="dot"></span>
                          ${e.online ? d(this._lang, "online") : d(this._lang, "offline")}
                        </span>
                      </div>

                      <awtrix-pixel-preview
                        .width=${((t = e.display_size) == null ? void 0 : t[0]) ?? 32}
                        .height=${((i = e.display_size) == null ? void 0 : i[1]) ?? 8}
                        .online=${e.online}
                        .matrixOff=${((s = e.settings) == null ? void 0 : s.matrixPower) === !1}
                        .pixels=${this._screens[e.uid] ?? null}
                        .text=${e.active_app || "Time"}
                        .label=${e.active_app || ""}
                      ></awtrix-pixel-preview>

                      <div class="row">
                        <span class="badge ${e.update_available ? "badge-warn" : "badge-ok"}">
                          NG ${e.version || "?"}
                          ${e.update_available ? ` · ${d(this._lang, "update_available")}` : ""}
                        </span>
                        ${e.auth_enabled ? n`<span class="badge badge-ok">🔒 Auth</span>` : ""}
                        ${e.active_app_sources.length > 0 ? n`<span class="badge badge-accent">
                              ${d(this._lang, "source_label")}: ${e.active_app_sources[0].name}
                            </span>` : ""}
                      </div>

                      <div class="between">
                        <button @click=${() => void this._identifyClock(e)}>
                          💡 ${d(this._lang, "identify")}
                        </button>
                        <button
                          class="btn-primary"
                          @click=${() => this._selectedClockUid = e.uid}
                        >
                          ${d(this._lang, "details")} →
                        </button>
                      </div>
                    </article>
                  `;
      }
    )}
              </div>
            `}
      </div>
    `;
  }
  render() {
    var t, i, s, a;
    const e = [
      { id: "clocks", label: d(this._lang, "nav_clocks") },
      { id: "content", label: d(this._lang, "nav_content") },
      { id: "notifications", label: d(this._lang, "nav_notifications") },
      { id: "schedule", label: d(this._lang, "nav_schedule") },
      { id: "icons", label: d(this._lang, "nav_icons") },
      { id: "settings", label: d(this._lang, "nav_settings") }
    ];
    return n`
      <div
        class="shell"
        @toast=${(r) => this._showToast(r.detail.message, !!r.detail.isError)}
        @request-confirm=${(r) => this._confirm = r.detail}
        @refresh-fleet=${() => void this._loadFleet()}
        @navigate-tab=${(r) => {
      this._tab = r.detail.tab;
    }}
        @open-feed-editor=${(r) => {
      this._editFeedId = r.detail.feedId, this._tab = "content";
    }}
      >
        <header>
          <div class="brand">
            <div class="brand-icon" aria-hidden="true">
              <span></span><span></span><span></span><span></span>
              <span></span><span></span><span></span><span></span>
            </div>
            <span>${d(this._lang, "brand")}</span>
          </div>
          <nav aria-label="AWTRIX Fleet Navigation">
            ${e.map(
      (r) => n`
                <button
                  class="nav-btn ${this._tab === r.id ? "active" : ""}"
                  aria-current=${this._tab === r.id ? "page" : "false"}
                  @click=${() => {
        this._tab = r.id, this._editFeedId = null, r.id !== "clocks" && (this._selectedClockUid = null, this._wizardOpen = !1);
      }}
                >
                  ${r.label}
                </button>
              `
    )}
          </nav>
        </header>

        <main>
          ${this._loading && !this._fleet ? n`<div class="card"><p class="muted">Lade …</p></div>` : this._tab === "clocks" ? this._renderClocksTab() : this._tab === "content" ? n`
                    <awtrix-feeds-view
                      .hass=${this.hass}
                      .lang=${this._lang}
                      .clocks=${((t = this._fleet) == null ? void 0 : t.clocks) || []}
                      .expertMode=${!!((i = this._fleet) != null && i.options.expert_mode)}
                      .editFeedId=${this._editFeedId}
                    ></awtrix-feeds-view>
                  ` : this._tab === "notifications" ? n`
                      <awtrix-notifications-view
                        .hass=${this.hass}
                        .lang=${this._lang}
                        .clocks=${((s = this._fleet) == null ? void 0 : s.clocks) || []}
                        .expertMode=${!!((a = this._fleet) != null && a.options.expert_mode)}
                      ></awtrix-notifications-view>
                    ` : this._tab === "schedule" ? n`
                        <awtrix-timeline-view
                          .hass=${this.hass}
                          .lang=${this._lang}
                        ></awtrix-timeline-view>
                      ` : this._tab === "icons" ? n`
                          <awtrix-icons-view
                            .hass=${this.hass}
                            .lang=${this._lang}
                          ></awtrix-icons-view>
                        ` : this._fleet ? n`
                            <awtrix-settings-view
                              .hass=${this.hass}
                              .lang=${this._lang}
                              .options=${this._fleet.options}
                              .storage=${this._fleet.storage}
                            ></awtrix-settings-view>
                          ` : ""}
        </main>

        ${this._toast ? n`<div class="toast ${this._toast.isError ? "error" : ""}" role="status">
              ${this._toast.message}
            </div>` : ""}

        ${this._confirm ? n`
              <div class="modal-backdrop" role="dialog" aria-modal="true">
                <div class="card modal-card stack">
                  <h2>${d(this._lang, "confirm_title")}</h2>
                  <p style="white-space:pre-line;">${this._confirm.message}</p>
                  <div class="row" style="justify-content:flex-end;">
                    <button @click=${() => this._confirm = null}>
                      ${d(this._lang, "confirm_cancel")}
                    </button>
                    <button
                      class="btn-primary"
                      @click=${() => {
      var o;
      const r = (o = this._confirm) == null ? void 0 : o.onConfirm;
      this._confirm = null, r == null || r();
    }}
                    >
                      ${d(this._lang, "confirm_ok")}
                    </button>
                  </div>
                </div>
              </div>
            ` : ""}
      </div>
    `;
  }
};
z.styles = [
  B,
  W`
      :host {
        min-height: 100vh;
        background: var(--af-bg);
      }
      .shell {
        min-height: 100vh;
        display: flex;
        flex-direction: column;
      }
      header {
        position: sticky;
        top: 0;
        z-index: 20;
        background: var(--af-card);
        border-bottom: 1px solid var(--af-border);
        padding: 10px 20px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        flex-wrap: wrap;
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 10px;
        font-weight: 700;
        font-size: 1.08rem;
      }
      .brand-icon {
        width: 30px;
        height: 22px;
        border-radius: 6px;
        background: #0b0d10;
        border: 1px solid var(--af-primary);
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 2px;
        padding: 4px;
      }
      .brand-icon span {
        border-radius: 1px;
        background: var(--af-primary);
      }
      nav {
        display: flex;
        align-items: center;
        gap: 4px;
        overflow-x: auto;
        max-width: 100%;
      }
      .nav-btn {
        min-height: 44px;
        padding: 0 14px;
        border-radius: 10px;
        border: 1px solid transparent;
        background: transparent;
        color: var(--af-muted);
        font-weight: 500;
        white-space: nowrap;
      }
      .nav-btn.active {
        background: color-mix(in srgb, var(--af-primary) 16%, transparent);
        border-color: color-mix(in srgb, var(--af-primary) 45%, transparent);
        color: var(--af-primary);
        font-weight: 600;
      }
      main {
        max-width: 1200px;
        width: 100%;
        margin: 0 auto;
        padding: 20px;
        flex: 1;
      }
      .toast {
        position: fixed;
        right: 20px;
        bottom: 20px;
        z-index: 60;
        padding: 12px 18px;
        border-radius: 10px;
        background: var(--af-card);
        border: 1px solid var(--af-primary);
        box-shadow: 0 6px 24px rgba(0, 0, 0, 0.25);
        font-weight: 500;
      }
      .toast.error {
        border-color: var(--af-error);
        color: var(--af-error);
      }
      .modal-backdrop {
        position: fixed;
        inset: 0;
        z-index: 70;
        background: rgba(0, 0, 0, 0.55);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
      }
      .modal-card {
        max-width: 460px;
        width: 100%;
      }
      .clock-card {
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .inbox-item {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 12px;
        border-radius: 10px;
        background: var(--af-card);
        border: 1px solid var(--af-border);
        flex-wrap: wrap;
      }
      @media (max-width: 720px) {
        header {
          padding: 10px 12px;
        }
        main {
          padding: 14px 12px;
        }
      }
    `
];
U([
  v({ attribute: !1 })
], z.prototype, "hass", 2);
U([
  v({ type: Boolean })
], z.prototype, "narrow", 2);
U([
  c()
], z.prototype, "_tab", 2);
U([
  c()
], z.prototype, "_fleet", 2);
U([
  c()
], z.prototype, "_loading", 2);
U([
  c()
], z.prototype, "_scanning", 2);
U([
  c()
], z.prototype, "_selectedClockUid", 2);
U([
  c()
], z.prototype, "_editFeedId", 2);
U([
  c()
], z.prototype, "_wizardOpen", 2);
U([
  c()
], z.prototype, "_wizardClock", 2);
U([
  c()
], z.prototype, "_toast", 2);
U([
  c()
], z.prototype, "_confirm", 2);
U([
  c()
], z.prototype, "_screens", 2);
z = U([
  F("awtrix-fleet-panel")
], z);
export {
  z as AwtrixFleetPanel
};
