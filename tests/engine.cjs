const assert = require("node:assert/strict"),
  fs = require("node:fs");
const code = ["questions", "engine", "figures"]
  .map((f) => fs.readFileSync(f + ".js", "utf8"))
  .join("\n");
new Function("assert", code + "\n(" + test.toString() + ")(assert)")(assert);
function test(assert) {
  for (const q of bank) {
    assert.equal(new Set(q.opts).size, 4);
    assert.equal(q.opts.filter((v) => judge(q, [v]).ok).length, 1);
    assert(q.why);
  }
  const numeric = { ans: ["3/2"] };
  for (const x of ["1.5", "3/2", "1と2分の1", "1 1/2", "2分の3"])
    assert(judge(numeric, [x]).ok, x);
  for (const x of ["1.50", "6/4", "0と2分の3", "1 2/4"])
    assert(!judge(numeric, [x]).ok);
  assert(judge(numeric, ["1/0"]).error);
  assert(!judge({ ans: ["2", "1"] }, ["2/1", "1"]).ok);
  let n = 0;
  for (let grade = 1; grade <= 3; grade++) {
    for (let g = 0; g < 4; g++) {
      const set = new Set();
      for (const id of templates[g][grade - 1])
        for (let seed = 0; seed < 500; seed++) {
          const q = generate(grade, g, id, seed * 27011);
          if (q.opts) {
            assert.equal(new Set(q.opts).size, 4);
            assert.equal(q.opts.filter((v) => judge(q, [v]).ok).length, 1);
          }
          assert(judge(q, q.ans).ok, JSON.stringify(q));
          assert.deepEqual(generate(grade, g, id, q.seed), q);
          assert(!/NaN|undefined/.test(diagram(q.fig)));
          set.add(JSON.stringify([q.q, q.fig]));
          n++;
        }
      assert(set.size >= 20);
    }
    for (let mode = 0; mode < 5; mode++) {
      const p = profile("a"),
        r = { grade, mode },
        last = {},
        bags = {};
      for (let i = 0; i < 150; i++) {
        const cycle = range(mode === 4 ? 16 : 4).map(() => nextQuestion(p, r));
        assert.equal(
          new Set(cycle.map((q) => q.s + "-" + q.g)).size,
          cycle.length,
        );
        for (let j = 0; j < cycle.length; j += 4)
          assert.equal(
            new Set(cycle.slice(j, j + 4).map((q) => q.s)).size,
            mode === 4 ? 4 : 1,
          );
        for (const q of cycle) {
          assert(q.grade <= grade);
          assert.notEqual(last[q.s], q.g);
          last[q.s] = q.g;
          if (q.s === 1) continue;
          const key = q.s + "-" + q.g,
            bag = (bags[key] ??= new Set());
          assert(!bag.has(q.id));
          bag.add(q.id);
          if (
            bag.size ===
            bank.filter((t) => t.grade <= grade && q.g === t.g && q.s === t.s)
              .length
          )
            bag.clear();
        }
      }
    }
  }
  const p = profile("x"),
    r = {
      grade: 2,
      mode: 4,
      rows: [],
      badges: [],
      gain: zeros(),
      bonus: zeros(),
    };
  const row = () => ({ tries: [], q: { s: 1, ans: ["2"] }, paid: 0 });
  for (let i = 0; i < 10; i++) {
    r.rows.push(row());
    answer(p, r, ["2"]);
    answer(p, r, ["2"]);
  }
  assert.equal(p.stats[3], 1);
  assert.equal(p.stats[0], 10);
  assert.equal(p.stats[2], 1);
  r.rows.push(row());
  for (const x of ["0/0", "1", "2/2", "2"]) answer(p, r, [x]);
  assert.equal(r.rows.at(-1).paid, 48);
  r.rows.push(row());
  for (const x of ["1/0", "2"]) answer(p, r, [x]);
  assert.equal(r.rows.at(-1).paid, 96);
  assert.equal(reviewList(r).length, 2);
  r.review = true;
  r.rows.push(row());
  answer(p, r, ["2"]);
  assert.equal(p.stats[1], 12);
  console.log(
    bank.length,
    "questions;",
    n,
    "math samples; rotation, rewards and review OK",
  );
}
