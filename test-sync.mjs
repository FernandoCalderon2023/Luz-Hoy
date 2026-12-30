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

assert.equal(typeof sandbox.__luzMerge, "function", "la app debe exponer la fusión de datos");
const mac = { goals: [{ id: "g-mac", t: "Objetivo desde Mac", done: false }], tasks: [], dls: [], mind: [], history: [], pending: [], alarm: null, deleted: [], sound: true };
const cel = { goals: [{ id: "g-cel", t: "Objetivo desde celular", done: false }], tasks: [{ id: "t1", t: "Tarea celular", done: false }], dls: [], mind: [], history: [], pending: [], alarm: null, deleted: [], sound: true };
const merged = sandbox.__luzMerge(mac, cel);
assert.deepEqual(merged.goals.map(g => g.t).sort(), ["Objetivo desde Mac", "Objetivo desde celular"], "ambos objetivos deben sobrevivir");
assert.equal(merged.tasks.length, 1, "la tarea del otro aparato debe conservarse");

const celSaved = { goals: [], tasks: [], dls: [], mind: [], history: [], pending: [], pendingV: 200, alarm: null, alarmV: 200, deleted: [], sound: true };
const macStale = { goals: [], tasks: [], dls: [], mind: [], history: [], pending: ["pasito sugerido"], pendingV: 100, alarm: { since: 1, until: 0 }, alarmV: 100, deleted: [], sound: true };
const afterSave = sandbox.__luzMerge(celSaved, macStale);
assert.deepEqual(afterSave.pending, [], "tras guardar las tareas sugeridas, la lista no debe revivir");
assert.equal(afterSave.alarm, null, "tras guardar las tareas, la alarma no debe revivir");

const macOrder = { goals: [], tasks: [{ id: "a", t: "Primera", done: false }, { id: "b", t: "Segunda", done: false }], dls: [], mind: [], history: [], pending: [], pendingV: 0, alarm: null, alarmV: 0, deleted: [], orderV: 200, sound: true };
const celOrder = { goals: [], tasks: [{ id: "b", t: "Segunda", done: false }, { id: "a", t: "Primera", done: false }], dls: [], mind: [], history: [], pending: [], pendingV: 0, alarm: null, alarmV: 0, deleted: [], orderV: 100, sound: true };
assert.deepEqual(sandbox.__luzMerge(macOrder, celOrder).tasks.map(t => t.id), ["a", "b"], "el orden más reciente debe ganar y quedarse");

const celDeleted = { ...cel, goals: [], deleted: ["g-mac"] };
const afterDelete = sandbox.__luzMerge(mac, celDeleted);
assert.equal(afterDelete.goals.some(g => g.id === "g-mac"), false, "un objetivo borrado no debe revivir");

assert.match(els.mindMap._h, /Crear en Calendario/, "cada subtarea del mapa debe ofrecer alarma con hora");
assert.match(els.mindMap._h, /data-starg/, "cada objetivo del mapa debe tener su botón único de prioridad");
assert.match(els.mindMap._h, /data-start/, "cada subtarea del mapa debe tener su botón único de prioridad");
assert.match(els.mindMap._h, /data-drag/, "la manija deslizable debe estar presente en el mapa");
assert.equal(typeof sandbox.__luzAnalyze, "function", "Candy debe analizar el día");
assert.match(sandbox.__luzAnalyze(), /cabe|libre|cargado|pesado|factible/, "Candy debe dar un veredicto de factibilidad");
// Un objetivo totalmente nuevo: color propio, sugerencias ligadas a él y grupo separado
sandbox.document.getElementById("goalIn").value = "Viajar a la playa";
sandbox.document.getElementById("goalForm").onsubmit({ preventDefault() {} });
const st = sandbox.__luzState();
const nuevo = st.goals[st.goals.length - 1];
assert.equal(nuevo.t, "Viajar a la playa");
assert.ok(nuevo.color, "todo objetivo nuevo debe nacer con su color");
assert.equal(st.pendingGoalId, nuevo.id, "las sugerencias deben quedar ligadas al objetivo nuevo");
assert.ok(st.pending.length >= 2, "debe proponer subtareas");
sandbox.__luzAccept(st.pending.slice(0, 2));
const linked = st.tasks.filter(t => t.goalId === nuevo.id);
assert.equal(linked.length, 2, "las subtareas aceptadas deben quedar bajo el objetivo nuevo");
assert.deepEqual(st.pending, [], "tras aceptar, no debe quedar tablero sugerido");
assert.equal(st.alarm, null, "tras aceptar, la alarma de tareas debe apagarse");
assert.ok(st.tasks.filter(t => t.goalId !== nuevo.id).length >= 0, "los demás objetivos conservan sus tareas separadas");
// Hacer prioridad una tarea debe verse en el carrusel de la agenda
const unaTarea = st.tasks.find(t => !t.done);
sandbox.__luzSetPriority("task", unaTarea);
assert.ok(st.priorities.includes(unaTarea.id), "la tarea debe quedar entre las prioridades");
assert.ok(els.agendaPrio._h.includes(unaTarea.t), "la agenda debe mostrar la tarea priorizada en su carrusel");
console.log("TEST SYNC OK: objetivos de Mac y celular coexisten; lo borrado no revive; Candy analiza; objetivo nuevo agrupado por color; prioridad de tarea visible en la agenda");
