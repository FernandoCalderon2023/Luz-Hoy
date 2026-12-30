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

const B = sandbox.__luzBoard, A = sandbox.__luzAgenda;
assert.ok(B && A, "tablero y agenda expuestos");
assert.ok(B, "la app debe exponer el módulo del tablero 2.0");
// HTML nuevo presente
for (const id of ["kanban", "boardForm", "boardIn", "dayLoad", "reviewGate", "reviewBox", "failModal", "failReason", "travelModal", "travelBox", "yearCard", "yearQuarters", "expForm", "expList", "taskMusic", "weekBadge", "agendaCorner", "btnAutoHours", "btnExpDay", "btnExpSun", "btnExpCSV", "menuCard", "waCard", "resetBtn"])
  assert.ok(html.includes(`id="${id}"`), "el HTML debe traer " + id);
// Tablero de 4 columnas rendido
assert.match(els.kanban._h, /Tareas/, "columna Tareas");
assert.match(els.kanban._h, /Semana/, "columna Semana");
assert.match(els.kanban._h, /Día/, "columna Día");
assert.match(els.kanban._h, /Hecho/, "columna Hecho");
// Tiempo propuesto por tipo de actividad
assert.equal(B.proposeTime("Clase de baile"), 180, "el baile propone 3h con todo incluido");
assert.equal(B.proposeTime("Cocinar la comida"), 45, "cocinar propone 45 min");
assert.equal(B.proposeTime("Llamar a mi mamá"), 15, "llamar propone 15 min");
assert.equal(B.proposeTime("Llamar al doctor"), 90, "si es cita médica pesa la cita");
assert.equal(B.proposeTime("Cosa rara sin clasificar zzz"), 25, "lo desconocido propone 25 min");
// Tipo de tarea para la música
assert.equal(B.tipoDetect("Limpiar y trapear la cocina"), "casa", "casa detecta música alegre");
assert.equal(B.tipoDetect("Estudiar el curso con concentración"), "foco", "estudio detecta lofi");
assert.equal(B.musicFor("casa"), "https://www.youtube.com/results?search_query=musica+alegre+para+hacer+limpieza+en+casa", "música alegre por defecto");
assert.ok(B.musicFor("foco").includes("lofi"), "música lofi por defecto");
// Memoria de fallos por similitud
assert.equal(B.similitud("Cocinar la cena rica", "Cocinar la cena rica"), 1, "idénticas dan 1");
assert.equal(B.similitud("Cocinar la cena", "Estudiar matemáticas"), 0, "distintas dan 0");
const st = B.state();
st.fallos.unshift({ text: "Cocinar la cena completa", motivo: "empecé tarde", ts: "2026-01-01T00:00:00.000Z" });
assert.equal(B.falloSimilar("Cocinar la cena de hoy").motivo, "empecé tarde", "tarea similar recupera el motivo");
assert.equal(B.falloSimilar("Estudiar matemáticas"), null, "tarea distinta no alerta");
// Revisión dominical obligatoria y trimestral
const sun = B.reviewDue(new Date(2027, 0, 3)); // domingo
assert.equal(sun && sun.kind, "semanal", "el domingo pide revisión semanal");
const mon = B.reviewDue(new Date(2027, 0, 4)); // lunes
assert.equal(mon && mon.kind, "semanal", "el lunes la sigue esperando");
assert.equal(B.reviewDue(new Date(2027, 0, 6)), null, "el miércoles no hay revisión");
const tri = B.reviewDue(new Date(2027, 2, 30)); // martes, cierre de T1
assert.equal(tri && tri.kind, "trimestral", "al cierre del trimestre pide revisión trimestral");
st.reviews.push({ key: sun.key, kind: "semanal", ts: "x", a1: "a", a2: "b", a3: "c" });
const afterSun = B.reviewDue(new Date(2027, 0, 3));
assert.equal(afterSun && afterSun.kind, "trimestral", "tras la semanal, ese domingo pide la trimestral pendiente");
st.reviews.push({ key: afterSun.key, kind: "trimestral", ts: "x", a1: "a", a2: "b", a3: "c" });
assert.equal(B.reviewDue(new Date(2027, 0, 3)), null, "tras ambas, el domingo libera");
// Trimestres: factibilidad según horas
st.capSem = 8;
st.trimestres.push({ id: "q1", trim: "2027-T1", obj: "Curso grande", horas: 200 });
assert.equal(B.factibleTrim("2027-T1").verdict, "bad", "200h no caben en 104h");
st.trimestres.length = 0;
st.trimestres.push({ id: "q2", trim: "2027-T1", obj: "Curso chico", horas: 20 });
assert.equal(B.factibleTrim("2027-T1").verdict, "ok", "20h sí caben");
// Movimiento por el tablero con hora automática y Hecho en gris
const t = { id: "tb1", t: "Tarea de prueba", done: false, color: "#b9a5e3", col: "inbox", est: null, tipo: "", atraso: 0, urgent: false, viaje: null, dia: "" };
st.tasks.push(t);
B.boardMove(t, 2);
assert.equal(t.col, "dia", "llega a la columna Día");
assert.ok(t.est > 0, "al mover propone tiempo");
assert.ok(A.state().hours[t.id] != null, "al Día le pone hora sola");
B.boardComplete(t);
assert.equal(t.done, true, "completar marca hecha");
assert.equal(t.col, "hecho", "lo hecho se mueve solo a Hecho");
assert.match(els.kanban._h, /hecho/, "Hecho se ve en gris tachado");
// Cambio de día: lo sin terminar vuelve al inbox urgente y se enrojece
const t2 = { id: "tb2", t: "Pendiente de ayer", done: false, color: "#b9a5e3", col: "dia", est: 25, tipo: "", atraso: 0, urgent: false, viaje: null, dia: "2000-01-01" };
st.tasks.push(t2);
st.lastDay = "2000-01-01";
B.rollover();
assert.equal(t2.col, "inbox", "vuelve al inbox");
assert.equal(t2.urgent, true, "vuelve como urgente");
assert.equal(t2.atraso, 1, "suma un día de atraso");
// Fusión conserva memoria, gastos y trimestres
const m = sandbox.__luzMerge(
  { goals: [], tasks: [], dls: [], mind: [], history: [], pending: [], alarm: null, deleted: [], sound: true, fallos: [{ text: "A", motivo: "x", ts: "1" }], gastos: [], trimestres: [], reviews: [], semanas: [], musica: { casa: [], foco: [] }, capSem: 8, lastDay: "" },
  { goals: [], tasks: [], dls: [], mind: [], history: [], pending: [], alarm: null, deleted: [], sound: true, fallos: [{ text: "B", motivo: "y", ts: "2" }], gastos: [{ id: "e1", concepto: "Bus", categoria: "Transporte", monto: 15, fecha: "2027-01-01" }], trimestres: [], reviews: [], semanas: [], musica: { casa: [], foco: [] }, capSem: 8, lastDay: "" }
);
assert.equal(m.fallos.length, 2, "los fallos de ambos aparatos se conservan");
assert.equal(m.gastos.length, 1, "los gastos se conservan");
// Elegir tiempo al activar el foco desde las tareas
assert.ok(html.includes('id="focusModal"'), "el HTML debe traer el selector de tiempo de foco");
const tf = { id: "tf1", t: "Cocinar la comida", done: false, color: "#b9a5e3", col: "dia", est: 45, tipo: "casa", atraso: 0, urgent: false, viaje: null, dia: "" };
st.tasks.push(tf);
sandbox.startFocus(tf);
assert.equal(els.focusModal.classList.contains("open"), true, "enfocar abre el selector de tiempo");
assert.match(els.focusPickName.textContent, /Cocinar/, "el selector nombra la tarea");
assert.match(els.focusPickBtns._h, /Su tiempo: 45/, "el selector propone el tiempo de la tarea");
els.focusPickMin.value = "10";
els.focusPickGo.onclick();
assert.equal(els.focusModal.classList.contains("open"), false, "al iniciar se cierra el selector");
assert.equal(B.state().timer.total, 600, "el foco arranca con los minutos elegidos");
assert.equal(els.focusOverlay.classList.contains("open"), true, "el foco abre la pantalla completa");
// Tema cerrado: paleta profunda y modo oscuro
assert.ok(html.includes("color-scheme:dark"), "el tema declara controles oscuros");
assert.ok(html.includes("Tema cerrado"), "el CSS trae el tema cerrado");
assert.equal(B.PASTEL("#b9a5e3"), "#6d4fa355", "los bloques viejos se vuelven profundos");
assert.equal(B.PASTEL("#7a5fb0"), "#7a5fb055", "los bloques nuevos son profundos");
assert.ok(sandbox.__PALETTE.includes("#7a5fb0"), "la paleta nueva es cerrada");
// Revisión trimestral responde a objetivos y pide novedades
st.trimestres.push({ id: "qt1", trim: "2027-T1", obj: "Curso de baile", horas: 30 });
const gq = B.gateHTML({ kind: "trimestral", key: "trim:2027-T1", title: "Rev T1" });
assert.ok(gq.includes("Curso de baile"), "la trimestral muestra sus objetivos");
assert.ok(gq.includes("Novedades"), "la trimestral pide novedades");
assert.ok(gq.includes("trimOk"), "la trimestral trae su botón de guardar");
assert.ok(gq.includes("data-qst"), "cada objetivo trae selector de estado");
const gs = B.gateHTML({ kind: "semanal", key: "sem:x", title: "Rev S" });
assert.ok(gs.includes("revOk"), "la semanal sigue igual");
assert.equal(B.trimKeyOf({ key: "trim:2027-T1" }), "2027-T1", "la llave trimestral ubica el trimestre");
// Hecho solo muestra hoy; lo anterior va al historial
const _tk = new Date(), _today = _tk.getFullYear() + "-" + String(_tk.getMonth() + 1).padStart(2, "0") + "-" + String(_tk.getDate()).padStart(2, "0");
st.tasks.push({ id: "hh1", t: "Hecho hoy ejemplo", done: true, col: "hecho", doneDay: _today, color: "#7a5fb0", est: 10, tipo: "", atraso: 0, urgent: false, viaje: null, dia: "" });
st.tasks.push({ id: "hh2", t: "Hecho viejo ejemplo", done: true, col: "hecho", doneDay: "2000-01-01", color: "#7a5fb0", est: 10, tipo: "", atraso: 0, urgent: false, viaje: null, dia: "" });
sandbox.renderAll();
assert.ok(els.kanban._h.includes("Hecho hoy ejemplo"), "Hecho muestra lo de hoy");
assert.ok(!els.kanban._h.includes("Hecho viejo ejemplo"), "Hecho esconde lo anterior");
assert.match(els.kanban._h, /guardados en historial/, "Hecho avisa que lo anterior se guardó");
const hc = { id: "hc1", t: "Por completar", done: false, col: "dia", color: "#7a5fb0", est: 10, tipo: "", atraso: 0, urgent: false, viaje: null, dia: "" };
st.tasks.push(hc); B.boardComplete(hc);
assert.equal(hc.doneDay, _today, "al completar se marca el día");
// Historial de revisiones e indicadores en el tiempo
st.reviews.push({ key: "trim:2027-T1", kind: "trimestral", ts: "2027-01-01T00:00:00.000Z", objs: [{ id: "q", obj: "Curso de baile", status: "logrado", note: "" }], novedades: "Nació el coro", ajuste: "Seguir" });
sandbox.renderAll();
assert.ok(els.histRev._h.includes("Curso de baile") && els.histRev._h.includes("Nació el coro"), "el historial muestra objetivos y novedades");
assert.ok(els.histInd._h.includes("Revisiones trimestrales"), "los indicadores cuentan revisiones");
assert.ok(els.histInd._h.includes("✅1"), "los indicadores resumen estados del trimestre");
// Vista principal + detalle + agenda automática
for (const id of ["deck", "vistaMain", "vistaSem", "boardPane", "dayPane", "weekPane", "calPane", "detailModal", "detailBox", "officialHint"])
  assert.ok(html.includes(`id="${id}"`), "el HTML debe traer " + id);
