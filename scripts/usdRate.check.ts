import { strict as assert } from "node:assert";
import { usdInClp } from "../src/lib/usdRate";
const rows = [
  { moneda: "CLP", valorPorBRL: 160, fechaActualizacion: "2026-12-13T00:00:00Z" },
  { moneda: "USD", valorPorBRL: 0.2, fechaActualizacion: "2026-12-13T00:00:00Z" },
  { moneda: "CLP", valorPorBRL: 165, fechaActualizacion: "2026-12-14T00:00:00Z" }, // la más reciente
  { moneda: "USD", valorPorBRL: 0.165, fechaActualizacion: "2026-12-14T00:00:00Z" },
];
assert.equal(usdInClp(rows)?.clp, 1000);
assert.equal(usdInClp(rows.filter((r) => r.moneda !== "USD")), null);
assert.equal(usdInClp([]), null);
assert.equal(usdInClp([{ moneda: "CLP", valorPorBRL: 1, fechaActualizacion: "x" }, { moneda: "USD", valorPorBRL: 0, fechaActualizacion: "x" }]), null);
console.log("usdRate OK");
