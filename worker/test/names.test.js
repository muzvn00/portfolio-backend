import assert from "node:assert/strict";
import { test } from "node:test";
import { asName } from "../src/names.js";

test("ordinary names stay as they are", () => {
  for (const name of ["Altair 27", "Vega 45", "Rigel 55", "Anas B", "Dickens", "Cassandra", "O'Neil", "Constance", "يوسف", "فاطمة الزهراء", "Zoë", "李雷"])
    assert.equal(asName(name), name);
});
test("a name is short, on one line and never a link", () => {
  assert.equal(asName("  a   b\n c "), "a b c");
  assert.equal(asName("x".repeat(500)), "x".repeat(16));
  assert.equal(asName("www.spam.com/a"), "wwwspamcoma");
  assert.equal(asName("<b>hi</b>"), "bhib");
  assert.equal(asName("a\u0301\u0301\u0301\u0301\u0301b".normalize("NFD")).length < 7, true);
});
test("nobody is called by a slur or by the owner's name", () => {
  for (const name of ["Fuck you", "f u c k", "FUUUCK", "sh1t", "$hit", "fück", "p.o.r.n", "big ass", "zamel", "قحبة", "ز ا م ل", "Muzvn00", "muzvnoo", "ANAS", "Anas Masti", "4nas", "admin", "", "   ", "...", null, 7])
    assert.equal(asName(name), "", String(name));
});