const dt = st.tasks.find(x => !x.done);
assert.ok(B.detailHTML("t", dt.id).includes(dt.t), "el detalle muestra la tarea");
assert.ok(B.detailHTML("t", dt.id).includes("data-dest"), "el detalle edita el tiempo");
assert.ok(B.detailHTML("g", st.goals[0].id).includes("Pasitos con su tiempo"), "el detalle de objetivo trae subtareas con tiempo");
sandbox.openDetail("t", dt.id);
assert.ok(els.detailBox._h.includes(dt.t), "abrir detalle lo pinta");
st.tasks.push({ id: "sw1", t: "Semanal auto", done: false, col: "semana", color: "#7a5fb0", est: 90, tipo: "", atraso: 0, urgent: false, viaje: null, dia: "", doneDay: "" });
A.render();
assert.ok(els.agendaHours._h.includes("Semanal auto"), "la tarea semanal aparece en la agenda");
assert.ok(els.agendaHours._h.includes("dur"), "los bloques muestran duración");
assert.equal(els.agendaHours._h.includes("hrow past"), new Date().getHours() > 6, "las horas pasadas se desaturan");
// Un solo botón de ajustes con todo dentro
for (const id of ["configBtn", "configModal", "configClose", "syncBtn", "soundBtn", "dashBtn", "resetBtn", "cloudSave", "dlCard", "mapCard", "mindCard", "trackCard"])
  assert.ok(html.includes(`id="${id}"`), "el HTML debe traer " + id);
