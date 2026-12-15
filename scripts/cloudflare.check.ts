import { strict as assert } from "node:assert";
import { dailySeries, levelOf, parseDetail, percent } from "../src/pages/private/Admin/cloudflare/cloudflareLib";

assert.equal(levelOf(5, null), "ok");
assert.equal(levelOf(14, 20), "warning");
assert.equal(levelOf(18, 20), "critical");
assert.equal(percent(30, 20), 100);
assert.equal(percent(5, null), 0);
assert.equal(parseDetail("no es json"), null);
assert.equal(parseDetail(null), null);
assert.equal(parseDetail('{"x":1}'), null);
assert.equal(parseDetail('{"products":[]}')?.alerts.length, 0);
assert.deepEqual(dailySeries({ "2026-12-13": 3, "2026-12-15": 150 }), [{ day: "2026-12-13", count: 3 }, { day: "2026-12-14", count: 0 }, { day: "2026-12-15", count: 150 }]);
console.log("cloudflare OK");
