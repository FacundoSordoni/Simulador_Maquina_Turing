/*
 * Simulador de máquinas de Turing con la notación de la cátedra.
 * Las máquinas se arman como grafos: cada caja ejecuta una máquina
 * (básica o definida por el usuario) y las flechas, etiquetadas con
 * símbolos, deciden cuál sigue según lo que lee el cabezal al terminar.
 */

const BL = "_",
  show = (s) => (s === BL ? "□" : s),
  $ = (id) => document.getElementById(id),
  svg = $("cv");
const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
function mk(nodes, edges, start) {
  return {
    start,
    seq: 100,
    nodes: nodes.map(([id, spec, x, y]) => ({ id, spec, x, y })),
    edges: edges.map(([from, to, syms, neg], i) => ({
      id: "e" + i,
      from,
      to,
      syms: syms || [],
      neg: !!neg,
    })),
  };
}
const DEF = {
  Mformat: mk(
    [
      ["n1", "D", 70, 90],
      ["n2", "D", 200, 90],
      ["n3", "D", 330, 90],
      ["n4", "D", 460, 90],
      ["vo", "I^_", 460, 230],
      ["ok", "M^#", 600, 230],
      ["vm", "I^_", 200, 330],
      ["mal", "M^*", 340, 330],
    ],
    [
      ["n1", "n2", ["a"]],
      ["n1", "vm", ["a"], 1],
      ["n2", "n2", ["a"]],
      ["n2", "n3", ["b"]],
      ["n2", "vm", ["a", "b"], 1],
      ["n3", "n3", ["b"]],
      ["n3", "n4", ["a"]],
      ["n3", "vm", ["a", "b"], 1],
      ["n4", "n4", ["a"]],
      ["n4", "vo", [BL]],
      ["n4", "vm", ["a", BL], 1],
      ["vo", "ok"],
      ["vm", "mal"],
    ],
    "n1",
  ),
  Mnegada: mk(
    [
      ["f", "Mformat", 110, 200],
      ["ac", "M^#", 330, 120],
      ["re", "M^*", 330, 280],
    ],
    [
      ["f", "ac", ["*"]],
      ["f", "re", ["#"]],
    ],
    "f",
  ),
};
let M = JSON.parse(JSON.stringify(DEF)),
  curN = "Mformat",
  tool = "move",
  sel = null,
  drag = null,
  sims = [],
  cur = 0,
  timer = null;
$("alpha").value = "a b * #";
$("words").value = "aabbaa\nabba\naabbbaaa\nab\nba\naab\nε";
try {
  const s = JSON.parse(localStorage.getItem("turingCatedra") || "null");
  if (s && s.M && Object.keys(s.M).length) {
    M = s.M;
    curN = Object.keys(M)[0];
    $("alpha").value = s.alpha || $("alpha").value;
    $("words").value = s.words || $("words").value;
    if (s.conv) $("conv").value = s.conv;
  }
} catch (e) {}
const save = () => {
  try {
    localStorage.setItem(
      "turingCatedra",
      JSON.stringify({
        M,
        alpha: $("alpha").value,
        words: $("words").value,
        conv: $("conv").value,
      }),
    );
  } catch (e) {}
};
const C = () => M[curN],
  getN = (id) => C().nodes.find((n) => n.id === id),
  syms = () =>
    [
      ...new Set(
        $("alpha")
          .value.split(/\s+/)
          .filter((s) => s.length === 1),
      ),
    ].concat([BL]);
const nw = (n) => Math.max(54, n.spec.replace(/\^/g, "").length * 10 + 26);
const specH = (s) =>
  s
    .split(/\s+/)
    .map((t) => {
      const m = t.match(/^([DIM])\^(.)$/);
      return m
        ? esc(m[1]) +
            `<tspan dy="-7" font-size="12">${esc(show(m[2]))}</tspan><tspan dy="7"> </tspan>`
        : esc(t) + " ";
    })
    .join("");
const lbl = (e) =>
  !e.syms.length
    ? ""
    : (e.neg ? "¬" : "") +
      (e.neg && e.syms.length > 1
        ? "{" + e.syms.map(show).join(",")
        : e.syms.map(show).join(",")) +
      (e.neg && e.syms.length > 1 ? "}" : "");
