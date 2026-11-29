// node --test scripts/altes/proves.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { extraerIp, motiusLimit } from "../../lib/limit-altes.mjs";

const peticio = caps => ({ headers: new Headers(caps) });

test("la IP no surt del que el client escriu a x-forwarded-for", () => {
  const caps = { "x-forwarded-for": "1.1.1.1, 9.9.9.9", "x-real-ip": "9.9.9.9" };
  assert.equal(extraerIp(peticio(caps)), "9.9.9.9");
  assert.equal(extraerIp(peticio({ "x-forwarded-for": "1.1.1.1, 9.9.9.9" })), "9.9.9.9");
  assert.equal(extraerIp(peticio({})), "unknown");
});

test("topalls per IP, per correu i global", () => {
  assert.deepEqual(motiusLimit({ ipCount: 5, emailCount: 2, globalCount: 39 }), []);
  assert.deepEqual(motiusLimit({ ipCount: 6, emailCount: 0, globalCount: 0 }), ["ip-limit"]);
  assert.deepEqual(motiusLimit({ ipCount: 1, emailCount: 3, globalCount: 0 }), ["email-limit"]);
  assert.deepEqual(motiusLimit({ ipCount: 1, emailCount: 0, globalCount: 40 }), ["global-limit"]);
});
