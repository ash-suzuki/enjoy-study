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
  // Upgrading in mid-pass adds each new item only once and preserves the
  // order of the old remainder, including after restoring a previous backup.
  for (const s of [0, 2, 3]) {
    const p = profile("returning");
    const grade = 4;
    const eligible = bank.filter(
      (q) => q.grade <= grade && q.s === s && q.g === 0,
    );
    const old = eligible
      .filter((q) => !q.practice && !q.group)
      .slice(-3)
      .map((q) => q.id);
    const added = eligible.filter((q) => q.practice || q.group).map((q) => q.id);
    const bag = { ids: [...old] };
    p.orders[grade + "-" + s] = {
      last: [],
      queue: [
        [s, 0],
        [s, 0],
      ],
      bags: { [s + "-0"]: bag },
    };
    const get = () => nextQuestion(p, { grade, mode: s }).id;
    const upgraded = [get(), get(), ...bag.ids];
    assert.equal(upgraded.length, added.length + old.length);
    assert.deepEqual(new Set(upgraded), new Set([...added, ...old]));
    assert.deepEqual(
      upgraded.filter((id) => old.includes(id)),
      old,
    );
  }
  const sides = new Set();
  for (let seed = 0; seed < 3000; seed += 100) {
    const large = generate(6, 1, "拡大", seed);
    const small = generate(6, 1, "縮小", seed);
    const axes = generate(6, 1, "対称", seed);
    const n = +axes.ans[0];
    sides.add(n);
    assert(large.q.includes("正方形") && small.q.includes("正方形"));
    assert.equal(+large.ans[0], n * n);
    assert.equal(+small.ans[0] * n, parseInt(small.q.match(/(\d+) cm/)[1]));
    assert.equal(axes.q.includes("正方形"), n === 4);
    for (const q of [large, small, axes])
      assert.deepEqual(generate(6, 1, q.id, seed, true).ans, q.ans);
  }
  assert.equal(sides.size, 9);
  const numeric = { ans: ["3/2"] };
  for (const x of ["1.5", "3/2", "1と2分の1", "1 1/2", "2分の3"])
    assert(judge(numeric, [x]).ok, x);
  for (const x of ["1.50", "6/4", "0と2分の3", "1 2/4"])
    assert(!judge(numeric, [x]).ok);
  assert(judge(numeric, ["1/0"]).error);
  assert(!judge({ ans: ["2", "1"] }, ["2/1", "1"]).ok);
  let n = 0;
  assert.deepEqual(grades, [1, 2, 3, 4, 5, 6]);
  for (const grade of grades) {
    const fresh = profile("new");
    for (let i = 0; i < 16; i++) {
      assert.equal(nextQuestion(fresh, { grade, mode: 4 }).grade, grade);
    }
    for (let g = 0; g < 4; g++) {
      const set = new Set();
      for (const id of templates[g][grade - 1])
        for (let seed = 0; seed < 500; seed++) {
          const q = generate(grade, g, id, seed * 27011);
          const [kind, x, y, z, k] = q.fig ?? [];
          if (kind === "table" && id === "表") {
            assert.equal(q.ans[0], String(y * k));
            const values = Array.from(
              diagram(q.fig).matchAll(/<text [^>]*>([0-9]+)<\/text>/g),
              (m) => m[1],
            );
            assert.equal(values[1], q.ans[0]);
          }
          if (kind === "height") {
            assert.equal(Number(q.ans[0]), ((x + z) * y) / 2);
            if (id === "台形") assert.notEqual(x, z);
          }
          if (kind === "trend")
            assert.equal(Number(q.ans[0]), id === "折線" ? y : y - x);
          if (id === "余") {
            const [dividend, divisor] = q.q.split(" ÷ ").map(Number);
            assert.deepEqual(q.ans, [
              String(Math.floor(dividend / divisor)),
              String(dividend % divisor),
            ]);
          }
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

  const numericRow = row();
  r.rows.push(numericRow);
  for (const value of ["1", "1", "1.0", "2/2", "1/0", "3"]) {
    answer(p, r, [value]);
    assert(!canGiveUp(numericRow));
  }
  assert.equal(distinctMistakes(numericRow), 2);
  for (const value of ["4", "5"]) {
    answer(p, r, [value]);
    assert(canGiveUp(numericRow));
  }
  answer(p, r, ["2"]);
  assert.equal(numericRow.paid, 24);
  assert(!canGiveUp(numericRow));

  const choiceRow = row();
  choiceRow.q.opts = ["2", "3", "4", "5"];
  r.rows.push(choiceRow);
  for (const value of ["3", "4", "5"]) answer(p, r, [value]);
  assert(!canGiveUp(choiceRow));
  answer(p, r, ["2"]);
  assert.equal(choiceRow.paid, 24);
  console.log(
    bank.length,
    "questions;",
    n,
    "math samples; rotation, rewards and review OK",
  );
}
