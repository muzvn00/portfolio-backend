import { DurableObject } from "cloudflare:workers";
import { MongoClient } from "mongodb";
import { contactSchema } from "./contact.js";

const refuse = (status, message) => Response.json({ message }, { status });

// One collection each, one row for each thing the site shows.
const collections = ["projects", "skills", "about"];
const last = (row) => (typeof row.order === "number" ? row.order : Infinity);
// Rows without an order come last, in the order they were added.
const byOrder = (a, b) => (last(a) === last(b) ? 0 : last(a) - last(b));

const quarter = 15 * 60 * 1000;
const lettersAQuarter = 60;
const longestLetter = 100 * 1024;

/** Everything that talks to MongoDB. There is one of these. */
export class Database extends DurableObject {
  async fetch(request) {
    try {
      return request.method === "POST" ? await this.#contact(request) : await this.#content();
    } catch (error) {
      console.error("The database did not answer:", error.name);
      return refuse(503, "The database is unavailable.");
    }
  }

  /** Connects for one piece of work. An open connection would keep this object awake, and that is what the free plan counts. */
  async #use(work) {
    const client = new MongoClient(this.env.DB_URL, { serverSelectionTimeoutMS: 5000, maxPoolSize: 3 });
    try {
      return await work(client.db());
    } finally {
      this.ctx.waitUntil(client.close().catch(() => {}));
    }
  }

  async #content() {
    const rows = await this.#use((db) =>
      Promise.all(collections.map((name) => db.collection(name).find().sort({ _id: 1 }).limit(200).toArray()))
    );
    return Response.json(
      Object.fromEntries(
        collections.map((name, index) => [name, rows[index].sort(byOrder).map(({ _id, order, ...row }) => row)])
      )
    );
  }

  async #contact(request) {
    const body = await request.text();
    if (body.length > longestLetter) return refuse(413, "This message is too long.");
    let letter;
    try {
      letter = await contactSchema.validateAsync(JSON.parse(body));
    } catch {
      return refuse(400, "Invalid contact details.");
    }
    if (!this.#reserve()) return refuse(429, "Contact limit reached. Please try again later.");
    const now = new Date();
    const row = { ...letter, createdAt: now, updatedAt: now, __v: 0 };
    await this.#use((db) => db.collection("contacts").insertOne(row));
    return Response.json(row);
  }

  /** A quarter of an hour takes so many letters and no more, whoever sends them. */
  #reserve() {
    const now = Math.floor(Date.now() / quarter);
    const { kv } = this.ctx.storage;
    const budget = kv.get("letters");
    const used = budget?.quarter === now ? budget.used : 0;
    if (used >= lettersAQuarter) return false;
    kv.put("letters", { quarter: now, used: used + 1 });
    return true;
  }
}
