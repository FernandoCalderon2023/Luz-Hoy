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

const M = sandbox.__luzMenu, A = sandbox.__luzAgenda;
assert.ok(M && A, "la app debe exponer menú y agenda");
// HTML nuevo presente
for (const id of ["menuNutri", "menuCarbs", "menuCarbNote", "btnMenuConfirm", "shopPanel", "agendaPanel", "agendaPrio", "agendaForget", "forgetForm", "forgetIn", "agendaTray", "agendaHours", "agendaForm", "agendaHour", "agendaIn", "forgetFloat", "agendaDate", "agendaWeek"])
  assert.ok(html.includes(`id="${id}"`), "el HTML debe traer " + id);
// Carbohidrato base: cobertura determinista y fallback sin romper
assert.equal(M.pools("D", "arroz").fb, false, "desayuno debe tener opción de arroz");
assert.equal(M.pools("D", "arroz").pool.map(r => r.id).join(), "D8", "el arroz del desayuno es D8");
assert.equal(M.pools("D", "papa").pool.map(r => r.id).join(), "D9", "la papa del desayuno es D9");
assert.equal(M.pools("N", "papa").fb, true, "cena sin papa debe marcar fallback");
assert.equal(M.genDay(null, "arroz").D, "D8", "generar con arroz usa D8");
assert.equal(M.genDay(null, "papa").D, "D9", "generar con papa usa D9");
const fallbackN = M.genDay(null, "papa").N;
assert.ok(M.byMeal("N").some(r => r.id === fallbackN), "el fallback de cena sigue válido");
assert.match(els.menuCarbs._h, /data-carb="arroz"/, "los chips de carbo deben rendirse");
assert.match(els.menuCards._h, /Arroz|Tortilla|Avena|Pan|Papa/, "cada tarjeta muestra su base");
// Panel nutricional del día
assert.match(els.menuNutri._h, /Proteína/, "el panel debe mostrar proteína");
assert.match(els.menuNutri._h, /100 g/, "el panel debe mostrar la referencia");
const t = M.totals(M.state().days[M.state().sel]);
assert.ok(els.menuNutri._h.includes(String(t.kcal)), "el panel cuadra con los totales reales");
// Confirmar lleva la cocina a la agenda y quitar la saca
assert.equal(A.cooking().length, 0, "sin confirmar no hay cocina en la agenda");
M.confirmSel(true);
assert.equal(A.cooking().length, 6, "el día confirmado aporta 6 momentos de cocina");
assert.match(els.agendaHours._h, /Cocinar desayuno/, "la agenda trae el desayuno");
assert.match(els.agendaHours._h, /7:30/, "el desayuno va a su hora");
assert.match(els.agendaHours._h, /19:00/, "la cena de adultos va a su hora");
assert.match(els.agendaHours._h, /Fruta para tu bebé/, "las meriendas de fruta entran solas");
assert.match(els.btnMenuConfirm.textContent, /quitar/, "confirmado ofrece quitar");
M.confirmSel(false);
assert.equal(A.cooking().length, 0, "al quitar, la cocina sale de la agenda");
// No-olvidos manuales con mensajes flotantes
const f = A.forgetAdd("Comprar leche");
assert.ok(f.id, "anotar devuelve el pendiente");
assert.match(els.agendaForget._h, /Comprar leche/, "el olvido aparece en la agenda");
assert.match(els.forgetFloat._h, /Comprar leche/, "el olvido flota en pantalla");
A.forgetToggle(f.id);
assert.doesNotMatch(els.forgetFloat._h, /Comprar leche/, "lo cumplido deja de flotar");
A.forgetDel(f.id);
assert.equal(A.state().forget.length, 0, "borrar limpia la lista");
const savedA = JSON.parse(sandbox.localStorage._o.luzHoyAgendaV1);
assert.ok(Array.isArray(savedA.forget), "la agenda se guarda solo-local");
// Tareas y objetivos entran al día por horas
assert.match(els.agendaHours._h, /6:00/, "el día abre a las 6");
assert.match(els.agendaHours._h, /22:00/, "el día cierra a las 22");
assert.match(els.agendaTray._h, /Por acomodar/, "lo pendiente sin hora espera en bandeja");
const nt = A.addTask("Llevar ropa a la lavandería", 9);
assert.match(els.agendaHours._h, /lavandería/, "la tarea nueva aparece en su hora");
A.setHour(nt.id, null);
assert.match(els.agendaTray._h, /lavandería/, "sin hora vuelve a la bandeja");
// Prioridades en carrusel con acciones
const st = sandbox.__luzState();
sandbox.__luzSetPriority("task", st.tasks.find(x => !x.done));
A.render();
assert.match(els.agendaPrio._h, /Enfocar/, "el carrusel trae botón de enfocar");
assert.match(els.agendaPrio._h, /Hecha/, "el carrusel trae botón de completar");
// Semana completa y calendario fijo al desplazar
assert.equal(A.week().length, 7, "la semana trae 7 días");
assert.equal(A.week().filter(w => w.isToday).length, 1, "un día es hoy");
const _now = new Date(), _k = _now.getFullYear() + "-" + String(_now.getMonth() + 1).padStart(2, "0") + "-" + String(_now.getDate()).padStart(2, "0");
const wt = st.tasks.find(x => !x.done); wt.dia = _k; A.render();
assert.match(els.agendaWeek._h, /hoy/, "la semana marca el día de hoy");
assert.ok(els.agendaWeek._h.includes(wt.t), "la tarea del día aparece en su día");
assert.ok(html.includes("position:sticky"), "el calendario queda fijo al desplazar");
console.log("TEST AGENDA OK: carbo con fallback; panel nutri cuadra; confirmar mete 6 cocinas a su hora; olvidos flotan; tareas y prioridades en la agenda; semana completa; calendario fijo");
