import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert";

const html = fs.readFileSync(new URL("./public/luz-hoy.html", import.meta.url), "utf8");
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

class El {
  constructor() { this.style = {}; this.dataset = {}; this.value = ""; this.textContent = ""; this._h = "";
    this.classList = { _s: new Set(), toggle(c, f) { f ? this._s.add(c) : this._s.delete(c); }, add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, contains(c) { return this._s.has(c); } }; }
  set innerHTML(v) { this._h = v; } get innerHTML() { return this._h; }
  querySelectorAll() { return []; } setAttribute() {} removeAttribute() {} addEventListener() {} focus() {} click() {}
}
const els = {};
const KNOWN_IDS = new Set([...html.matchAll(/id="([A-Za-z0-9_-]+)"/g)].map(m => m[1]));
const sandbox = {
  console, structuredClone, setTimeout, clearTimeout, setInterval: () => 0, clearInterval: () => {},
  localStorage: { _o: {}, getItem(k) { return this._o[k] ?? null; }, setItem(k, v) { this._o[k] = v; } },
  navigator: { userAgent: "test", clipboard: { writeText: async () => {} } },
  location: { protocol: "file:" }, fetch: async () => { throw new Error("offline"); },
  Blob: class {}, URL: { createObjectURL: () => "blob:x", revokeObjectURL: () => {} },
  addEventListener: () => {},
};
sandbox.window = sandbox;
sandbox.document = { getElementById: id => KNOWN_IDS.has(id) ? (els[id] || (els[id] = new El())) : null, querySelectorAll: () => [], createElement: () => new El(), addEventListener: () => {} };
vm.createContext(sandbox);
vm.runInContext(script, sandbox);

const M = sandbox.__luzMenu;
assert.ok(M, "la app debe exponer el módulo de menú saludable");
// Recetario completo por comida
assert.ok(M.byMeal("D").length >= 7, "debe haber al menos 7 desayunos");
assert.ok(M.byMeal("C").length >= 7, "debe haber al menos 7 comidas");
assert.ok(M.byMeal("N").length >= 7, "debe haber al menos 7 cenas");
for (const need of ["Silpancho", "maní", "veracruzana", "Tacos de pescado"])
  assert.ok(M.recipes.some(r => r.n.includes(need)), "el recetario debe incluir " + need);
// Cada receta completa: macros, ingredientes con grupo, pasos, nota para el niño
const ids = new Set();
for (const r of M.recipes) {
  assert.ok(!ids.has(r.id), "id duplicado: " + r.id); ids.add(r.id);
  for (const k of ["kcal", "p", "c", "f", "fib"])
    assert.ok(typeof r[k] === "number" && r[k] > 0, r.id + " debe tener macro " + k);
  assert.ok(r.ing.length >= 4, r.id + " debe tener ingredientes con medidas");
  for (const [t, g] of r.ing) {
    assert.ok(t.length > 3, r.id + " tiene ingrediente vacío");
    assert.ok(["V", "C", "A"].includes(g), r.id + " usa grupo de súper válido");
  }
  assert.ok(r.steps.length >= 3, r.id + " debe tener pasos");
  assert.ok(r.kid.length > 10, r.id + " debe tener nota para el niño de 2 años");
}
// Generador semanal: 7 días válidos y totales consistentes
const week = M.genWeek();
assert.equal(week.length, 7, "la semana debe tener 7 días");
const byId = Object.fromEntries(M.recipes.map(r => [r.id, r]));
for (const d of week) for (const k of ["D", "C", "N"]) {
  assert.ok(byId[d[k]] && byId[d[k]].m === k, "cada día debe tener desayuno, comida y cena válidos");
}
const t = M.totals(week[0]);
for (const k of ["kcal", "p", "c", "f", "fib"])
  assert.equal(t[k], ["D", "C", "N"].reduce((s, m) => s + byId[week[0][m]][k], 0), "los totales deben sumar las 3 recetas");
// Lista de súper: 3 grupos y todo ingrediente existe en el recetario
const groups = M.shop(week);
assert.deepEqual(groups.map(g => g.g), ["V", "C", "A"], "el súper se agrupa en Verdulería, Carnicería y Abarrotes");
const known = new Set(M.recipes.flatMap(r => r.ing.map(x => x[1] + "|" + x[0])));
for (const g of groups) for (const e of g.items) assert.ok(known.has(g.g + "|" + e.t), "cada renglón del súper viene del plan");
// Render inicial: tira semanal, 3 tarjetas, súper y píldora
assert.match(els.menuStrip._h, /data-mday="6"/, "la tira semanal debe tener 7 días");
assert.match(els.menuCards._h, /Desayuno/, "debe mostrar el desayuno");
assert.match(els.menuCards._h, /Comida/, "debe mostrar la comida");
assert.match(els.menuCards._h, /Cena/, "debe mostrar la cena");
assert.match(els.menuCards._h, /data-mswap/, "cada tarjeta debe ofrecer cambio");
assert.match(els.menuShop._h, /Verdulería/, "el súper debe tener Verdulería");
assert.match(els.menuShop._h, /Carnicería/, "el súper debe tener Carnicería");
assert.match(els.menuShop._h, /Abarrotes/, "el súper debe tener Abarrotes");
assert.match(els.menuPill.textContent, /kcal/, "la píldora debe mostrar totales del día");
// Persistencia solo-local y botones de regenerar
const saved = JSON.parse(sandbox.localStorage._o.luzHoyMenuV1);
assert.equal(saved.days.length, 7, "el menú debe guardarse solo-local en luzHoyMenuV1");
const before = { ...M.state().days[M.state().sel] };
els.btnMenuDay.onclick();
for (const k of ["D", "C", "N"])
  assert.notEqual(M.state().days[M.state().sel][k], before[k], "regenerar el día debe cambiar " + k);
M.state().checked["A|test"] = true;
els.btnMenuWeek.onclick();
assert.equal(M.state().days.length, 7, "la semana nueva sigue teniendo 7 días");
assert.deepEqual(M.state().checked, {}, "la semana nueva reconstruye el súper sin marcas viejas");
M.state().checked["A|test"] = true;
els.btnShopClear.onclick();
assert.deepEqual(M.state().checked, {}, "desmarcar todo debe limpiar la lista");
// Buscar recetas por proteína
const pollo = M.search("pollo").map(r => r.id);
assert.ok(pollo.includes("C5") && pollo.includes("N1"), "pollo trae sus recetas");
assert.equal(M.search("x").length, 0, "menos de 2 letras no busca");
assert.ok(M.search("atún").some(r => r.id === "C8"), "atún a la mexicana aparece");
els.protIn.value = "huevo"; els.protBtn.onclick();
assert.match(els.protRes._h, /Huevos a la veracruzana|Omelette|Papas con huevo|Arroz con huevo/, "los resultados listan recetas con huevo");
assert.match(els.protRes._h, /data-protuse/, "cada resultado ofrece usarla");
console.log("TEST MENU OK: 24 recetas completas con macros y nota infantil; semana de 7 días; súper en 3 grupos; regenerar día y semana funcionan; buscar por proteína");
