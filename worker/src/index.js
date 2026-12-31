export { Database } from "./database.js";
export { Visitors } from "./visitors.js";

const refuse = (status, message) => Response.json({ message }, { status });

/** The CV, as a download. */
async function resume(request, env) {
  const file = await env.FILES.fetch(new URL("/masti_anas_cv.pdf", request.url));
  const answer = new Response(file.body, file);
  answer.headers.set("Content-Disposition", 'attachment; filename="masti_anas_cv.pdf"');
  return answer;
}

export default {
  // A request gets 10 ms of work here on the free plan, an object 30 seconds.
  // So this only opens doors: the database and the visitors live in objects.
  async fetch(request, env) {
    const path = new URL(request.url).pathname.replace(/\/$/, "");
    if (path === "/visitors") {
      if (request.headers.get("Upgrade") !== "websocket") return refuse(426, "Expected a WebSocket.");
      if (!env.SITES.split(" ").includes(request.headers.get("Origin"))) return refuse(403, "Forbidden");
      return env.VISITORS.getByName("all").fetch(request);
    }
    if (path !== "/api/v1" && !path.startsWith("/api/v1/")) return refuse(404, "Not found");
    if (!env.API_KEY || request.headers.get("Api-Key-Access") !== env.API_KEY)
      return refuse(401, "Unauthorized");
    switch (`${request.method} ${path.slice("/api/v1".length)}`) {
      case "GET ":
        return new Response("Api V1 is running. Visit: https://www.anasmasti.com");
      case "GET /resume":
        return resume(request, env);
      case "GET /content":
      case "POST /contact":
        return env.DATABASE.getByName("main").fetch(request);
      default:
        return refuse(404, "Not found");
    }
  },
};
