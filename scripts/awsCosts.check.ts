import { strict as assert } from "node:assert";
import {
  deltaText, fixedLinesOf, formatClp, formatNumber, formatPercent, listPriceOf, listPriceRow, monthShort, monthTitle,
  parseCount, prevPeriod, ratioOf, sanitizeRate, simulateUsd,
} from "../src/pages/private/Admin/awsCosts/awsCostsLib";

assert.equal(formatNumber(1234567.8), "1.234.568");
assert.equal(formatNumber(-0.2), "0");
assert.equal(formatNumber(1.5, 1), "1,5");
assert.equal(formatClp(0.0025, 1000), "CLP 2,5");
assert.equal(formatClp(2.47, 1000), "CLP 2.470");
assert.equal(formatClp(null, 1000), "—");
assert.equal(formatClp(Number.NaN, 1000), "—");
assert.equal(formatPercent(0.0042), "0,42%");
assert.equal(formatPercent(0.123), "12,3%");
assert.equal(formatPercent(null), "—");
assert.equal(ratioOf(1, 0), null);
assert.equal(ratioOf(null, 2), null);
assert.equal(ratioOf(1, 4), 0.25);
assert.equal(sanitizeRate(950), 950);
assert.equal(sanitizeRate(Number.NaN), 1000);
assert.equal(sanitizeRate(-3), 1000);
assert.equal(parseCount("12"), 12);
assert.equal(parseCount("abc"), 0);
assert.equal(parseCount("-4"), 0);
assert.equal(monthTitle("2026-10"), "Octubre 2026");
assert.equal(monthShort("2026-10"), "Oct");
assert.equal(monthTitle("basura"), "basura");
assert.equal(prevPeriod("2026-01"), "2025-12");
assert.equal(prevPeriod("x"), null);

// Variación mensual
assert.equal(deltaText(1, undefined, "2026-10"), "sin datos del mes anterior");
assert.equal(deltaText(1, 0, "2026-10"), "sin datos del mes anterior");
assert.equal(deltaText(null, 1, "2026-10"), "sin datos del mes anterior");
assert.equal(deltaText(1.5, 1, "2026-10"), "▲ 50% vs octubre");
assert.equal(deltaText(0.5, 1, "2026-10"), "▼ 50% vs octubre");
assert.equal(deltaText(1.001, 1, "2026-10"), "= sin cambio vs octubre");

// Simulador: 100 fijo; 10 usuarios con 2 itinerarios cada uno; perUsuario 2, perItinerario 0,05
const row = { fixedCost: 100, perUsuario: 2, perItinerario: 0.05, usuariosActivos: 10, itinerarios: 20 };
assert.equal(simulateUsd(row, 40), 100 + 40 * (2 + 2 * 0.05)); // 184
assert.equal(simulateUsd({ ...row, perUsuario: null, usuariosActivos: 0 }, 40), 100); // nulos cuentan como 0

// Precio lista
const lp = { listPrice: { billTotal: 9, lambdaBilled: 0, lambdaList: 3, buckets: { usuario: 20, itinerario: 2, fixed: 90 } } };
assert.equal(listPriceOf({ detail: JSON.stringify(lp) })?.billTotal, 9);
assert.equal(listPriceOf({ detail: "{no es json" }), null);
assert.equal(listPriceOf({ detail: null }), null);
assert.equal(listPriceOf({ detail: JSON.stringify({ listPrice: { ...lp.listPrice, billTotal: "x" } }) }), null);
assert.equal(listPriceOf({ detail: JSON.stringify({ listPrice: { billTotal: 1 } }) }), null);
const lr = listPriceRow(row, lp.listPrice);
assert.equal(lr.fixedCost, 90);
assert.equal(lr.perUsuario, 2);
assert.equal(lr.perItinerario, 0.1);

// Tabla de fijos: suma por etiqueta, descarta no positivos, ordena de mayor a menor
const lines = [
  { service: "Amazon Route 53", split: { fixed: 0.5 } },
  { service: "AmazonCloudWatch", split: { fixed: 2 } },
  { service: "AmazonCloudWatch", split: { fixed: 1 } },
  { service: "Servicio raro", split: { fixed: 0.1 } },
  { service: "AWS Lambda", split: { itinerario: 1 } },
  { service: "AWS AppSync", split: { fixed: -1 } },
];
const out = fixedLinesOf({ detail: JSON.stringify({ lines }) });
assert.deepEqual(out.map((l) => l.label), ["Monitoreo, alarmas y registros (CloudWatch)", "DNS (Route 53)", "Servicio raro"]);
assert.equal(out[0]!.usd, 3);
assert.deepEqual(fixedLinesOf({ detail: JSON.stringify(lines) }).length, 3); // arreglo en la raíz
assert.deepEqual(fixedLinesOf({ detail: "mal" }), []);
assert.deepEqual(fixedLinesOf({ detail: null }), []);
console.log("awsCosts OK");