els.configBtn.onclick();
assert.equal(els.configModal.classList.contains("open"), true, "ajustes abre el panel");
els.configClose.onclick();
assert.equal(els.configModal.classList.contains("open"), false, "ajustes cierra el panel");
// Semanas por color y semanas con eventos del mismo color
assert.match(B.weekColor("S2027-01-04"), /^#[0-9a-f]{6}$/, "el color de semana es hexadecimal");
assert.equal(B.weekColor("S2027-01-04"), B.weekColor("S2027-01-04"), "la misma semana da el mismo color");
assert.ok(els.grid._h.includes("background:"), "el calendario pinta semanas por color");
// Símbolos florales según objetivos
assert.equal(B.simSuggest("clase de baile"), "💃", "el baile sugiere su símbolo");
assert.equal(B.simSuggest("cosa neutra zzz"), "", "sin pista no sugiere");
st.goals[0].sim = "🌻"; sandbox.renderAll();
assert.ok(els.kanban._h.includes("🌻"), "el símbolo del objetivo se ve en el tablero");
assert.ok(B.detailHTML("g", st.goals[0].id).includes("data-dsim"), "el detalle deja elegir símbolo");
// Mosaico 2x2 en compu, apilado en celular
assert.ok(html.includes("grid-template-columns:1fr 1fr"), "el deck usa mosaico 2x2 en pantalla grande");
assert.ok(html.includes("#boardPane{border-top"), "cada recuadro tiene su tono");
// Alta desde el tablero con hora, tipo y desglose
assert.ok(html.includes('id="boardHour"') && html.includes('id="boardKind"'), "el alta trae hora y tipo");
const $t = id => sandbox.document.getElementById(id);
$t("boardIn").value = "Limpiar la casa"; $t("boardKind").value = "objetivo"; $t("boardHour").value = "";
els.boardForm.onsubmit({ preventDefault() {} });
const ngb = st.goals.find(g => g.t === "Limpiar la casa");
assert.ok(ngb, "desde el tablero se crea el objetivo");
const nsubs = st.tasks.filter(t => t.goalId === ngb.id);
assert.ok(nsubs.length >= 3 && nsubs.every(t => t.col === "semana" && t.est > 0), "el objetivo nace con pasitos en semana y con tiempo");
$t("boardIn").value = "Pagar la tarjeta"; $t("boardKind").value = "tarea"; $t("boardHour").value = "9";
els.boardForm.onsubmit({ preventDefault() {} });
const ntb = st.tasks.find(t => t.t === "Pagar la tarjeta");
assert.equal(ntb.col, "dia", "con hora va directo al día");
assert.equal(A.state().hours[ntb.id], "9", "conserva la hora elegida");
assert.equal(ntb.subs.length, 4, "la app desglosa los pasitos con tiempo");
assert.ok(B.detailHTML("t", ntb.id).includes("Pasitos"), "el detalle muestra los pasitos");
// Mapa de objetivos y fechas dentro del calendario + menú como ventana
for (const id of ["goalMapModal", "goalMapBox", "btnGoalMap", "calDls", "dlFormC", "dlInC", "dlDateC", "btnMenu", "menuClose"])
  assert.ok(html.includes(`id="${id}"`), "el HTML debe traer " + id);
assert.ok(html.includes("#mapCard,#dlCard{display:none}"), "mapa y fechas salen del flujo");
sandbox.openGoalMap();
assert.ok(els.goalMapBox._h.includes("Mapa de tus objetivos"), "el mapa se pinta");
assert.ok(els.goalMapBox._h.includes(st.goals[0].t), "el mapa trae tus objetivos");
const _fd = new Date(); _fd.setDate(_fd.getDate() + 3);
const _fk = _fd.getFullYear() + "-" + String(_fd.getMonth() + 1).padStart(2, "0") + "-" + String(_fd.getDate()).padStart(2, "0");
$t("dlInC").value = "Pago prueba"; $t("dlDateC").value = _fk;
els.dlFormC.onsubmit({ preventDefault() {} });
assert.ok(st.dls.some(x => x.t === "Pago prueba"), "la fecha se guarda desde el calendario");
assert.ok(els.calDls._h.includes("Pago prueba"), "la fecha aparece bajo el calendario");
els.btnMenu.onclick();
assert.equal(els.menuCard.classList.contains("open"), true, "el menú abre como ventana");
els.menuClose.onclick();
assert.equal(els.menuCard.classList.contains("open"), false, "el menú cierra");
// Cocina Lun-Vie hasta 2a semana de enero + encaje semanal
assert.ok(st.cocinaDias.includes("2027-01-08"), "cocina hasta el viernes 8 de enero");
assert.ok(!st.cocinaDias.includes("2027-01-09"), "sábado sin cocina");
assert.ok(!st.cocinaDias.includes("2027-01-11"), "fuera del rango sin cocina");
assert.ok(els.agendaWeek._h.includes("wday"), "la semana muestra los 7 días");
assert.ok(html.includes("#dayPane{background:#ece5f5"), "la agenda diaria va en claro");
st.tasks.push({ id: "enc1", t: "Encajar prueba", done: false, col: "inbox", color: "#7a5fb0", est: 30, tipo: "", atraso: 0, urgent: false, viaje: null, dia: "", doneDay: "", subs: [] });
sandbox.encajarSemana();
const _edk = st.tasks.find(x => x.id === "enc1").dia;
assert.ok(A.week().some(d => d.k === _edk), "encajar ubica en la semana");
st.tasks.push({ id: "hoy1", t: "Hoy prueba", done: false, col: "semana", color: "#7a5fb0", est: 20, tipo: "", atraso: 0, urgent: false, viaje: null, dia: _today, doneDay: "", subs: [] });
sandbox.pasarHoy();
assert.equal(st.tasks.find(x => x.id === "hoy1").col, "dia", "pasar hoy lo lleva al día");
assert.ok(els.boardDls._h.includes("Pago prueba"), "el tablero muestra las fechas límite");
// Agenda con prioridades informativas y esquina ordenada
st.tasks.push({ id: "pri1", t: "Prioridad visible", done: false, col: "dia", color: "#7a5fb0", est: 35, tipo: "", atraso: 0, urgent: false, viaje: null, dia: _today, doneDay: "", subs: [] });
st.priorities = ["pri1"]; sandbox.renderAll();
assert.ok(els.agendaPrio._h.includes("35′"), "la prioridad muestra su tiempo");
assert.ok(els.agendaCorner._h.includes("csec"), "la esquina va por secciones");
assert.ok(html.includes(".gate .modal .btn{min-height:38px}"), "las ventanas usan botones amplios");
// Temporizador compacto por defecto, expandible
assert.ok(html.includes('id="timerToggle"'), "el HTML debe traer el botón de tamaño del timer");
assert.equal(els.timerBox.classList.contains("compact"), true, "el timer nace compacto");
els.timerToggle.onclick();
assert.equal(els.timerBox.classList.contains("mini"), true, "pasa a mini");
els.timerToggle.onclick();
assert.equal(els.timerBox.classList.contains("mini"), false, "sale de mini");
assert.equal(els.timerBox.classList.contains("compact"), false, "queda expandido");
els.timerToggle.onclick();
assert.equal(els.timerBox.classList.contains("compact"), true, "compactar vuelve a lo compacto");
console.log("TEST BOARD OK: kanban 4 columnas; tiempos y música por tipo; memoria de fallos; revisión dominical y trimestral; trimestres con factibilidad; hora automática; rollover urgente; fusión 2.0; timer compacto");
