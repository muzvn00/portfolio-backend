import { DurableObject } from "cloudflare:workers";
import { asName } from "./names.js";

// Whoever is on the site right now. Nothing is written down: a visitor is a
// WebSocket, and what it said about itself goes when it goes.
//
// A visitor sends
//   {name, look, place, at}   once, and again when one of them changes
//   [x, z, facing, speed]     while moving and not alone in a place
// and hears
//   {you, name, others}       after the first message, and {you, name} after a change
//   {visitor}                 somebody came, changed or went somewhere else
//   [id, x, z, facing, speed] somebody in the same place moved
//   {gone}                    somebody left

const most = 60;
/** A family or an office shares one address. */
const mostTogether = 12;
/** Messages in one second. The site sends 8. */
const fastest = 40;

const asPlace = (place) => (typeof place === "string" && /^[a-z0-9/-]{1,40}$/.test(place) ? place : "gate");
const asAt = (at) =>
  Array.isArray(at) && at.length > 1 && at.length < 7 && at.every((n) => Number.isFinite(n) && Math.abs(n) < 1000)
    ? at.map((n) => Math.round(n * 1000) / 1000)
    : null;
/** Words and switches only. The site decides what they mean. */
const asLook = (look) =>
  Object.fromEntries(
    Object.entries(look && typeof look === "object" ? look : {})
      .filter(([key, value]) => /^[a-z]{1,12}$/.test(key) && (typeof value === "boolean" || /^[a-z]{1,12}$/.test(value)))
      .slice(0, 10)
  );

export class Visitors extends DurableObject {
  #pace = new WeakMap();

  constructor(ctx, env) {
    super(ctx, env);
    // Answered without waking this object up.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  fetch(request) {
    const address = request.headers.get("CF-Connecting-IP") || "unknown";
    if (this.ctx.getWebSockets().length >= most || this.ctx.getWebSockets(address).length >= mostTogether)
      return Response.json({ message: "The room is full." }, { status: 503 });
    const { 0: theirs, 1: ours } = new WebSocketPair();
    this.ctx.acceptWebSocket(ours, [address]);
    return new Response(null, { status: 101, webSocket: theirs });
  }

  webSocketMessage(socket, message) {
    const said = this.#hear(socket, message);
    if (!said) return socket.close(1008, "Not understood");
    const me = socket.deserializeAttachment();
    if (Array.isArray(said)) {
      const at = asAt(said);
      if (me && at) this.#tell(socket, [me.id, ...at], me.place);
      return;
    }
    const visitor = {
      id: me?.id ?? crypto.getRandomValues(new Uint32Array(1))[0],
      name: asName(said.name) || me?.name || `Guest ${10 + Math.floor(Math.random() * 90)}`,
      look: asLook(said.look),
      place: asPlace(said.place),
      at: asAt(said.at),
    };
    socket.serializeAttachment(visitor);
    const you = { you: visitor.id, name: visitor.name };
    socket.send(JSON.stringify(me ? you : { ...you, others: this.#others(socket).map(([, other]) => other) }));
    this.#tell(socket, { visitor });
  }

  webSocketClose(socket) {
    this.#leave(socket);
  }
  webSocketError(socket) {
    this.#leave(socket);
  }

  #leave(socket) {
    const me = socket.deserializeAttachment();
    if (me) this.#tell(socket, { gone: me.id });
  }

  /** What was said, if it is short, slow and makes sense. */
  #hear(socket, message) {
    const second = Math.floor(Date.now() / 1000);
    const pace = this.#pace.get(socket);
    const count = pace?.second === second ? pace.count + 1 : 1;
    this.#pace.set(socket, { second, count });
    if (count > fastest || typeof message !== "string" || message.length > 600) return null;
    try {
      const said = JSON.parse(message);
      return typeof said === "object" ? said : null;
    } catch {
      return null;
    }
  }

  /** Everybody else who has said who they are. */
  #others(socket) {
    return this.ctx
      .getWebSockets()
      .filter((other) => other !== socket && other.readyState === WebSocket.OPEN)
      .map((other) => [other, other.deserializeAttachment()])
      .filter(([, visitor]) => visitor);
  }

  #tell(socket, what, place) {
    const message = JSON.stringify(what);
    for (const [other, visitor] of this.#others(socket)) if (!place || visitor.place === place) other.send(message);
  }
}