// Punto donde una flecha toca el borde de una caja
function clip(n, tx, ty) {
  const dx = tx - n.x,
    dy = ty - n.y,
    s = Math.min(
      nw(n) / 2 / Math.abs(dx || 1e-9),
      19 / Math.abs(dy || 1e-9),
      1,
    );
  return [n.x + dx * s, n.y + dy * s];
}
// Geometría de una flecha: curva automática para esquivar cajas, o manual si el usuario la ajustó
function geom(e) {
  const a = getN(e.from),
    b = getN(e.to);
  if (a === b) {
    const x = a.x,
      y = a.y - 19;
    return {
      d: `M${x - 14},${y} C${x - 34},${y - 50} ${x + 34},${y - 50} ${x + 14},${y}`,
      lx: x,
      ly: y - 44,
    };
  }
  const rev = C().edges.some((o) => o.from === e.to && o.to === e.from),
    mx = (a.x + b.x) / 2,
    my = (a.y + b.y) / 2,
    dx = b.x - a.x,
    dy = b.y - a.y,
    L = Math.hypot(dx, dy) || 1,
    nx = -dy / L,
    ny = dx / L;
  const mkc = (bd) => [mx + nx * 2 * bd, my + ny * 2 * bd],
    blocked = (bd) => {
      const [cx, cy] = mkc(bd),
        p = clip(a, cx, cy),
        q = clip(b, cx, cy);
      for (let t = 0.1; t < 0.95; t += 0.05) {
        const x =
            (1 - t) * (1 - t) * p[0] + 2 * t * (1 - t) * cx + t * t * q[0],
          y = (1 - t) * (1 - t) * p[1] + 2 * t * (1 - t) * cy + t * t * q[1];
        if (
          C().nodes.some(
            (n) =>
              n !== a &&
              n !== b &&
              Math.abs(x - n.x) < nw(n) / 2 + 8 &&
              Math.abs(y - n.y) < 27,
          )
        )
          return true;
      }
      return false;
    };
  let bend = e.bend;
  if (bend === undefined) {
    const c = rev ? [24, 50, 80, 110, 140] : [0, 50, 80, 110, 140];
    bend = c.find((v) => !blocked(v)) ?? c[c.length - 1];
  }
  const [cx, cy] = mkc(bend),
    p = clip(a, cx, cy),
    q = clip(b, cx, cy);
  return {
    d: `M${p[0]},${p[1]} Q${cx},${cy} ${q[0]},${q[1]}`,
    lx: 0.25 * p[0] + 0.5 * cx + 0.25 * q[0],
    ly: 0.25 * p[1] + 0.5 * cy + 0.25 * q[1] - 8,
    hx: 0.25 * p[0] + 0.5 * cx + 0.25 * q[0],
    hy: 0.25 * p[1] + 0.5 * cy + 0.25 * q[1],
    mx,
    my,
    nx,
    ny,
  };
}
// Dibuja cajas y flechas en el lienzo SVG
function draw() {
  const m = C();
  let h =
    '<defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" style="fill:var(--mut)"/></marker><marker id="as" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" style="fill:var(--acc)"/></marker></defs>';
  for (const e of m.edges) {
    const g = geom(e),
      s = sel && sel.t === "e" && sel.id === e.id;
    h += `<g class="${s ? "se" : ""}"><path d="${g.d}" stroke="transparent" stroke-width="18" fill="none" data-e="${e.id}" style="cursor:pointer"/><path class="ep" d="${g.d}" marker-end="url(#${s ? "as" : "ah"})"/><text class="el" x="${g.lx}" y="${g.ly}">${esc(lbl(e))}</text>${s && g.hx !== undefined ? `<circle data-h="${e.id}" cx="${g.hx}" cy="${g.hy}" r="7" style="fill:var(--acc);cursor:grab"/>` : ""}</g>`;
  }
  for (const n of m.nodes) {
    const w = nw(n),
      s = sel && sel.t === "n" && sel.id === n.id;
    if (m.start === n.id)
      h += `<path class="ep" d="M${n.x - w / 2 - 34},${n.y} L${n.x - w / 2},${n.y}" marker-end="url(#ah)"/>`;
    h += `<g class="${s ? "sl" : ""}" data-n="${n.id}" style="cursor:move"><rect class="nb" x="${n.x - w / 2}" y="${n.y - 19}" width="${w}" height="38" rx="8"/><text class="nt" x="${n.x}" y="${n.y}">${specH(n.spec)}</text></g>`;
  }
  if (drag && drag.k === "edge") {
    const a = getN(drag.from);
    h += `<path class="ep" stroke-dasharray="5" d="M${a.x},${a.y} L${drag.x},${drag.y}"/>`;
  }
  svg.innerHTML = h;
}
// Paleta de máquinas básicas (D, I, N, M^z, D^z, I^z) y máquinas propias
function pal() {
  const m = ["D", "I", "N", "M^z", "D^z", "I^z"],
    zv = $("z") ? $("z").value : "#";
  $("pal").innerHTML =
    "<b>Añadir caja:</b> " +
    m.map((s) => `<button class="pal" data-s="${s}">${s}</button>`).join("") +
    ' z = <input id="z" size="1" maxlength="1" value="' +
    esc(zv) +
    '"> ' +
    Object.keys(M)
      .filter((k) => k !== curN)
      .map((k) => `<button class="pal" data-s="${esc(k)}">${esc(k)}</button>`)
      .join("");
  $("pal")
    .querySelectorAll("button")
    .forEach(
      (b) =>
        (b.onclick = () => {
          let s = b.dataset.s;
          if (s.includes("^z")) {
            let z = $("z").value || BL;
            s = s.replace("z", z);
          }
          const m = C(),
            k = m.nodes.length,
            id = "n" + ++m.seq;
          m.nodes.push({
            id,
            spec: s,
            x: 80 + (k % 6) * 120,
            y: 70 + Math.floor(k / 6) * 90,
          });
          if (!m.start) m.start = id;
          sel = { t: "n", id };
          all();
        }),
    );
}
function tabs() {
  $("tabs").innerHTML =
    Object.keys(M)
      .map(
        (k) =>
          `<button class="${k === curN ? "" : "sec"}" data-k="${esc(k)}">${esc(k)}</button>`,
      )
      .join("") + '<button class="sec" id="nm">＋ Nueva máquina</button>';
  $("tabs")
    .querySelectorAll("[data-k]")
    .forEach(
      (b) =>
        (b.onclick = () => {
          curN = b.dataset.k;
          sel = null;
          all();
        }),
    );
  $("nm").onclick = () => {
    let i = 1;
    while (M["M" + i]) i++;
    M["M" + i] = { start: null, seq: 100, nodes: [], edges: [] };
    curN = "M" + i;
    sel = null;
    all();
  };
  $("mname").value = curN;
  $("tMove").className = tool === "move" ? "on" : "sec";
  $("tArrow").className = tool === "arrow" ? "on" : "sec";
}
// Panel de propiedades de la caja o flecha seleccionada
function props() {
  const p = $("props");
  p.innerHTML = "";
  const m = C();
  if (!sel) {
    p.innerHTML =
      '<span class="hint">Seleccioná una caja o una flecha para editarla. La flecha que entra desde la izquierda marca la caja inicial.</span>';
    return;
  }
  if (sel.t === "n") {
    const n = getN(sel.id);
    p.innerHTML = `Caja: <input id="spec" size="12" list="dl" value="${esc(n.spec)}"><datalist id="dl">${[
      "D",
      "I",
      "N",
    ]
      .concat(Object.keys(M).filter((k) => k !== curN))
      .map((s) => `<option value="${esc(s)}">`)
      .join(
        "",
      )}</datalist><button class="sec" id="mst">Marcar como inicial</button><button class="del" id="dl2">Borrar</button><span class="hint">Podés poner varias seguidas separadas por un espacio, ej: D^a M^a I^_ (usá _ para □)</span>`;
    $("spec").oninput = (e) => {
      n.spec = e.target.value.trim().replace(/\s+/g, " ") || "N";
      draw();
      save();
    };
    $("mst").onclick = () => {
      m.start = n.id;
      all();
    };
    $("dl2").onclick = delSel;
  } else {
    const e = m.edges.find((x) => x.id === sel.id);
    p.innerHTML =
      '<span>Lee:</span><span class="chips">' +
      syms()
        .map(
          (s) =>
            `<button class="${e.syms.includes(s) ? "on" : "sec"}" data-s="${esc(s)}">${esc(show(s))}</button>`,
        )
        .join("") +
      `</span><label><input type="checkbox" id="ng" ${e.neg ? "checked" : ""}> ¬ (cualquiera menos los elegidos)</label><button class="sec" id="auto">Curva automática</button><button class="del" id="dl2">Borrar</button><span class="hint">Sin elegir ninguno = cualquier símbolo. Arrastrá el punto azul para curvar la flecha.</span>`;
    p.querySelectorAll("[data-s]").forEach(
      (b) =>
        (b.onclick = () => {
          const s = b.dataset.s;
          e.syms = e.syms.includes(s)
            ? e.syms.filter((x) => x !== s)
            : e.syms.concat(s);
          props();
          draw();
          save();
        }),
    );
    $("ng").onchange = (ev) => {
      e.neg = ev.target.checked;
      draw();
      save();
    };
    $("auto").onclick = () => {
      delete e.bend;
      draw();
      save();
    };
    $("dl2").onclick = delSel;
  }
}
function delSel() {
  if (!sel) return;
  const m = C();
  if (sel.t === "n") {
    m.nodes = m.nodes.filter((n) => n.id !== sel.id);
    m.edges = m.edges.filter((e) => e.from !== sel.id && e.to !== sel.id);
    if (m.start === sel.id) m.start = m.nodes[0]?.id || null;
  } else m.edges = m.edges.filter((e) => e.id !== sel.id);
  sel = null;
  all();
}
function all() {
  tabs();
  pal();
  props();
  draw();
  save();
}
const pt = (e) => {
  const r = svg.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
};
const hit = (p) =>
  C().nodes.find(
    (n) => Math.abs(p.x - n.x) <= nw(n) / 2 && Math.abs(p.y - n.y) <= 19,
  );
