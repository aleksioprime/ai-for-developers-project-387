import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { server } from "../src/server.ts";

test("HTTP server responds", async (t) => {
  const app = server().listen(0, "127.0.0.1");
  t.after(() => {
    app.close();
  });
  await once(app, "listening");
  const addr = app.address();
  assert(addr && typeof addr !== "string");
  const response = await fetch(`http://127.0.0.1:${addr.port}/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
});
