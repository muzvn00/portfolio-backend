// A name is seen by everybody on the site, so not everything can be one.
// No list is complete: a visitor can also choose to see nobody.
const longest = 16;

/** How a name sounds, whatever is done to its letters. */
const sound = (text) =>
  text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/\p{M}|ـ/gu, "")
    .replace(/[013457@$!]/g, (sign) => "oieastasi"["013457@$!".indexOf(sign)])
    .replace(/[أإآ]/g, "ا");
/** The same without gaps and without letters that are held down. */
const tight = (text) =>
  sound(text)
    .replace(/[^\p{L}]/gu, "")
    .replace(/(.)\1+/gu, "$1");

/** These are recognised anywhere, also inside another word. */
const anywhere = [
  "fuck", "fuk", "shit", "bitch", "cunt", "nigger", "nigga", "faggot", "whore", "slut", "pussy", "porn",
  "penis", "vagina", "dildo", "blowjob", "rapist", "pedophil", "hitler", "nazi", "motherf", "asshole", "bastard",
  "putain", "salope", "connard", "encule", "batard", "niquer", "nique", "pute", "puta", "mierda", "pendejo", "cabron",
  "zamel", "9ahba", "kahba", "qahba", "tabon", "zebi",
  "قحب", "زامل", "شرموط", "طبون", "كسمك", "منيوك", "نيك", "زبي", "عاهر",
].map(tight);
/** These only as a word of their own: "class" and "Dickens" are fine. */
const alone = new Set(
  ["ass", "dick", "cock", "cum", "fag", "sex", "sexe", "rape", "tits", "anal", "anus", "bite", "con", "pd", "kkk", "zeb", "zab", "coño", "زب", "كس", "طيز", "خرا"].map(tight)
);
/** The people of these worlds. */
const taken = new Set(["Anas", "Masti", "Anas Masti", "Muzvn", "Muzvn00", "Muzvnoo", "Admin"].map(tight));

/** The name as others will see it, or nothing if it cannot be shown. */
export function asName(wish) {
  if (typeof wish !== "string") return "";
  const name = Array.from(
    wish
      .slice(0, 200)
      .normalize("NFKC")
      // Dots and slashes go too, so no name is a link.
      .replace(/[^\p{L}\p{M}\p{N} '_-]/gu, "")
      .replace(/(\p{M}{2})\p{M}+/gu, "$1")
      .replace(/\s+/g, " ")
      .trim()
  )
    .slice(0, longest)
    .join("")
    .trim();
  if (!/[\p{L}\p{N}]/u.test(name)) return "";
  const whole = tight(name);
  if (taken.has(whole)) return "";
  // Also as it was typed: a $ is gone from the name, but it was meant as an s.
  if (anywhere.some((word) => whole.includes(word) || tight(wish.slice(0, 200)).includes(word))) return "";
  // A plain number is only a number, even if 45 could be read as letters.
  const bad = (word) => /\p{L}/u.test(word) && alone.has(tight(word));
  if (bad(name) || name.split(/[ '_-]/).some(bad)) return "";
  return name;
}
