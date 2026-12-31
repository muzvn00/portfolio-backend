// Opens real connections to the running backend, see compose.yaml.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { setTimeout as rest } from "node:timers/promises";

const url = (process.env.API ?? "http://localhost:8787").replace("http", "ws") + "/visitors";
const site = "http://localhost:3001";
let open = [];
afterEach(async () => {
  open.forEach((socket) => socket.close());
  open = [];
  await rest(150);
});

/** Comes in, and keeps everything it hears. */
async function visit(about, origin = site) {
  const socket = new WebSocket(url, { headers: { Origin: origin } });
  open.push(socket);
  const heard = [];
  const closed = new Promise((done) => socket.addEventListener("close", ({ code }) => done(code)));
  socket.addEventListener("message", ({ data }) => heard.push(data === "pong" ? data : JSON.parse(data)));
  await new Promise((done, fail) => {
    socket.addEventListener("open", done);
    socket.addEventListener("error", () => fail(new Error("refused")));
  });
  const say = (what) => socket.send(typeof what === "string" ? what : JSON.stringify(what));
  const hear = async (wanted) => {
    for (let i = 0; i < 60; i++) {
      const found = heard.find(wanted);
      if (found) return found;
      await rest(25);
    }
    throw new Error("Never heard it. Heard: " + JSON.stringify(heard));
  };
  if (about) say({ place: "gate", at: [0, 0], look: { hat: "fez" }, ...about });
  return { socket, heard, closed, say, hear, you: about && (await hear((m) => m.you)) };
}

test("visitors hear who is there, who comes and who leaves", async () => {
  const one = await visit({ name: "Vega 12" });
  assert.deepEqual([one.you.name, one.you.others], ["Vega 12", []]);
  const two = await visit({ name: "Altair 27", place: "anas" });
  assert.deepEqual(two.you.others, [{ id: one.you.you, name: "Vega 12", look: { hat: "fez" }, place: "gate", at: [0, 0] }]);
  assert.equal((await one.hear((m) => m.visitor)).visitor.place, "anas");
  two.socket.close();
  assert.equal((await one.hear((m) => m.gone)).gone, two.you.you);
});
test("a step is heard in the same place only", async () => {
  const [one, near, far] = await Promise.all([visit({ name: "A1", place: "anas" }), visit({ name: "B2", place: "anas" }), visit({ name: "C3", place: "anas/skills" })]);
  one.say([1.23456, -2, 3, 0.5]);
  assert.deepEqual(await near.hear(Array.isArray), [one.you.you, 1.235, -2, 3, 0.5]);
  await rest(150);
  assert.ok(!far.heard.some(Array.isArray) && !one.heard.some(Array.isArray));
});
test("a name that cannot be shown is replaced, or the old one stays", async () => {
  const one = await visit({ name: "Muzvn00" });
  assert.match(one.you.name, /^Guest \d\d$/);
  const two = await visit({ name: "Rigel 9" });
  two.say({ name: "sh1t", place: "gate" });
  assert.equal((await two.hear((m) => m.you && !m.others)).name, "Rigel 9");
});
test("other sites, nonsense and floods are turned away", async () => {
  await assert.rejects(visit(null, "https://example.com"));
  for (const nonsense of ["{", "7", "x".repeat(700)]) {
    const one = await visit(null);
    one.say(nonsense);
    assert.equal(await one.closed, 1008);
  }
  const one = await visit({ name: "Fast" });
  for (let i = 0; i < 100; i++) one.say([i, 0]);
  assert.equal(await one.closed, 1008);
});
test("a wrong step is left out", async () => {
  const [one, two] = await Promise.all([visit({ name: "A1" }), visit({ name: "B2" })]);
  for (const wrong of [["a", 1], [1], [null, 2], [1e9, 0], [1, 2, 3, 4, 5, 6, 7]]) one.say(wrong);
  one.say([5, 5]);
  assert.deepEqual(await two.hear(Array.isArray), [one.you.you, 5, 5]);
});
test("a ping is answered", async () => {
  const one = await visit({ name: "A1" });
  one.say("ping");
  await one.hear((m) => m === "pong");
});
