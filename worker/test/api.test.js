// Asks the running backend, see compose.yaml.
import assert from "node:assert/strict";
import { test } from "node:test";

const base = (process.env.API ?? "http://localhost:8787") + "/api/v1";
const key = { "Api-Key-Access": "local-test" };
const letter = { first_name: " Sara ", last_name: "Test", phone: "+212 600 000 000", email: "sara@example.com", message: "A letter from the tests." };
const post = (body, headers = key) =>
  fetch(base + "/contact", { method: "POST", headers, body: typeof body === "string" ? body : JSON.stringify(body) });

test("nothing is said without the key", async () => {
  for (const path of ["", "/content", "/resume", "/contact"]) assert.equal((await fetch(base + path)).status, 401);
  assert.equal((await post(letter, {})).status, 401);
  assert.equal((await post(letter, { "Api-Key-Access": "wrong" })).status, 401);
});
test("the content has its three lists and no database ids", async () => {
  const answer = await fetch(base + "/content", { headers: key });
  assert.equal(answer.status, 200);
  const content = await answer.json();
  assert.deepEqual(Object.keys(content), ["projects", "skills", "about"]);
  for (const row of Object.values(content).flat()) assert.ok(!("_id" in row) && !("order" in row));
});
test("a letter is stored, and one that makes no sense is not", async () => {
  const answer = await post(letter);
  assert.equal(answer.status, 200);
  const stored = await answer.json();
  assert.equal(stored.first_name, "Sara");
  assert.match(stored._id, /^[0-9a-f]{24}$/);
  for (const wrong of ["{", "null", { ...letter, email: "no" }, { ...letter, admin: true }, { ...letter, message: "short" }, { ...letter, email: { $ne: 1 } }])
    assert.equal((await post(wrong)).status, 400);
  assert.equal((await post("x".repeat(200_000))).status, 413);
});
test("the CV is a file to keep", async () => {
  const answer = await fetch(base + "/resume", { headers: key });
  assert.equal(answer.headers.get("content-type"), "application/pdf");
  assert.match(answer.headers.get("content-disposition"), /masti_anas_cv\.pdf/);
  assert.equal(Buffer.from(await answer.arrayBuffer()).subarray(0, 4).toString(), "%PDF");
});
