/**
 * @license
 * Copyright 2019 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const tt = globalThis, lt = tt.ShadowRoot && (tt.ShadyCSS === void 0 || tt.ShadyCSS.nativeShadow) && "adoptedStyleSheets" in Document.prototype && "replace" in CSSStyleSheet.prototype, dt = Symbol(), pt = /* @__PURE__ */ new WeakMap();
let At = class {
  constructor(t, i, s) {
    if (this._$cssResult$ = !0, s !== dt) throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");
    this.cssText = t, this.t = i;
  }
  get styleSheet() {
    let t = this.o;
    const i = this.t;
    if (lt && t === void 0) {
      const s = i !== void 0 && i.length === 1;
      s && (t = pt.get(i)), t === void 0 && ((this.o = t = new CSSStyleSheet()).replaceSync(this.cssText), s && pt.set(i, t));
    }
    return t;
  }
  toString() {
    return this.cssText;
  }
};
const Pt = (e) => new At(typeof e == "string" ? e : e + "", void 0, dt), I = (e, ...t) => {
  const i = e.length === 1 ? e[0] : t.reduce((s, a, r) => s + ((n) => {
    if (n._$cssResult$ === !0) return n.cssText;
    if (typeof n == "number") return n;
    throw Error("Value passed to 'css' function must be a 'css' function result: " + n + ". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.");
  })(a) + e[r + 1], e[0]);
  return new At(i, e, dt);
}, Tt = (e, t) => {
  if (lt) e.adoptedStyleSheets = t.map((i) => i instanceof CSSStyleSheet ? i : i.styleSheet);
  else for (const i of t) {
    const s = document.createElement("style"), a = tt.litNonce;
    a !== void 0 && s.setAttribute("nonce", a), s.textContent = i.cssText, e.appendChild(s);
  }
}, _t = lt ? (e) => e : (e) => e instanceof CSSStyleSheet ? ((t) => {
  let i = "";
  for (const s of t.cssRules) i += s.cssText;
  return Pt(i);
})(e) : e;
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const { is: Ut, defineProperty: Nt, getOwnPropertyDescriptor: Ot, getOwnPropertyNames: qt, getOwnPropertySymbols: Rt, getPrototypeOf: Dt } = Object, U = globalThis, ut = U.trustedTypes, It = ut ? ut.emptyScript : "", at = U.reactiveElementPolyfillSupport, B = (e, t) => e, et = { toAttribute(e, t) {
  switch (t) {
    case Boolean:
      e = e ? It : null;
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
} }, ct = (e, t) => !Ut(e, t), gt = { attribute: !0, type: String, converter: et, reflect: !1, useDefault: !1, hasChanged: ct };
Symbol.metadata ?? (Symbol.metadata = Symbol("metadata")), U.litPropertyMetadata ?? (U.litPropertyMetadata = /* @__PURE__ */ new WeakMap());
let F = class extends HTMLElement {
  static addInitializer(t) {
    this._$Ei(), (this.l ?? (this.l = [])).push(t);
  }
  static get observedAttributes() {
    return this.finalize(), this._$Eh && [...this._$Eh.keys()];
  }
  static createProperty(t, i = gt) {
    if (i.state && (i.attribute = !1), this._$Ei(), this.prototype.hasOwnProperty(t) && ((i = Object.create(i)).wrapped = !0), this.elementProperties.set(t, i), !i.noAccessor) {
      const s = Symbol(), a = this.getPropertyDescriptor(t, s, i);
      a !== void 0 && Nt(this.prototype, t, a);
    }
  }
  static getPropertyDescriptor(t, i, s) {
    const { get: a, set: r } = Ot(this.prototype, t) ?? { get() {
      return this[i];
    }, set(n) {
      this[i] = n;
    } };
    return { get: a, set(n) {
      const d = a == null ? void 0 : a.call(this);
      r == null || r.call(this, n), this.requestUpdate(t, d, s);
    }, configurable: !0, enumerable: !0 };
  }
  static getPropertyOptions(t) {
    return this.elementProperties.get(t) ?? gt;
  }
  static _$Ei() {
    if (this.hasOwnProperty(B("elementProperties"))) return;
    const t = Dt(this);
    t.finalize(), t.l !== void 0 && (this.l = [...t.l]), this.elementProperties = new Map(t.elementProperties);
  }
  static finalize() {
    if (this.hasOwnProperty(B("finalized"))) return;
    if (this.finalized = !0, this._$Ei(), this.hasOwnProperty(B("properties"))) {
      const i = this.properties, s = [...qt(i), ...Rt(i)];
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
      for (const a of s) i.unshift(_t(a));
    } else t !== void 0 && i.push(_t(t));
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
    return Tt(t, this.constructor.elementStyles), t;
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
      const n = (((r = s.converter) == null ? void 0 : r.toAttribute) !== void 0 ? s.converter : et).toAttribute(i, s.type);
      this._$Em = t, n == null ? this.removeAttribute(a) : this.setAttribute(a, n), this._$Em = null;
    }
  }
  _$AK(t, i) {
    var r, n;
    const s = this.constructor, a = s._$Eh.get(t);
    if (a !== void 0 && this._$Em !== a) {
      const d = s.getPropertyOptions(a), c = typeof d.converter == "function" ? { fromAttribute: d.converter } : ((r = d.converter) == null ? void 0 : r.fromAttribute) !== void 0 ? d.converter : et;
      this._$Em = a;
      const f = c.fromAttribute(i, d.type);
      this[a] = f ?? ((n = this._$Ej) == null ? void 0 : n.get(a)) ?? f, this._$Em = null;
    }
  }
  requestUpdate(t, i, s, a = !1, r) {
    var n;
    if (t !== void 0) {
      const d = this.constructor;
      if (a === !1 && (r = this[t]), s ?? (s = d.getPropertyOptions(t)), !((s.hasChanged ?? ct)(r, i) || s.useDefault && s.reflect && r === ((n = this._$Ej) == null ? void 0 : n.get(t)) && !this.hasAttribute(d._$Eu(t, s)))) return;
      this.C(t, i, s);
    }
    this.isUpdatePending === !1 && (this._$ES = this._$EP());
  }
  C(t, i, { useDefault: s, reflect: a, wrapped: r }, n) {
    s && !(this._$Ej ?? (this._$Ej = /* @__PURE__ */ new Map())).has(t) && (this._$Ej.set(t, n ?? i ?? this[t]), r !== !0 || n !== void 0) || (this._$AL.has(t) || (this.hasUpdated || s || (i = void 0), this._$AL.set(t, i)), a === !0 && this._$Em !== t && (this._$Eq ?? (this._$Eq = /* @__PURE__ */ new Set())).add(t));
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
        for (const [r, n] of this._$Ep) this[r] = n;
        this._$Ep = void 0;
      }
      const a = this.constructor.elementProperties;
      if (a.size > 0) for (const [r, n] of a) {
        const { wrapped: d } = n, c = this[r];
        d !== !0 || this._$AL.has(r) || c === void 0 || this.C(r, void 0, n, c);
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
F.elementStyles = [], F.shadowRootOptions = { mode: "open" }, F[B("elementProperties")] = /* @__PURE__ */ new Map(), F[B("finalized")] = /* @__PURE__ */ new Map(), at == null || at({ ReactiveElement: F }), (U.reactiveElementVersions ?? (U.reactiveElementVersions = [])).push("2.1.2");
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const V = globalThis, ft = (e) => e, it = V.trustedTypes, vt = it ? it.createPolicy("lit-html", { createHTML: (e) => e }) : void 0, zt = "$lit$", T = `lit$${Math.random().toFixed(9).slice(2)}$`, St = "?" + T, Mt = `<${St}>`, D = document, Z = () => D.createComment(""), X = (e) => e === null || typeof e != "object" && typeof e != "function", ht = Array.isArray, Ft = (e) => ht(e) || typeof (e == null ? void 0 : e[Symbol.iterator]) == "function", rt = `[ 	
\f\r]`, j = /<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g, bt = /-->/g, mt = />/g, O = RegExp(`>|${rt}(?:([^\\s"'>=/]+)(${rt}*=${rt}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`, "g"), yt = /'/g, $t = /"/g, Et = /^(?:script|style|textarea|title)$/i, Wt = (e) => (t, ...i) => ({ _$litType$: e, strings: t, values: i }), l = Wt(1), W = Symbol.for("lit-noChange"), m = Symbol.for("lit-nothing"), wt = /* @__PURE__ */ new WeakMap(), q = D.createTreeWalker(D, 129);
function Ct(e, t) {
  if (!ht(e) || !e.hasOwnProperty("raw")) throw Error("invalid template strings array");
  return vt !== void 0 ? vt.createHTML(t) : t;
}
const Ht = (e, t) => {
  const i = e.length - 1, s = [];
  let a, r = t === 2 ? "<svg>" : t === 3 ? "<math>" : "", n = j;
  for (let d = 0; d < i; d++) {
    const c = e[d];
    let f, b, p = -1, v = 0;
    for (; v < c.length && (n.lastIndex = v, b = n.exec(c), b !== null); ) v = n.lastIndex, n === j ? b[1] === "!--" ? n = bt : b[1] !== void 0 ? n = mt : b[2] !== void 0 ? (Et.test(b[2]) && (a = RegExp("</" + b[2], "g")), n = O) : b[3] !== void 0 && (n = O) : n === O ? b[0] === ">" ? (n = a ?? j, p = -1) : b[1] === void 0 ? p = -2 : (p = n.lastIndex - b[2].length, f = b[1], n = b[3] === void 0 ? O : b[3] === '"' ? $t : yt) : n === $t || n === yt ? n = O : n === bt || n === mt ? n = j : (n = O, a = void 0);
    const y = n === O && e[d + 1].startsWith("/>") ? " " : "";
    r += n === j ? c + Mt : p >= 0 ? (s.push(f), c.slice(0, p) + zt + c.slice(p) + T + y) : c + T + (p === -2 ? d : y);
  }
  return [Ct(e, r + (e[i] || "<?>") + (t === 2 ? "</svg>" : t === 3 ? "</math>" : "")), s];
};
class G {
  constructor({ strings: t, _$litType$: i }, s) {
    let a;
    this.parts = [];
    let r = 0, n = 0;
    const d = t.length - 1, c = this.parts, [f, b] = Ht(t, i);
    if (this.el = G.createElement(f, s), q.currentNode = this.el.content, i === 2 || i === 3) {
      const p = this.el.content.firstChild;
      p.replaceWith(...p.childNodes);
    }
    for (; (a = q.nextNode()) !== null && c.length < d; ) {
      if (a.nodeType === 1) {
        if (a.hasAttributes()) for (const p of a.getAttributeNames()) if (p.endsWith(zt)) {
          const v = b[n++], y = a.getAttribute(p).split(T), C = /([.?@])?(.*)/.exec(v);
          c.push({ type: 1, index: r, name: C[2], strings: y, ctor: C[1] === "." ? jt : C[1] === "?" ? Bt : C[1] === "@" ? Vt : st }), a.removeAttribute(p);
        } else p.startsWith(T) && (c.push({ type: 6, index: r }), a.removeAttribute(p));
        if (Et.test(a.tagName)) {
          const p = a.textContent.split(T), v = p.length - 1;
          if (v > 0) {
            a.textContent = it ? it.emptyScript : "";
            for (let y = 0; y < v; y++) a.append(p[y], Z()), q.nextNode(), c.push({ type: 2, index: ++r });
            a.append(p[v], Z());
          }
        }
      } else if (a.nodeType === 8) if (a.data === St) c.push({ type: 2, index: r });
      else {
        let p = -1;
        for (; (p = a.data.indexOf(T, p + 1)) !== -1; ) c.push({ type: 7, index: r }), p += T.length - 1;
      }
      r++;
    }
  }
  static createElement(t, i) {
    const s = D.createElement("template");
    return s.innerHTML = t, s;
  }
}
function H(e, t, i = e, s) {
  var n, d;
  if (t === W) return t;
  let a = s !== void 0 ? (n = i._$Co) == null ? void 0 : n[s] : i._$Cl;
  const r = X(t) ? void 0 : t._$litDirective$;
  return (a == null ? void 0 : a.constructor) !== r && ((d = a == null ? void 0 : a._$AO) == null || d.call(a, !1), r === void 0 ? a = void 0 : (a = new r(e), a._$AT(e, i, s)), s !== void 0 ? (i._$Co ?? (i._$Co = []))[s] = a : i._$Cl = a), a !== void 0 && (t = H(e, a._$AS(e, t.values), a, s)), t;
}
class Lt {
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
    const { el: { content: i }, parts: s } = this._$AD, a = ((t == null ? void 0 : t.creationScope) ?? D).importNode(i, !0);
    q.currentNode = a;
    let r = q.nextNode(), n = 0, d = 0, c = s[0];
    for (; c !== void 0; ) {
      if (n === c.index) {
        let f;
        c.type === 2 ? f = new Q(r, r.nextSibling, this, t) : c.type === 1 ? f = new c.ctor(r, c.name, c.strings, this, t) : c.type === 6 && (f = new Zt(r, this, t)), this._$AV.push(f), c = s[++d];
      }
      n !== (c == null ? void 0 : c.index) && (r = q.nextNode(), n++);
    }
    return q.currentNode = D, a;
  }
  p(t) {
    let i = 0;
    for (const s of this._$AV) s !== void 0 && (s.strings !== void 0 ? (s._$AI(t, s, i), i += s.strings.length - 2) : s._$AI(t[i])), i++;
  }
}
class Q {
  get _$AU() {
    var t;
    return ((t = this._$AM) == null ? void 0 : t._$AU) ?? this._$Cv;
  }
  constructor(t, i, s, a) {
    this.type = 2, this._$AH = m, this._$AN = void 0, this._$AA = t, this._$AB = i, this._$AM = s, this.options = a, this._$Cv = (a == null ? void 0 : a.isConnected) ?? !0;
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
    t = H(this, t, i), X(t) ? t === m || t == null || t === "" ? (this._$AH !== m && this._$AR(), this._$AH = m) : t !== this._$AH && t !== W && this._(t) : t._$litType$ !== void 0 ? this.$(t) : t.nodeType !== void 0 ? this.T(t) : Ft(t) ? this.k(t) : this._(t);
  }
  O(t) {
    return this._$AA.parentNode.insertBefore(t, this._$AB);
  }
  T(t) {
    this._$AH !== t && (this._$AR(), this._$AH = this.O(t));
  }
  _(t) {
    this._$AH !== m && X(this._$AH) ? this._$AA.nextSibling.data = t : this.T(D.createTextNode(t)), this._$AH = t;
  }
  $(t) {
    var r;
    const { values: i, _$litType$: s } = t, a = typeof s == "number" ? this._$AC(t) : (s.el === void 0 && (s.el = G.createElement(Ct(s.h, s.h[0]), this.options)), s);
    if (((r = this._$AH) == null ? void 0 : r._$AD) === a) this._$AH.p(i);
    else {
      const n = new Lt(a, this), d = n.u(this.options);
      n.p(i), this.T(d), this._$AH = n;
    }
  }
  _$AC(t) {
    let i = wt.get(t.strings);
    return i === void 0 && wt.set(t.strings, i = new G(t)), i;
  }
  k(t) {
    ht(this._$AH) || (this._$AH = [], this._$AR());
    const i = this._$AH;
    let s, a = 0;
    for (const r of t) a === i.length ? i.push(s = new Q(this.O(Z()), this.O(Z()), this, this.options)) : s = i[a], s._$AI(r), a++;
    a < i.length && (this._$AR(s && s._$AB.nextSibling, a), i.length = a);
  }
  _$AR(t = this._$AA.nextSibling, i) {
    var s;
    for ((s = this._$AP) == null ? void 0 : s.call(this, !1, !0, i); t !== this._$AB; ) {
      const a = ft(t).nextSibling;
      ft(t).remove(), t = a;
    }
  }
  setConnected(t) {
    var i;
    this._$AM === void 0 && (this._$Cv = t, (i = this._$AP) == null || i.call(this, t));
  }
}
class st {
  get tagName() {
    return this.element.tagName;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  constructor(t, i, s, a, r) {
    this.type = 1, this._$AH = m, this._$AN = void 0, this.element = t, this.name = i, this._$AM = a, this.options = r, s.length > 2 || s[0] !== "" || s[1] !== "" ? (this._$AH = Array(s.length - 1).fill(new String()), this.strings = s) : this._$AH = m;
  }
  _$AI(t, i = this, s, a) {
    const r = this.strings;
    let n = !1;
    if (r === void 0) t = H(this, t, i, 0), n = !X(t) || t !== this._$AH && t !== W, n && (this._$AH = t);
    else {
      const d = t;
      let c, f;
      for (t = r[0], c = 0; c < r.length - 1; c++) f = H(this, d[s + c], i, c), f === W && (f = this._$AH[c]), n || (n = !X(f) || f !== this._$AH[c]), f === m ? t = m : t !== m && (t += (f ?? "") + r[c + 1]), this._$AH[c] = f;
    }
    n && !a && this.j(t);
  }
  j(t) {
    t === m ? this.element.removeAttribute(this.name) : this.element.setAttribute(this.name, t ?? "");
  }
}
class jt extends st {
  constructor() {
    super(...arguments), this.type = 3;
  }
  j(t) {
    this.element[this.name] = t === m ? void 0 : t;
  }
}
class Bt extends st {
  constructor() {
    super(...arguments), this.type = 4;
  }
  j(t) {
    this.element.toggleAttribute(this.name, !!t && t !== m);
  }
}
class Vt extends st {
  constructor(t, i, s, a, r) {
    super(t, i, s, a, r), this.type = 5;
  }
  _$AI(t, i = this) {
    if ((t = H(this, t, i, 0) ?? m) === W) return;
    const s = this._$AH, a = t === m && s !== m || t.capture !== s.capture || t.once !== s.once || t.passive !== s.passive, r = t !== m && (s === m || a);
    a && this.element.removeEventListener(this.name, this, s), r && this.element.addEventListener(this.name, this, t), this._$AH = t;
  }
  handleEvent(t) {
    var i;
    typeof this._$AH == "function" ? this._$AH.call(((i = this.options) == null ? void 0 : i.host) ?? this.element, t) : this._$AH.handleEvent(t);
  }
}
class Zt {
  constructor(t, i, s) {
    this.element = t, this.type = 6, this._$AN = void 0, this._$AM = i, this.options = s;
  }
  get _$AU() {
    return this._$AM._$AU;
  }
  _$AI(t) {
    H(this, t);
  }
}
const nt = V.litHtmlPolyfillSupport;
nt == null || nt(G, Q), (V.litHtmlVersions ?? (V.litHtmlVersions = [])).push("3.3.3");
const Xt = (e, t, i) => {
  const s = (i == null ? void 0 : i.renderBefore) ?? t;
  let a = s._$litPart$;
  if (a === void 0) {
    const r = (i == null ? void 0 : i.renderBefore) ?? null;
    s._$litPart$ = a = new Q(t.insertBefore(Z(), r), r, void 0, i ?? {});
  }
  return a._$AI(e), a;
};
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const R = globalThis;
class S extends F {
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
    this.hasUpdated || (this.renderOptions.isConnected = this.isConnected), super.update(t), this._$Do = Xt(i, this.renderRoot, this.renderOptions);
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
    return W;
  }
}
var kt;
S._$litElement$ = !0, S.finalized = !0, (kt = R.litElementHydrateSupport) == null || kt.call(R, { LitElement: S });
const ot = R.litElementPolyfillSupport;
ot == null || ot({ LitElement: S });
(R.litElementVersions ?? (R.litElementVersions = [])).push("4.2.2");
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const L = (e) => (t, i) => {
  i !== void 0 ? i.addInitializer(() => {
    customElements.define(e, t);
  }) : customElements.define(e, t);
};
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const Gt = { attribute: !0, type: String, converter: et, reflect: !1, hasChanged: ct }, Qt = (e = Gt, t, i) => {
  const { kind: s, metadata: a } = i;
  let r = globalThis.litPropertyMetadata.get(a);
  if (r === void 0 && globalThis.litPropertyMetadata.set(a, r = /* @__PURE__ */ new Map()), s === "setter" && ((e = Object.create(e)).wrapped = !0), r.set(i.name, e), s === "accessor") {
    const { name: n } = i;
    return { set(d) {
      const c = t.get.call(this);
      t.set.call(this, d), this.requestUpdate(n, c, e, !0, d);
    }, init(d) {
      return d !== void 0 && this.C(n, void 0, e, d), d;
    } };
  }
  if (s === "setter") {
    const { name: n } = i;
    return function(d) {
      const c = this[n];
      t.call(this, d), this.requestUpdate(n, c, e, !0, d);
    };
  }
  throw Error("Unsupported decorator location: " + s);
};
function u(e) {
  return (t, i) => typeof i == "object" ? Qt(e, t, i) : ((s, a, r) => {
    const n = a.hasOwnProperty(r);
    return a.constructor.createProperty(r, s), n ? Object.getOwnPropertyDescriptor(a, r) : void 0;
  })(e, t, i);
}
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
function h(e) {
  return u({ ...e, state: !0, attribute: !1 });
}
const xt = {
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
function Jt(e) {
  return e != null && e.toLowerCase().startsWith("en") ? "en" : "de";
}
function o(e, t) {
  return xt[e][t] ?? xt.en[t] ?? t;
}
const J = I`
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
var Kt = Object.defineProperty, Yt = Object.getOwnPropertyDescriptor, N = (e, t, i, s) => {
  for (var a = s > 1 ? void 0 : s ? Yt(t, i) : t, r = e.length - 1, n; r >= 0; r--)
    (n = e[r]) && (a = (s ? n(t, i, a) : n(a)) || a);
  return s && a && Kt(t, i, a), a;
};
let E = class extends S {
  constructor() {
    super(...arguments), this.width = 32, this.height = 8, this.text = "", this.textColor = "#FFFFFF", this.online = !0, this.pixels = null, this.label = "";
  }
  updated() {
    this._draw();
  }
  _draw() {
    const e = this.renderRoot.querySelector("canvas");
    if (!e) return;
    const t = Math.max(8, this.width || 32), i = Math.max(8, this.height || 8), s = t > 40 ? 8 : 11, a = 2;
    e.width = t * s, e.height = i * s;
    const r = e.getContext("2d");
    if (!r) return;
    r.fillStyle = "#0b0d10", r.fillRect(0, 0, e.width, e.height);
    for (let p = 0; p < i; p++)
      for (let v = 0; v < t; v++)
        r.fillStyle = "#191e26", r.fillRect(v * s + 1, p * s + 1, s - a, s - a);
    if (!this.online)
      return;
    if (this.pixels && this.pixels.length >= t * i) {
      for (let p = 0; p < i; p++)
        for (let v = 0; v < t; v++) {
          const y = this.pixels[p * t + v] ?? 0;
          if (y === 0) continue;
          const C = y >> 16 & 255, K = y >> 8 & 255, Y = y & 255;
          r.fillStyle = `rgb(${C},${K},${Y})`, r.fillRect(v * s + 1, p * s + 1, s - a, s - a);
        }
      return;
    }
    const n = document.createElement("canvas");
    n.width = t, n.height = i;
    const d = n.getContext("2d");
    if (!d) return;
    const c = this.textColor || "#00D4FF", f = (this.text || "12:34").slice(0, t > 40 ? 14 : 9);
    d.fillStyle = "#000000", d.fillRect(0, 0, t, i), d.fillStyle = "#03A9F4", d.fillRect(1, 1, 5, 5), d.fillStyle = "#FFFFFF", d.fillRect(2, 2, 3, 3), d.fillStyle = c, d.font = `bold ${Math.max(6, i - 1)}px monospace`, d.textBaseline = "middle", d.fillText(f, 8, Math.ceil(i / 2) + 0.5);
    const b = d.getImageData(0, 0, t, i).data;
    for (let p = 0; p < i; p++)
      for (let v = 0; v < t; v++) {
        const y = (p * t + v) * 4, C = b[y], K = b[y + 1], Y = b[y + 2];
        C + K + Y < 45 || (r.fillStyle = `rgb(${C},${K},${Y})`, r.fillRect(v * s + 1, p * s + 1, s - a, s - a));
      }
  }
  render() {
    return l`
      <div class="bezel" role="img" aria-label=${this.label || `Matrix ${this.width}x${this.height}: ${this.text}`}>
        <div class="matrix-wrap">
          <canvas></canvas>
        </div>
      </div>
      ${this.label ? l`<div class="caption"><span>${this.label}</span><span>${this.width} × ${this.height}</span></div>` : ""}
    `;
  }
};
E.styles = I`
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
N([
  u({ type: Number })
], E.prototype, "width", 2);
N([
  u({ type: Number })
], E.prototype, "height", 2);
N([
  u({ type: String })
], E.prototype, "text", 2);
N([
  u({ type: String })
], E.prototype, "textColor", 2);
N([
  u({ type: Boolean })
], E.prototype, "online", 2);
N([
  u({ attribute: !1 })
], E.prototype, "pixels", 2);
N([
  u({ type: String })
], E.prototype, "label", 2);
E = N([
  L("awtrix-pixel-preview")
], E);
var te = Object.defineProperty, ee = Object.getOwnPropertyDescriptor, k = (e, t, i, s) => {
  for (var a = s > 1 ? void 0 : s ? ee(t, i) : t, r = e.length - 1, n; r >= 0; r--)
    (n = e[r]) && (a = (s ? n(t, i, a) : n(a)) || a);
  return s && a && te(t, i, a), a;
};
let $ = class extends S {
  constructor() {
    super(...arguments), this.lang = "de", this.expertMode = !1, this._testText = "", this._sendingTest = !1, this._updatingFw = !1, this._rotatingAuth = !1, this._logs = [], this._logsTotal = 0, this._logLevel = "", this._logSearch = "", this._logLimit = 50;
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
    const e = this._testText.trim() || o(this.lang, "test_placeholder");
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
      }), this._toast("✓ Zugangsdaten erneuert");
    } catch (e) {
      this._toast(e instanceof Error ? e.message : String(e), !0);
    } finally {
      this._rotatingAuth = !1;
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
    return l`
      <div class="stack">
        <div class="between">
          <div class="row">
            <button
              @click=${() => this.dispatchEvent(new CustomEvent("back", { bubbles: !0, composed: !0 }))}
            >
              ← ${o(this.lang, "back_to_clocks")}
            </button>
            <h1>${e.device_name || e.hostname || e.uid}</h1>
            <span class="badge ${e.online ? "badge-ok" : "badge-err"}">
              <span class="dot"></span>
              ${e.online ? o(this.lang, "online") : o(this.lang, "offline")}
            </span>
          </div>
          <a class="btn" href=${e.web_ui_url} target="_blank" rel="noopener">
            ${o(this.lang, "firmware_webui")} ↗
          </a>
        </div>

        ${s.length > 0 ? l`
              <div class="banner banner-err stack">
                <strong>Abgelehnte Befehle an dieser Uhr:</strong>
                ${s.map(
      (n) => l`<div><code>${String(n.cmd || "")}</code>: ${String(n.message || "")}</div>`
    )}
              </div>
            ` : ""}

        <div class="detail-grid">
          <div class="card stack">
            <h2>${o(this.lang, "active_app")}</h2>
            <awtrix-pixel-preview
              .width=${t}
              .height=${i}
              .online=${e.online}
              .text=${this._testText || e.active_app || "Time"}
              .label=${e.active_app ? `${o(this.lang, "active_app")}: ${e.active_app}` : e.mqtt_prefix}
            ></awtrix-pixel-preview>

            ${e.active_app_sources.length > 0 ? l`
                  <div class="banner banner-accent between">
                    <span>
                      ${o(this.lang, "source_label")}:
                      <strong>${e.active_app_sources[0].name}</strong>
                    </span>
                    <a class="btn" href=${e.active_app_sources[0].edit_url}>
                      ${o(this.lang, "inventory_open_editor")}
                    </a>
                  </div>
                ` : ""}

            <div class="row">
              <input
                type="text"
                style="flex:1; min-width:180px;"
                aria-label=${o(this.lang, "test_on_clock")}
                placeholder=${o(this.lang, "test_placeholder")}
                .value=${this._testText}
                @input=${(n) => this._testText = n.target.value}
              />
              <button
                class="btn-primary"
                ?disabled=${this._sendingTest || !e.online}
                @click=${this._sendTest}
              >
                ${o(this.lang, "send_test")}
              </button>
            </div>
          </div>

          <div class="stack">
            <div class="card stack">
              <div class="between">
                <h2>${o(this.lang, "firmware_title")}</h2>
                <span class="badge ${e.update_available ? "badge-warn" : "badge-ok"}">
                  ${e.version || "?"}
                  ${e.update_available && e.latest_version ? ` → ${e.latest_version}` : ""}
                </span>
              </div>
              ${e.breaking_warning ? l`<div class="banner banner-warn">${e.breaking_warning}</div>` : ""}
              <div class="row">
                ${e.update_available && e.ota_supported ? l`
                      <button
                        class="btn-primary"
                        ?disabled=${this._updatingFw || !e.online}
                        @click=${this._confirmFirmwareUpdate}
                      >
                        ${this._updatingFw ? o(this.lang, "firmware_installing") : o(this.lang, "firmware_install")}
                      </button>
                    ` : l`<span class="muted">
                      ${e.update_available ? "OTA-Datei nicht eindeutig – bitte im Web-UI aktualisieren." : o(this.lang, "up_to_date")}
                    </span>`}
              </div>
            </div>

            <div class="card stack">
              <div class="between">
                <h2>${o(this.lang, "security_title")}</h2>
                <span class="badge ${e.auth_enabled ? "badge-ok" : "badge-warn"}">
                  ${e.auth_enabled ? o(this.lang, "security_active") : o(this.lang, "security_inactive")}
                </span>
              </div>
              <div class="row">
                <button
                  ?disabled=${this._rotatingAuth || !e.online}
                  @click=${this._confirmRotateAuth}
                >
                  🔑 ${o(this.lang, "rotate_auth")}
                </button>
              </div>
            </div>
          </div>
        </div>

        <div class="card stack">
          <h2>${o(this.lang, "rotation_title")}</h2>
          ${e.apps.length === 0 ? l`<p class="muted">Aktuelle Rotation wird geladen oder über die Uhr abgerufen.</p>` : e.apps.map(
      (n) => {
        var d, c;
        return l`
                  <div class="app-row">
                    <div class="row">
                      <strong>${n.name}</strong>
                      ${n.type ? l`<span class="badge">${n.type}</span>` : ""}
                      ${(d = n.sources) != null && d.length ? l`<span class="badge badge-accent">
                            ${o(this.lang, "source_label")}: ${n.sources[0].name}
                          </span>` : ""}
                    </div>
                    ${(c = n.sources) != null && c.length ? l`<a class="btn" href=${n.sources[0].edit_url}>
                          ${o(this.lang, "inventory_open_editor")}
                        </a>` : ""}
                  </div>
                `;
      }
    )}
        </div>

        <div class="card stack">
          <div class="between">
            <h2>${o(this.lang, "logs_title")} (${this._logsTotal})</h2>
            <div class="row">
              <select
                aria-label="Log-Level"
                style="width:auto; min-width:140px;"
                .value=${this._logLevel}
                @change=${(n) => {
      this._logLevel = n.target.value, this._loadLogs();
    }}
              >
                <option value="">${o(this.lang, "logs_all_levels")}</option>
                <option value="error">Error</option>
                <option value="warning">Warning</option>
                <option value="info">Info</option>
              </select>
              <input
                type="search"
                style="width:220px;"
                placeholder=${o(this.lang, "logs_search")}
                .value=${this._logSearch}
                @input=${(n) => {
      this._logSearch = n.target.value, this._loadLogs();
    }}
              />
            </div>
          </div>

          ${this._logs.length === 0 ? l`<p class="muted">${o(this.lang, "logs_empty")}</p>` : l`
                <div class="log-list">
                  ${this._logs.map(
      (n) => l`
                      <div class="log-row ${n.level}">
                        <span class="muted">${n.timestamp.slice(11, 19)}</span>
                        <span
                          class="badge ${n.level === "error" ? "badge-err" : n.level === "warning" ? "badge-warn" : ""}"
                        >
                          ${n.level.toUpperCase()}
                        </span>
                        <code>${n.message}</code>
                      </div>
                    `
    )}
                </div>
                ${this._logs.length < this._logsTotal ? l`
                      <button
                        @click=${() => {
      this._logLimit += 50, this._loadLogs();
    }}
                      >
                        ${o(this.lang, "logs_load_more")}
                      </button>
                    ` : ""}
              `}
        </div>

        ${this.expertMode ? l`
              <details open>
                <summary>${o(this.lang, "expert_section")}</summary>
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
$.styles = [
  J,
  I`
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
k([
  u({ attribute: !1 })
], $.prototype, "hass", 2);
k([
  u({ type: String })
], $.prototype, "lang", 2);
k([
  u({ attribute: !1 })
], $.prototype, "clock", 2);
k([
  u({ type: Boolean })
], $.prototype, "expertMode", 2);
k([
  h()
], $.prototype, "_testText", 2);
k([
  h()
], $.prototype, "_sendingTest", 2);
k([
  h()
], $.prototype, "_updatingFw", 2);
k([
  h()
], $.prototype, "_rotatingAuth", 2);
k([
  h()
], $.prototype, "_logs", 2);
k([
  h()
], $.prototype, "_logsTotal", 2);
k([
  h()
], $.prototype, "_logLevel", 2);
k([
  h()
], $.prototype, "_logSearch", 2);
k([
  h()
], $.prototype, "_logLimit", 2);
$ = k([
  L("awtrix-clock-detail-view")
], $);
var ie = Object.defineProperty, se = Object.getOwnPropertyDescriptor, M = (e, t, i, s) => {
  for (var a = s > 1 ? void 0 : s ? se(t, i) : t, r = e.length - 1, n; r >= 0; r--)
    (n = e[r]) && (a = (s ? n(t, i, a) : n(a)) || a);
  return s && a && ie(t, i, a), a;
};
let P = class extends S {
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
    return l`
      <div class="stack">
        <div class="card banner-accent stack">
          <div class="between">
            <div>
              <h2>${o(this.lang, "phase2_content_title")}</h2>
              <p class="muted" style="margin-top:4px;">${o(this.lang, "phase2_content_desc")}</p>
            </div>
            <span class="badge badge-accent">${o(this.lang, "phase2_badge")}</span>
          </div>
        </div>

        <div class="between">
          <div>
            <h2>${o(this.lang, "inventory_title")} (${t.length})</h2>
            <p class="muted">${o(this.lang, "inventory_subtitle")}</p>
          </div>
          <div class="row">
            <input
              type="search"
              style="width:240px;"
              aria-label=${o(this.lang, "inventory_search")}
              placeholder=${o(this.lang, "inventory_search")}
              .value=${this._query}
              @input=${(i) => this._query = i.target.value}
            />
            <button ?disabled=${this._loading} @click=${() => void this._load(!0)}>
              ↻ ${o(this.lang, "inventory_rescan")}
            </button>
          </div>
        </div>

        ${this._hardcodedCount > 0 ? l`<div class="banner banner-warn">
              ⚠ ${o(this.lang, "inventory_hardcoded_banner")} (${this._hardcodedCount})
            </div>` : ""}

        ${t.length === 0 ? l`<div class="card"><p class="muted">${o(this.lang, "inventory_empty")}</p></div>` : l`
              <div class="grid-2">
                ${t.map(
      (i) => l`
                    <div class="card inv-card">
                      <div class="between">
                        <h3>${i.name}</h3>
                        <span class="badge ${i.enabled ? "badge-ok" : ""}">
                          ${i.enabled ? o(this.lang, "inventory_active") : o(this.lang, "inventory_disabled")}
                        </span>
                      </div>

                      <div class="chips">
                        ${i.target_clocks.map(
        (s) => l`<span class="badge badge-accent">${s}</span>`
      )}
                        ${i.pushed_apps.map(
        (s) => l`<span class="badge">App: ${s}</span>`
      )}
                        ${i.commands.filter((s) => s !== "apps/pushed").map((s) => l`<span class="badge">${s}</span>`)}
                        ${i.blueprint_name ? l`<span class="badge badge-accent">${i.blueprint_name}</span>` : ""}
                        ${i.hardcoded_prefixes.map(
        (s) => l`<span class="badge badge-warn">Fest kodiert: ${s}</span>`
      )}
                      </div>

                      <div class="between">
                        <span class="muted">
                          ${o(this.lang, "inventory_last_run")}:
                          ${i.last_triggered ? i.last_triggered.slice(0, 16).replace("T", " ") : o(this.lang, "inventory_never")}
                        </span>
                        <a class="btn" href=${i.edit_url}>
                          ${o(this.lang, "inventory_open_editor")} ↗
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
P.styles = [
  J,
  I`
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
M([
  u({ attribute: !1 })
], P.prototype, "hass", 2);
M([
  u({ type: String })
], P.prototype, "lang", 2);
M([
  h()
], P.prototype, "_items", 2);
M([
  h()
], P.prototype, "_hardcodedCount", 2);
M([
  h()
], P.prototype, "_loading", 2);
M([
  h()
], P.prototype, "_query", 2);
P = M([
  L("awtrix-inventory-view")
], P);
var ae = Object.defineProperty, re = Object.getOwnPropertyDescriptor, A = (e, t, i, s) => {
  for (var a = s > 1 ? void 0 : s ? re(t, i) : t, r = e.length - 1, n; r >= 0; r--)
    (n = e[r]) && (a = (s ? n(t, i, a) : n(a)) || a);
  return s && a && ae(t, i, a), a;
};
let w = class extends S {
  constructor() {
    super(...arguments), this.lang = "de", this.storage = { yaml_mirror: "", database: "", icons_dir: "" }, this._retention = 30, this._expertMode = !1, this._mqttHost = "", this._mqttPort = 1883, this._mqttUser = "", this._mqttPass = "", this._udpBroadcast = "192.168.99.255", this._dirty = !1, this._saving = !1;
  }
  updated(e) {
    e.has("options") && this.options && !this._dirty && (this._retention = this.options.log_retention_days, this._expertMode = this.options.expert_mode, this._mqttHost = this.options.mqtt_host, this._mqttPort = this.options.mqtt_port, this._mqttUser = this.options.mqtt_user, this._udpBroadcast = this.options.udp_broadcast);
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
        udp_broadcast: this._udpBroadcast
      }), this._dirty = !1, this._mqttPass = "", this.dispatchEvent(
        new CustomEvent("toast", {
          detail: { message: o(this.lang, "settings_saved") },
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
    return l`
      <div class="stack" style="max-width:760px;">
        <div>
          <h1>${o(this.lang, "settings_title")}</h1>
          <p class="muted">${o(this.lang, "settings_subtitle")}</p>
        </div>

        ${this._dirty ? l`<div class="banner banner-warn">${o(this.lang, "settings_unsaved")}</div>` : ""}

        <div class="card stack">
          <div class="field">
            <label for="set-ret">${o(this.lang, "settings_retention")}</label>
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
            <span class="muted">${o(this.lang, "settings_retention_help")}</span>
          </div>

          <label class="toggle-row">
            <div>
              <strong>${o(this.lang, "settings_expert")}</strong>
              <p class="muted">${o(this.lang, "settings_expert_help")}</p>
            </div>
            <input
              type="checkbox"
              aria-label=${o(this.lang, "settings_expert")}
              .checked=${this._expertMode}
              @change=${(t) => {
      this._expertMode = t.target.checked, this._markDirty();
    }}
            />
          </label>
        </div>

        <details>
          <summary>${o(this.lang, "settings_advanced")}</summary>
          <div class="stack" style="margin-top:14px;">
            <div class="field">
              <label for="set-mhost">${o(this.lang, "settings_mqtt_host")}</label>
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
              <label for="set-mport">${o(this.lang, "settings_mqtt_port")}</label>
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
              <label for="set-muser">${o(this.lang, "settings_mqtt_user")}</label>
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
              <label for="set-mpass">${o(this.lang, "settings_mqtt_pass")}</label>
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
              <label for="set-udp">${o(this.lang, "settings_udp")}</label>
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
              <strong>${o(this.lang, "settings_storage")}</strong>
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
            ${o(this.lang, "settings_save")}
          </button>
        </div>
      </div>
    `;
  }
};
w.styles = [
  J,
  I`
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
A([
  u({ attribute: !1 })
], w.prototype, "hass", 2);
A([
  u({ type: String })
], w.prototype, "lang", 2);
A([
  u({ attribute: !1 })
], w.prototype, "options", 2);
A([
  u({ attribute: !1 })
], w.prototype, "storage", 2);
A([
  h()
], w.prototype, "_retention", 2);
A([
  h()
], w.prototype, "_expertMode", 2);
A([
  h()
], w.prototype, "_mqttHost", 2);
A([
  h()
], w.prototype, "_mqttPort", 2);
A([
  h()
], w.prototype, "_mqttUser", 2);
A([
  h()
], w.prototype, "_mqttPass", 2);
A([
  h()
], w.prototype, "_udpBroadcast", 2);
A([
  h()
], w.prototype, "_dirty", 2);
A([
  h()
], w.prototype, "_saving", 2);
w = A([
  L("awtrix-settings-view")
], w);
var ne = Object.defineProperty, oe = Object.getOwnPropertyDescriptor, g = (e, t, i, s) => {
  for (var a = s > 1 ? void 0 : s ? oe(t, i) : t, r = e.length - 1, n; r >= 0; r--)
    (n = e[r]) && (a = (s ? n(t, i, a) : n(a)) || a);
  return s && a && ne(t, i, a), a;
};
let _ = class extends S {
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
            detail: { message: o(this.lang, "identifying") },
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
      o(this.lang, "wizard_step_connect"),
      o(this.lang, "wizard_step_room"),
      o(this.lang, "wizard_step_review"),
      o(this.lang, "wizard_step_done")
    ], t = (i = this._inspectData) != null && i.is_adoption ? o(this.lang, "wizard_adopt_title") : o(this.lang, "wizard_title");
    return l`
      <div class="card stack">
        <div class="between">
          <h2>${t}</h2>
          <button class="btn-ghost" @click=${this._close} aria-label=${o(this.lang, "close")}>
            ✕ ${o(this.lang, "close")}
          </button>
        </div>

        <div class="stepper" role="list">
          ${e.map(
      (r, n) => l`
              <span
                role="listitem"
                class="step-pill ${n === this._step ? "active" : n < this._step ? "done" : ""}"
              >
                ${r}
              </span>
            `
    )}
        </div>

        ${this._error ? l`<div class="banner banner-err">${this._error}</div>` : ""}

        ${this._step === 0 ? l`
              <div class="stack">
                <div class="field">
                  <label for="wiz-ip">${o(this.lang, "wizard_ip_label")}</label>
                  <input
                    id="wiz-ip"
                    type="text"
                    placeholder="192.168.99.157"
                    .value=${this._host}
                    @input=${(r) => this._host = r.target.value}
                  />
                </div>
                <details>
                  <summary>${o(this.lang, "settings_advanced")}</summary>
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
                    ${this._inspecting ? "…" : o(this.lang, "wizard_inspect_btn")}
                  </button>
                  <button @click=${this._close}>${o(this.lang, "cancel")}</button>
                </div>
              </div>
            ` : ""}

        ${this._step === 1 && this._inspectData ? l`
              <div class="stack">
                <div class="banner banner-accent between">
                  <div>
                    <strong>${String(this._inspectData.device.boardType || "AWTRIX NG")}</strong>
                    · NG ${String(this._inspectData.device.version || "?")} · UID
                    <code>${this._inspectData.uid}</code>
                  </div>
                  <button @click=${this._identify}>💡 ${o(this.lang, "identify")}</button>
                </div>

                <div class="field">
                  <label for="wiz-area">${o(this.lang, "wizard_room_label")}</label>
                  <select
                    id="wiz-area"
                    .value=${this._areaId}
                    @change=${async (r) => {
      this._areaId = r.target.value, await this._refreshSuggestion();
    }}
                  >
                    <option value="">–</option>
                    ${this.areas.map(
      (r) => l`<option value=${r.area_id}>${r.name}</option>`
    )}
                  </select>
                </div>

                <div class="field">
                  <label for="wiz-pos">${o(this.lang, "wizard_position_label")}</label>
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
                  <label for="wiz-name">${o(this.lang, "wizard_name_label")}</label>
                  <input
                    id="wiz-name"
                    type="text"
                    .value=${this._deviceName}
                    @input=${(r) => this._deviceName = r.target.value}
                  />
                </div>

                <div class="field">
                  <label for="wiz-prefix">${o(this.lang, "wizard_netname_label")}</label>
                  <input
                    id="wiz-prefix"
                    type="text"
                    .value=${this._mqttPrefix}
                    @input=${(r) => {
      const n = r.target.value;
      this._mqttPrefix = n, this._hostname = n;
    }}
                  />
                  <span class="muted">${o(this.lang, "wizard_netname_help")}</span>
                </div>

                ${(s = this._suggestion) != null && s.collision ? l`<div class="banner banner-warn">
                      ${o(this.lang, "wizard_collision_warn")}
                    </div>` : ""}

                <label class="checkbox-row">
                  <input
                    type="checkbox"
                    .checked=${this._enableAuth}
                    @change=${(r) => this._enableAuth = r.target.checked}
                  />
                  <span>${o(this.lang, "wizard_auth_label")}</span>
                </label>

                <div class="row">
                  <button @click=${() => this._step = 0}>${o(this.lang, "back")}</button>
                  <button
                    class="btn-primary"
                    ?disabled=${!this._mqttPrefix.trim() || !this._deviceName.trim()}
                    @click=${this._loadPlan}
                  >
                    ${o(this.lang, "next")}
                  </button>
                </div>
              </div>
            ` : ""}

        ${this._step === 2 && this._diff ? l`
              <div class="stack">
                <h3>${o(this.lang, "wizard_diff_title")}</h3>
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
      ([r, n]) => l`
                        <tr>
                          <td><code>${r}</code></td>
                          <td class="muted">${String(n.old ?? "–")}</td>
                          <td><strong>${String(n.new ?? "–")}</strong></td>
                        </tr>
                      `
    )}
                  </tbody>
                </table>

                ${this._diff.migration_warnings.length > 0 ? l`
                      <div class="banner banner-warn stack">
                        <strong>${o(this.lang, "wizard_migration_warn")}</strong>
                        ${this._diff.migration_warnings.map(
      (r) => l`
                            <div class="between">
                              <span>${r.name} (<code>${r.old_prefix}</code>)</span>
                              <a class="btn" href=${r.edit_url}>${o(this.lang, "inventory_open_editor")}</a>
                            </div>
                          `
    )}
                      </div>
                    ` : ""}

                <div class="row">
                  <button @click=${() => this._step = 1} ?disabled=${this._applying}>
                    ${o(this.lang, "back")}
                  </button>
                  <button class="btn-primary" ?disabled=${this._applying} @click=${this._apply}>
                    ${this._applying ? o(this.lang, "wizard_applying") : o(this.lang, "wizard_apply_btn")}
                  </button>
                </div>
              </div>
            ` : ""}

        ${this._step === 3 && this._applyResult ? l`
              <div class="stack">
                ${this._applyResult.ok ? l`
                      <div class="banner banner-accent">
                        <strong>✓ ${o(this.lang, "wizard_success")}</strong>
                        ${(a = this._applyResult.cleaned_mqtt_entities) != null && a.length ? l`<p class="muted" style="margin-top:6px;">
                              Bereinigte Alt-Einträge:
                              ${this._applyResult.cleaned_mqtt_entities.join(", ")}
                            </p>` : ""}
                      </div>
                    ` : l`
                      <div class="banner banner-err">
                        <strong>${this._applyResult.error || "Fehler"}</strong>
                        ${this._applyResult.rolled_back ? l`<p style="margin-top:6px;">
                              ${o(this.lang, "wizard_rollback")}
                            </p>` : ""}
                      </div>
                    `}
                <div class="row">
                  <button class="btn-primary" @click=${this._close}>
                    ${o(this.lang, "close")}
                  </button>
                </div>
              </div>
            ` : ""}
      </div>
    `;
  }
};
_.styles = [
  J,
  I`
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
g([
  u({ attribute: !1 })
], _.prototype, "hass", 2);
g([
  u({ type: String })
], _.prototype, "lang", 2);
g([
  u({ attribute: !1 })
], _.prototype, "areas", 2);
g([
  u({ attribute: !1 })
], _.prototype, "initialClock", 2);
g([
  h()
], _.prototype, "_step", 2);
g([
  h()
], _.prototype, "_host", 2);
g([
  h()
], _.prototype, "_port", 2);
g([
  h()
], _.prototype, "_currentAuthUser", 2);
g([
  h()
], _.prototype, "_currentAuthPass", 2);
g([
  h()
], _.prototype, "_inspecting", 2);
g([
  h()
], _.prototype, "_inspectData", 2);
g([
  h()
], _.prototype, "_areaId", 2);
g([
  h()
], _.prototype, "_position", 2);
g([
  h()
], _.prototype, "_roomCode", 2);
g([
  h()
], _.prototype, "_deviceName", 2);
g([
  h()
], _.prototype, "_hostname", 2);
g([
  h()
], _.prototype, "_mqttPrefix", 2);
g([
  h()
], _.prototype, "_enableAuth", 2);
g([
  h()
], _.prototype, "_suggestion", 2);
g([
  h()
], _.prototype, "_diff", 2);
g([
  h()
], _.prototype, "_applying", 2);
g([
  h()
], _.prototype, "_applyResult", 2);
g([
  h()
], _.prototype, "_error", 2);
_ = g([
  L("awtrix-wizard-view")
], _);
var le = Object.defineProperty, de = Object.getOwnPropertyDescriptor, z = (e, t, i, s) => {
  for (var a = s > 1 ? void 0 : s ? de(t, i) : t, r = e.length - 1, n; r >= 0; r--)
    (n = e[r]) && (a = (s ? n(t, i, a) : n(a)) || a);
  return s && a && le(t, i, a), a;
};
let x = class extends S {
  constructor() {
    super(...arguments), this.narrow = !1, this._tab = "clocks", this._fleet = null, this._loading = !0, this._scanning = !1, this._selectedClockUid = null, this._wizardOpen = !1, this._wizardClock = null, this._toast = null, this._confirm = null, this._initialized = !1;
  }
  get _lang() {
    var e;
    return Jt((e = this.hass) == null ? void 0 : e.language);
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
        this._fleet = await this.hass.callWS({ type: "awtrix_fleet/fleet/get" });
      } catch (e) {
        this._showToast(e instanceof Error ? e.message : String(e), !0);
      } finally {
        this._loading = !1;
      }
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
      }), this._showToast(`💡 ${e.device_name || e.hostname}: ${o(this._lang, "identifying")}`);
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
      return l`<div class="card"><p class="muted">Lade AWTRIX Fleet …</p></div>`;
    if (this._wizardOpen)
      return l`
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
        return l`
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
    return l`
      <div class="stack">
        <div class="between">
          <div>
            <h1>${o(this._lang, "nav_clocks")}</h1>
            <p class="muted">
              ${this._fleet.clocks.length} verwaltet
              ${this._fleet.inbox.length > 0 ? ` · ${this._fleet.inbox.length} neu entdeckt` : ""}
            </p>
          </div>
          <div class="row">
            <button ?disabled=${this._scanning} @click=${this._scanNetwork}>
              🔍 ${this._scanning ? o(this._lang, "scanning") : o(this._lang, "scan_network")}
            </button>
            <button
              class="btn-primary"
              @click=${() => {
      this._wizardClock = null, this._wizardOpen = !0;
    }}
            >
              + ${o(this._lang, "add_clock_manual")}
            </button>
          </div>
        </div>

        ${this._fleet.inbox.length > 0 ? l`
              <div class="banner banner-accent stack">
                <div>
                  <h2>${o(this._lang, "inbox_title")} (${this._fleet.inbox.length})</h2>
                  <p class="muted">${o(this._lang, "inbox_subtitle")}</p>
                </div>
                ${this._fleet.inbox.map(
      (e) => l`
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
                      <button
                        class="btn-primary"
                        @click=${() => {
        this._wizardClock = e, this._wizardOpen = !0;
      }}
                      >
                        ${e.mqtt_prefix ? o(this._lang, "adopt_btn") : o(this._lang, "setup_btn")}
                      </button>
                    </div>
                  `
    )}
              </div>
            ` : ""}

        ${this._fleet.clocks.length === 0 ? l`
              <div class="card stack">
                <h2>${o(this._lang, "empty_title")}</h2>
                <p class="muted">${o(this._lang, "empty_desc")}</p>
                <div class="stack" style="gap:8px;">
                  <p>${o(this._lang, "empty_step1")}</p>
                  <p>${o(this._lang, "empty_step2")}</p>
                  <p>${o(this._lang, "empty_step3")}</p>
                </div>
                <div class="row">
                  <a
                    class="btn"
                    href="https://blueforcer.github.io/awtrix-ng/getting-started/flashing/"
                    target="_blank"
                    rel="noopener"
                  >
                    ${o(this._lang, "open_flasher")} ↗
                  </a>
                  <button class="btn-primary" @click=${this._scanNetwork}>
                    🔍 ${o(this._lang, "scan_network")}
                  </button>
                </div>
              </div>
            ` : l`
              <div class="grid-2">
                ${this._fleet.clocks.map(
      (e) => {
        var t, i;
        return l`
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
                          ${e.online ? o(this._lang, "online") : o(this._lang, "offline")}
                        </span>
                      </div>

                      <awtrix-pixel-preview
                        .width=${((t = e.display_size) == null ? void 0 : t[0]) ?? 32}
                        .height=${((i = e.display_size) == null ? void 0 : i[1]) ?? 8}
                        .online=${e.online}
                        .text=${e.active_app || "Time"}
                        .label=${e.active_app || ""}
                      ></awtrix-pixel-preview>

                      <div class="row">
                        <span class="badge ${e.update_available ? "badge-warn" : "badge-ok"}">
                          NG ${e.version || "?"}
                          ${e.update_available ? ` · ${o(this._lang, "update_available")}` : ""}
                        </span>
                        ${e.auth_enabled ? l`<span class="badge badge-ok">🔒 Auth</span>` : ""}
                        ${e.active_app_sources.length > 0 ? l`<span class="badge badge-accent">
                              ${o(this._lang, "source_label")}: ${e.active_app_sources[0].name}
                            </span>` : ""}
                      </div>

                      <div class="between">
                        <button @click=${() => void this._identifyClock(e)}>
                          💡 ${o(this._lang, "identify")}
                        </button>
                        <button
                          class="btn-primary"
                          @click=${() => this._selectedClockUid = e.uid}
                        >
                          ${o(this._lang, "details")} →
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
  _renderPlaceholder(e, t) {
    return l`
      <div class="card stack" style="max-width:720px;">
        <div class="between">
          <h1>${o(this._lang, e)}</h1>
          <span class="badge badge-accent">${o(this._lang, "phase2_badge")}</span>
        </div>
        <p class="muted">${o(this._lang, t)}</p>
      </div>
    `;
  }
  render() {
    const e = [
      { id: "clocks", label: o(this._lang, "nav_clocks") },
      { id: "content", label: o(this._lang, "nav_content") },
      { id: "notifications", label: o(this._lang, "nav_notifications") },
      { id: "schedule", label: o(this._lang, "nav_schedule") },
      { id: "icons", label: o(this._lang, "nav_icons") },
      { id: "settings", label: o(this._lang, "nav_settings") }
    ];
    return l`
      <div
        class="shell"
        @toast=${(t) => this._showToast(t.detail.message, !!t.detail.isError)}
        @request-confirm=${(t) => this._confirm = t.detail}
        @refresh-fleet=${() => void this._loadFleet()}
      >
        <header>
          <div class="brand">
            <div class="brand-icon" aria-hidden="true">
              <span></span><span></span><span></span><span></span>
              <span></span><span></span><span></span><span></span>
            </div>
            <span>${o(this._lang, "brand")}</span>
          </div>
          <nav aria-label="AWTRIX Fleet Navigation">
            ${e.map(
      (t) => l`
                <button
                  class="nav-btn ${this._tab === t.id ? "active" : ""}"
                  aria-current=${this._tab === t.id ? "page" : "false"}
                  @click=${() => {
        this._tab = t.id, t.id !== "clocks" && (this._selectedClockUid = null, this._wizardOpen = !1);
      }}
                >
                  ${t.label}
                </button>
              `
    )}
          </nav>
        </header>

        <main>
          ${this._loading && !this._fleet ? l`<div class="card"><p class="muted">Lade …</p></div>` : this._tab === "clocks" ? this._renderClocksTab() : this._tab === "content" ? l`<awtrix-inventory-view .hass=${this.hass} .lang=${this._lang}></awtrix-inventory-view>` : this._tab === "notifications" ? this._renderPlaceholder("phase2_notif_title", "phase2_notif_desc") : this._tab === "schedule" ? this._renderPlaceholder("phase2_schedule_title", "phase2_schedule_desc") : this._tab === "icons" ? this._renderPlaceholder("phase2_icons_title", "phase2_icons_desc") : this._fleet ? l`
                            <awtrix-settings-view
                              .hass=${this.hass}
                              .lang=${this._lang}
                              .options=${this._fleet.options}
                              .storage=${this._fleet.storage}
                            ></awtrix-settings-view>
                          ` : ""}
        </main>

        ${this._toast ? l`<div class="toast ${this._toast.isError ? "error" : ""}" role="status">
              ${this._toast.message}
            </div>` : ""}

        ${this._confirm ? l`
              <div class="modal-backdrop" role="dialog" aria-modal="true">
                <div class="card modal-card stack">
                  <h2>${o(this._lang, "confirm_title")}</h2>
                  <p style="white-space:pre-line;">${this._confirm.message}</p>
                  <div class="row" style="justify-content:flex-end;">
                    <button @click=${() => this._confirm = null}>
                      ${o(this._lang, "confirm_cancel")}
                    </button>
                    <button
                      class="btn-primary"
                      @click=${() => {
      var i;
      const t = (i = this._confirm) == null ? void 0 : i.onConfirm;
      this._confirm = null, t == null || t();
    }}
                    >
                      ${o(this._lang, "confirm_ok")}
                    </button>
                  </div>
                </div>
              </div>
            ` : ""}
      </div>
    `;
  }
};
x.styles = [
  J,
  I`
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
z([
  u({ attribute: !1 })
], x.prototype, "hass", 2);
z([
  u({ type: Boolean })
], x.prototype, "narrow", 2);
z([
  h()
], x.prototype, "_tab", 2);
z([
  h()
], x.prototype, "_fleet", 2);
z([
  h()
], x.prototype, "_loading", 2);
z([
  h()
], x.prototype, "_scanning", 2);
z([
  h()
], x.prototype, "_selectedClockUid", 2);
z([
  h()
], x.prototype, "_wizardOpen", 2);
z([
  h()
], x.prototype, "_wizardClock", 2);
z([
  h()
], x.prototype, "_toast", 2);
z([
  h()
], x.prototype, "_confirm", 2);
x = z([
  L("awtrix-fleet-panel")
], x);
export {
  x as AwtrixFleetPanel
};
