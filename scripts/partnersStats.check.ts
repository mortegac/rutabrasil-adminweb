import { strict as assert } from "node:assert";
import { byMonth, porPais, summarize } from "../src/pages/private/dashboard/partnersStats";
const now = new Date("2026-12-15T00:00:00Z");
const rows = [
  { createdAt: "2026-12-14T10:00:00Z", estado: "PENDIENTE", pais: "Chile", validado: false },
  { createdAt: "2026-12-01T10:00:00Z", estado: "APROBADO", pais: "Chile", validado: true },
  { createdAt: "2026-10-31T10:00:00Z", estado: null, pais: null },
];
const m = byMonth(rows, 3, now);
assert.deepEqual(m.map((x) => x.count), [1, 0, 2]);
assert.equal(m[2]!.label, "2026-12");
const s = summarize(rows, (e) => e);
assert.equal(s.total, 3);
assert.equal(s.pendientes, 2); // estado null cuenta como PENDIENTE
assert.equal(s.validados, 1);
assert.deepEqual(porPais(rows)[0], ["Chile", 2]);
assert.deepEqual(porPais([]), []);
console.log("partnersStats OK");