svg.addEventListener("pointerdown", (e) => {
  const p = pt(e),
    h = hit(p),
    ee = e.target.closest("[data-e]"),
    hd = e.target.closest("[data-h]");
  if (hd) {
    sel = { t: "e", id: hd.dataset.h };
    drag = { k: "bend", id: hd.dataset.h };
    svg.setPointerCapture(e.pointerId);
  } else if (h) {
    sel = { t: "n", id: h.id };
    drag =
      tool === "arrow" || e.shiftKey
        ? { k: "edge", from: h.id, x: p.x, y: p.y }
        : { k: "node", id: h.id, dx: p.x - h.x, dy: p.y - h.y };
    svg.setPointerCapture(e.pointerId);
  } else if (ee) sel = { t: "e", id: ee.dataset.e };
  else sel = null;
  props();
  draw();
});
svg.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const p = pt(e);
  if (drag.k === "node") {
    const n = getN(drag.id);
    n.x = Math.max(40, p.x - drag.dx);
    n.y = Math.max(30, p.y - drag.dy);
  } else if (drag.k === "bend") {
    const e2 = C().edges.find((x) => x.id === drag.id),
      g = geom(e2);
    e2.bend = Math.round((p.x - g.mx) * g.nx + (p.y - g.my) * g.ny);
  } else {
    drag.x = p.x;
    drag.y = p.y;
  }
  draw();
});
svg.addEventListener("pointerup", (e) => {
  if (!drag) return;
  const d = drag;
  drag = null;
  if (d.k === "edge") {
    const t = hit(pt(e));
    if (t) {
      const m = C();
      let ed = m.edges.find((x) => x.from === d.from && x.to === t.id);
      if (!ed) {
        ed = {
          id: "e" + ++m.seq,
          from: d.from,
          to: t.id,
          syms: [],
          neg: false,
        };
        m.edges.push(ed);
      }
      sel = { t: "e", id: ed.id };
    }
  }
  props();
  draw();
  save();
});
let lastP = null;
svg.addEventListener("pointermove", (e) => {
  lastP = pt(e);
});
svg.addEventListener("pointerleave", () => {
  lastP = null;
});
// Edición del texto de una caja directamente sobre el lienzo
function editBox(n) {
  const o = $("ied");
  if (o) o.remove();
  const w = Math.max(nw(n), 140),
    i = document.createElement("input");
  i.id = "ied";
  i.value = n.spec;
  i.style.cssText = `position:absolute;left:${n.x - w / 2}px;top:${n.y - 19}px;width:${w}px;height:38px;text-align:center;z-index:5;font-size:16px`;
  $("cvw").appendChild(i);
  i.focus();
  i.select();
  const fin = (ok) => {
    if (!i.isConnected) return;
    if (ok) n.spec = i.value.trim().replace(/\s+/g, " ") || "N";
    i.remove();
    all();
  };
  i.onkeydown = (e) => {
    e.stopPropagation();
    if (e.key === "Enter") fin(true);
    else if (e.key === "Escape") fin(false);
  };
  i.onblur = () => fin(true);
}
// Agrega una caja nueva (atajo: N o Alt+N)
function addBox() {
  const m = C(),
    k = m.nodes.length,
    id = "n" + ++m.seq,
    p = lastP || { x: 80 + (k % 6) * 120, y: 70 + Math.floor(k / 6) * 90 };
  m.nodes.push({ id, spec: "N", x: Math.max(40, p.x), y: Math.max(30, p.y) });
  if (!m.start) m.start = id;
  sel = { t: "n", id };
  all();
  editBox(getN(id));
}
svg.addEventListener("dblclick", (e) => {
  const h = hit(pt(e));
  if (h) editBox(h);
});
document.addEventListener("keydown", (e) => {
  if (
    (e.ctrlKey || e.metaKey || e.altKey) &&
    e.code === "KeyN" &&
    !e.shiftKey
  ) {
    e.preventDefault();
    if (document.activeElement.id !== "ied") addBox();
    return;
  }
  if (
    /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey
  )
    return;
  if (e.key === "Delete" || e.key === "Backspace") {
    e.preventDefault();
    delSel();
  } else if (e.key === "n" || e.key === "N") {
    e.preventDefault();
    addBox();
  } else if (e.key === "Enter" && sel && sel.t === "n") {
    e.preventDefault();
    editBox(getN(sel.id));
  }
});
$("tabs").closest("section").id = "ed";
$("tFull").onclick = () => {
  try {
    (document.fullscreenElement
      ? document.exitFullscreen()
      : $("ed").requestFullscreen()
    ).catch(() => {});
  } catch (e) {}
};
$("tMove").onclick = () => {
  tool = "move";
  tabs();
};
$("tArrow").onclick = () => {
  tool = "arrow";
  tabs();
};
$("alpha").oninput = () => {
  props();
  save();
};
$("words").oninput = save;
$("mname").onchange = (e) => {
  const v = e.target.value.trim();
  if (!/^\w+$/.test(v) || (M[v] && v !== curN)) {
    e.target.value = curN;
    return;
  }
  if (v === curN) return;
  const o = {};
  for (const k in M) o[k === curN ? v : k] = M[k];
  for (const k in o)
    o[k].nodes.forEach((n) => {
      if (n.spec === curN) n.spec = v;
    });
  M = o;
  curN = v;
  all();
};
$("mdel").onclick = () => {
  if (Object.keys(M).length < 2) return;
  delete M[curN];
  curN = Object.keys(M)[0];
  sel = null;
  all();
};
// Valida las máquinas dibujadas y las convierte a una forma ejecutable
function compile() {
  const ms = {},
    errs = [];
  const ok1 = (s) => /^(D|I|N|[DIM]\^.)$/.test(s) || M[s],
    ok = (s) => s.split(/\s+/).every(ok1);
  for (const k in M) {
    const m = M[k],
      nodes = {};
    m.nodes.forEach((n) => {
      nodes[n.id] = n.spec.split(/\s+/);
      if (!ok(n.spec))
        errs.push(`Máquina ${k}: «${n.spec}» no es una máquina conocida`);
    });
    if (!m.start) errs.push(`Máquina ${k}: no tiene caja inicial`);
    ms[k] = {
      start: m.start,
      nodes,
      edges: m.edges.map((e) => ({
        from: e.from,
        to: e.to,
        ok: (s) => !e.syms.length || e.syms.includes(s) !== e.neg,
      })),
    };
  }
  return { ms, errs };
}
// Ejecuta una máquina sobre una palabra y registra cada paso de la cinta
function simulate(ms, name, word) {
  const S = { t: {}, head: 0, snaps: [], steps: 0, k0: 1, k1: 0 };
  for (let i = 0; i < word.length; i++) S.t[i + 1] = word[i];
  const rd = () => S.t[S.head] ?? BL;
  const snap = (lab) => {
    let lo = Math.min(-1, S.head, S.k0),
      hi = Math.max(word.length + 2, S.head, S.k1);
    if (hi - lo > 120) {
      lo = Math.max(lo, S.head - 60);
      hi = Math.min(hi, S.head + 60);
    }
    const cells = [];
    for (let i = lo; i <= hi; i++) cells.push(S.t[i] ?? BL);
    S.snaps.push({ cells, lo, head: S.head, lab });
  };
  const step = (lab) => {
    if (++S.steps > 5000)
      throw new Error(
        "Más de 5000 pasos: probablemente hay un bucle infinito (última caja: " +
          lab +
          ").",
      );
    snap(lab);
  };
  snap("Inicio: cabezal sobre el primer □ a la izquierda");
  function prim(sp, lab) {
    if (sp === "N") {
      step(lab);
      return;
    }
    if (sp === "D") {
      S.head++;
      step(lab);
      return;
    }
    if (sp === "I") {
      S.head--;
      step(lab);
      return;
    }
    const m = sp.match(/^([DIM])\^(.)$/);
    if (m[1] === "M") {
      S.t[S.head] = m[2];
      S.k0 = Math.min(S.k0, S.head);
      S.k1 = Math.max(S.k1, S.head);
      step(lab);
      return;
    }
    const dir = m[1] === "D" ? 1 : -1;
    do {
      S.head += dir;
      step(lab);
    } while (rd() !== m[2]);
  }
  function exec(mn, path, dep) {
    if (dep > 30) throw new Error("Recursión demasiado profunda.");
    const d = ms[mn];
    let n = d.start;
    for (;;) {
      for (const sp of d.nodes[n]) {
        if (ms[sp]) exec(sp, path + sp + " › ", dep + 1);
        else prim(sp, path + sp);
      }
      const sym = rd(),
        e = d.edges.find((e) => e.from === n && e.ok(sym));
      if (!e) return;
      n = e.to;
    }
  }
  try {
    exec(name, name + " › ", 0);
  } catch (e) {
    return { snaps: S.snaps, error: e.message, head: S.head };
  }
  return { snaps: S.snaps, end: rd(), head: S.head };
}
// Prueba todas las palabras y arma la tabla de resultados
function run() {
  clearInterval(timer);
  $("err").textContent = "";
  $("viewer").innerHTML = "";
  $("convh").textContent =
    $("conv").value === "pos"
      ? "Acepta si termina en el blanco izquierdo donde empezó. Rechaza si termina sobre el primer símbolo de la palabra."
      : "Acepta si termina sobre #. Rechaza si termina sobre *.";
  const { ms, errs } = compile();
  const sel2 = $("main"),
    pv = sel2.value;
  sel2.innerHTML = Object.keys(M)
    .map((n) => `<option>${esc(n)}</option>`)
    .join("");
  sel2.value = M[pv] ? pv : curN;
  if (errs.length) {
    $("err").textContent = errs.join("\n");
    $("res").innerHTML = "";
    return;
  }
  const ws = $("words")
    .value.split("\n")
    .map((s) => s.trim())
    .filter((s) => s !== "")
    .map((s) => (s === "ε" ? "" : s));
  sims = ws.map((w) => {
    try {
      return { w, ...simulate(ms, sel2.value, w) };
    } catch (e) {
      return { w, error: e.message };
    }
  });
  $("res").innerHTML =
    "<table><tr><th>Palabra</th><th>Termina sobre</th><th>Veredicto</th></tr>" +
    sims
      .map((s, i) => {
        const w = s.w === "" ? "ε" : esc(s.w);
        if (s.error)
          return `<tr class="w" data-i="${i}"><td>${w}</td><td colspan="2" class="bad">${esc(s.error)}</td></tr>`;
        const pos = $("conv").value === "pos",
          r = pos
            ? s.head === 0
              ? "#"
              : s.head === 1
                ? "*"
                : null
            : s.end === "#" || s.end === "*"
              ? s.end
              : null,
          v =
            r === "#"
              ? '<span class="ok">acepta ✓</span>'
              : r === "*"
                ? '<span class="bad">rechaza ✗</span>'
                : '<span class="bad">' +
                  (pos
                    ? "terminó en la posición " +
                      s.head +
                      " (ni el blanco izq. ni el 1.er símbolo)"
                    : "ni # ni *") +
                  "</span>";
        return `<tr class="w" data-i="${i}"><td>${w}</td><td>${esc(show(s.end))} <span class="hint">(pos ${s.head})</span></td><td>${v}</td></tr>`;
      })
      .join("") +
    '</table><p class="sub">Tocá una fila para ver la cinta paso a paso.</p>';
  document
    .querySelectorAll("tr.w")
    .forEach((r) => (r.onclick = () => trace(+r.dataset.i)));
  const f = sims.findIndex((s) => !s.error);
  if (f >= 0) trace(f);
}
// Visor de la cinta paso a paso
function trace(i) {
  clearInterval(timer);
  cur = 0;
  document
    .querySelectorAll("tr.w")
    .forEach((r) => r.classList.toggle("sel", +r.dataset.i === i));
  const s = sims[i];
  if (!s.snaps) {
    $("viewer").innerHTML = "";
    return;
  }
  $("viewer").innerHTML =
    `<h3 style="margin:14px 0 4px">Cinta: ${s.w === "" ? "ε" : esc(s.w)}</h3><div class="lab" id="lab"></div><div class="tapewrap" id="tw"></div>
  <div class="row"><button class="sec" id="b0">⏮</button><button class="sec" id="b1">◀</button><button class="sec" id="b2">▶</button><button class="sec" id="b3">⏭</button><button id="pl">Reproducir</button><input type="range" id="sl" min="0" max="${s.snaps.length - 1}" value="0"><span id="ct" class="lab"></span></div>`;
  const dr = () => {
    const k = s.snaps[cur];
    $("lab").textContent = k.lab;
    $("tw").innerHTML =
      '<div class="tape">' +
      k.cells
        .map(
          (c, j) =>
            `<div class="c${k.lo + j === k.head ? " h" : ""}">${esc(show(c))}</div>`,
        )
        .join("") +
      '</div><br><div class="ar">' +
      k.cells
        .map((c, j) => `<span>${k.lo + j === k.head ? "↑" : ""}</span>`)
        .join("") +
      "</div>";
    const h = $("tw").querySelector(".h");
    if (h) h.scrollIntoView({ inline: "center", block: "nearest" });
    $("sl").value = cur;
    $("ct").textContent = `paso ${cur} de ${s.snaps.length - 1}`;
  };
  const go = (n) => {
    cur = Math.max(0, Math.min(s.snaps.length - 1, n));
    dr();
  };
  $("b0").onclick = () => go(0);
  $("b1").onclick = () => go(cur - 1);
  $("b2").onclick = () => go(cur + 1);
  $("b3").onclick = () => go(s.snaps.length - 1);
  $("sl").oninput = (e) => go(+e.target.value);
  $("pl").onclick = () => {
    clearInterval(timer);
    if (cur >= s.snaps.length - 1) cur = 0;
    timer = setInterval(() => {
      if (cur >= s.snaps.length - 1) clearInterval(timer);
      else go(cur + 1);
    }, 350);
  };
  dr();
}
$("go").onclick = run;
$("main").onchange = run;
$("conv").onchange = () => {
  save();
  run();
};
all();
run();
