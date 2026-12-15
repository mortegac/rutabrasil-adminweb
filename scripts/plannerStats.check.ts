import { strict as assert } from "node:assert";
import { byMonth, parseInterests, summarize } from "../src/pages/private/dashboard/plannerStats";

assert.deepEqual(parseInterests('["Playas","Cultura"]'), ["Playas", "Cultura"]);
assert.deepEqual(parseInterests("roto"), []);
assert.deepEqual(parseInterests(null), []);
const rows = [
  { createdAt: "2026-12-10T10:00:00Z", destino: "Florianópolis", dias: 7, adultos: 2, ninos: 0, paisOrigen: "Chile", presupuestoTotalBRL: 6000, interesesJson: '["Playas"]', plannerVersion: "2" },
  { createdAt: "2026-11-02T10:00:00Z", destino: "Florianópolis", dias: 3, adultos: 1, ninos: 1, paisOrigen: "Chile", presupuestoTotalBRL: 0 },
];
const s = summarize(rows, 1);
assert.equal(s.total, 2);
assert.equal(s.avgDays, 5);
assert.equal(s.avgPeople, 2);
assert.equal(s.avgBudgetBRL, 6000); // ignora los presupuestos en 0
assert.deepEqual(s.porDestino, [["Florianópolis", 2]]);
assert.deepEqual(s.porVersion, [["Versión 2", 1], ["Versión anterior", 1]]);
assert.deepEqual(byMonth(rows, 2, new Date("2026-12-15T00:00:00Z")), [["2026-11", 1], ["2026-12", 1]]);
assert.equal(summarize([], 0).avgDays, 0);
console.log("plannerStats OK");
