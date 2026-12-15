import { strict as assert } from "node:assert";
import { groupByZone, isHttp, mapsUrl, osmEmbedUrl, stopsOfLine } from "../src/pages/private/Admin/transport/transportLib";

const g = groupByZone([{ zona: "Zona Oeste" }, { zona: null }, { zona: "Centro" }, { zona: "Zona Sur" }, { zona: "Otra" }, { zona: "Centro" }]);
assert.deepEqual(g.map(([z, r]) => [z, r.length]), [["Zona Sur", 1], ["Centro", 2], ["Zona Oeste", 1], ["Otra", 1], ["Sin zona", 1]]);
const stops = [{ id: "a", destinoId: "d", codigo: "a", nombre: "A" }, { id: "b", destinoId: "d", codigo: "b", nombre: "B" }];
const ls = [{ id: "1", lineId: "L", stopId: "b", orden: 2 }, { id: "2", lineId: "L", stopId: "a", orden: 1 }, { id: "3", lineId: "X", stopId: "a", orden: 1 }, { id: "4", lineId: "L", stopId: "zz", orden: 3 }];
assert.deepEqual(stopsOfLine("L", ls, stops).map((x) => x.stop.id), ["a", "b"]);
assert.ok(isHttp("") && isHttp("https://a.co") && !isHttp("ftp://x") && !isHttp("a.co"));
assert.equal(mapsUrl(-22.9, -43.2), "https://www.google.com/maps/search/?api=1&query=-22.9,-43.2");
assert.equal(mapsUrl(null, -43.2), null);
assert.equal(mapsUrl(95, 0), null);
assert.ok(osmEmbedUrl(-22.9, -43.2)!.includes("marker=-22.9,-43.2"));
assert.equal(osmEmbedUrl(undefined, undefined), null);
console.log("transportLib OK");
