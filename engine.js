const range = (n) => Array.from({ length: n }, (_, i) => i);
function shuffle(xs, last) {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  if (a.length > 1 && a[0] === last) a.push(a.shift());
  return a;
}
const zeros = () => [0, 0, 0, 0],
  subjects = ["こくご", "さんすう", "りか", "しゃかい", "ぜんきょうか"];
function profile(name) {
  return {
    name,
    grade: 1,
    mode: 4,
    sec: 120,
    volume: 50,
    sound: true,
    coins: zeros(),
    orders: {},
    stats: Array(13).fill(0),
    run: 0,
    days: [],
    earned: [],
    owned: [],
    log: [],
  };
}
function rational(x) {
  let n,
    d,
    valid = true;
  let m = x.match(/^(\d+)(?:\.(\d+))?$/);
  if (m) {
    n = BigInt(m[1] + (m[2] || ""));
    d = 10n ** BigInt(m[2]?.length || 0);
    valid = !m[2]?.endsWith("0");
  } else {
    m = x.match(/^(?:(\d+)[と ])?(\d+)(分の|\/)(\d+)$/);
    if (!m) return;
    n = BigInt(m[3] == "/" ? m[2] : m[4]);
    d = BigInt(m[3] == "/" ? m[4] : m[2]);
    if (!d) return;
    if (m[1]) {
      const whole = BigInt(m[1]);
      valid = whole > 0n && n > 0n && n < d;
      n += whole * d;
    }
  }
  let a = n,
    b = d;
  while (b) [a, b] = [b, a % b];
  return {
    key: n / a + "/" + d / a,
    valid: valid && (d === 1n || x.includes(".") || a === 1n),
  };
}
function judge(q, inputs) {
  if (q.opts) return { ok: q.ans[0] === inputs[0], key: inputs[0] };
  if (inputs.length !== q.ans.length)
    return { error: "すべての らんを うめてね" };
  const vals = inputs.map(rational);
  if (vals.some((v) => !v)) return { error: "すうじや ぶんぼを たしかめてね" };
  const valid = vals.every(
    (v, i) => v.valid && (q.ans.length === 1 || /^\d+$/.test(inputs[i])),
  );
  return {
    key: vals.map((v) => v.key).join(","),
    ok: valid && vals.every((v, i) => v.key === rational(q.ans[i]).key),
    hint: valid
      ? ""
      : q.ans.length > 1
        ? "せいすうで こたえよう"
        : "やくぶんや さいごの 0 を たしかめよう",
  };
}
const templates = [
  [
    ["足", "引", "大小", "穴"],
    ["足", "引", "かけ", "九九", "位", "等分", "穴"],
    ["足", "引", "積", "大数", "余", "割", "小数", "分数", "位", "珠", "穴"],
  ],
  [
    ["形", "形数"],
    ["形数", "辺", "直角", "箱", "長方形"],
    ["円", "球", "三角", "正三角", "辺"],
  ],
  [
    ["時計", "長さ", "個数"],
    ["時計", "時間", "長さ", "換算", "量", "代金"],
    ["秒", "重さ", "距離", "時間", "代金"],
  ],
  [
    ["絵", "合計"],
    ["表", "表差"],
    ["棒", "棒差", "表"],
  ],
];
function generate(grade, g, id, seed = Math.floor(Math.random() * 4294967296)) {
  let state = seed;
  const args = [];
  function pick(min, max) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const v = min + Math.floor((state / 4294967296) * (max - min + 1));
    args.push(v);
    return v;
  }
  const a = pick(1, 9),
    b = pick(1, 9),
    c = pick(1, 9);
  const title = ["かずと けいさん", "かたち", "はかってみよう", "しらべよう"][
    g
  ];
  function out(q, ans, why, units = [""], fig = null, opts = null) {
    return {
      id,
      grade,
      g,
      s: 1,
      title,
      q,
      ans: [ans].flat().map(String),
      why,
      units,
      fig,
      opts,
      seed,
      args,
      rev: 1,
    };
  }
  const dec = (n) => String(n / 10);
  switch (id) {
    case "足":
    case "引":
    case "穴": {
      let x = grade === 1 ? pick(0, 10) : pick(10, grade === 2 ? 499 : 4999),
        y = grade === 1 ? pick(0, 10) : pick(10, grade === 2 ? 499 : 4999);
      if (id === "穴")
        return out(
          "□ ＋ " + y + " ＝ " + (x + y),
          x,
          x + y + " − " + y + " で もとに もどせるよ。",
        );
      if (id === "引")
        return out(
          x + y + " − " + y,
          x,
          x + " と " + y + " を あわせると " + (x + y) + "。",
        );
      return out(
        x + " ＋ " + y,
        x + y,
        grade === 1
          ? x + " から " + y + " だけ すすむよ。"
          : y +
              " を " +
              (y - (y % 10)) +
              " と " +
              (y % 10) +
              " に わけて たしても いいよ。",
      );
    }
    case "大小": {
      let x = pick(1, 109);
      return out(
        x + " と " + (x + a) + "。ちいさいのは？",
        x,
        a + " だけ ちいさいよ。",
      );
    }
    case "かけ":
      return out(
        10 + a + " × " + b,
        (10 + a) * b,
        "10 × " + b + " と " + a + " × " + b + " を たそう。",
      );
    case "大数":
      return out(
        "10000 が " + a + " こ、1000 が " + b + " こ。あわせると？",
        a * 10000 + b * 1000,
        a + "0000 ＋ " + b + "000 だよ。",
      );
    case "換算":
      return out(
        a + " cm と " + b + " mm で なん mm？",
        a * 10 + b,
        "１ cm は 10 mm。",
        ["mm"],
      );
    case "箱":
      return out(
        "さいころの かたちの はこ " + a + " こ。めんは ぜんぶで？",
        a * 6,
        "はこ １こに めんは ６まい。",
        ["まい"],
      );
    case "長方形":
      return out(
        "たて " +
          a +
          " cm、よこ " +
          (a + b) +
          " cm。４つの かどが ちょっかくの しかくは？",
        "ちょうほうけい",
        "４つの かどが ちょっかく。たてと よこは ちがう ながさ。",
        [],
        ["rect", a, a + b],
        [
          "ちょうほうけい",
          "せいほうけい",
          "ちょっかくさんかくけい",
          "ひしがた",
        ],
      );
    case "正三角":
      return out(
        "せいさんかくけいの １ぺんは " +
          a +
          " cm。３つの へんを あわせた ながさは？",
        a * 3,
        "おなじ ながさが ３ほん。",
        ["cm"],
        ["triangle", a, 1],
      );
    case "九九":
    case "積": {
      let x = grade === 2 ? a : pick(10, 999),
        y = grade === 2 ? b : pick(10, 99);
      return out(
        x + " × " + y,
        x * y,
        grade === 2
          ? x + " が " + y + " こぶん。"
          : x +
              " × " +
              (y - (y % 10)) +
              " と " +
              x +
              " × " +
              (y % 10) +
              " を たすよ。",
      );
    }
    case "位": {
      let m = grade === 2 ? 100 : 1000,
        x = pick(m, 10 * m - 1);
      return out(
        x + " の " + m + " の くらいの すうじは？",
        Math.floor(x / m),
        "ひだりはしが " + m + " の くらい。",
      );
    }
    case "珠":
      return out(
        "そろばんの かずは？",
        a * 10 + b,
        "うえの たまは ５、したは １。ひだりは 10 の くらい。",
        [""],
        ["abacus", a, b],
      );
    case "等分": {
      let d = pick(2, 4);
      return out(
        "おなじ おおきさに わけたよ。いろの ぶぶんは ぜんたいの どれだけ？",
        "1/" + d,
        d + " つの うちの １つだよ。",
        [""],
        ["parts", d],
      );
    }
    case "余": {
      let y = pick(2, 9),
        r = pick(1, y - 1);
      return out(
        a * y + r + " ÷ " + y,
        [a, r],
        y + " × " + a + " ＋ " + r + " に なるよ。",
        ["しょう", "あまり"],
      );
    }
    case "割":
      return out(a * b + " ÷ " + b, a, b + " × " + a + " ＝ " + a * b);
    case "小数": {
      let x = pick(11, 99),
        y = pick(1, 9),
        plus = c % 2;
      return out(
        dec(x) + (plus ? " ＋ " : " − ") + dec(y),
        dec(plus ? x + y : x - y),
        "0.1 が " + x + " こと " + y + " こ。こすうで かんがえよう。",
      );
    }
    case "分数": {
      let d = [5, 7, 11][pick(0, 2)],
        x = pick(2, d - 1),
        y = pick(1, x - 1),
        plus = c % 2 && x + y !== d;
      return out(
        x + "/" + d + (plus ? " ＋ " : " − ") + y + "/" + d,
        (plus ? x + y : x - y) + "/" + d,
        "ぶんぼは " + d + " の まま、うえの かずを けいさんするよ。",
      );
    }
    case "形":
    case "形数":
    case "辺": {
      const target = pick(0, id === "辺" ? 1 : 2),
        shapes = shuffleSeeded(
          pick,
          range(pick(4, 9))
            .map(() => pick(0, 2))
            .concat(target),
        ),
        names = ["さんかく", "しかく", "まる", "ごかくけい"];
      if (id === "形")
        return out(
          "★ が なかに あるのは どの かたち？",
          names[shapes[0]],
          ["かどが ３つ。", "かどが ４つ。", "かどが ないよ。"][shapes[0]],
          [],
          ["shapes", 1, ...shapes],
          names,
        );
      const count = shapes.filter((v) => v === target).length;
      return id === "辺"
        ? out(
            names[target] + " だけの へんは あわせて いくつ？",
            count * (target + 3),
            target + 3 + " ほんずつ " + count + " こぶん。",
            ["ほん"],
            ["shapes", 0, ...shapes],
          )
        : out(
            names[target] + " は いくつ？",
            count,
            "ひだりから じゅんに " + names[target] + " だけ かぞえよう。",
            ["こ"],
            ["shapes", 0, ...shapes],
          );
    }
    case "直角":
      return out(
        "せいほうけい " + a + " こ。ちょっかくは ぜんぶで？",
        4 * a,
        "１こに ４つ あるよ。",
        ["こ"],
      );
    case "円":
    case "球": {
      let r = pick(2, 90);
      return out(
        "はんけい " +
          r +
          " cm の " +
          (id === "円" ? "えん" : "きゅう") +
          "。ちょっけいは？",
        2 * r,
        "ちょっけいは はんけいの ２ばい。",
        ["cm"],
        ["circle", r],
      );
    }
    case "三角": {
      let x = pick(4, 30);
      return out(
        "３つの へんが " +
          x +
          " cm、" +
          x +
          " cm、" +
          (x + 1) +
          " cm。なまえは？",
        "にとうへんさんかくけい",
        "２つだけ ながさが おなじだね。",
        [],
        ["triangle", x],
        [
          "にとうへんさんかくけい",
          "せいさんかくけい",
          "せいほうけい",
          "ちょっかくさんかくけい",
        ],
      );
    }
    case "時計": {
      let h = pick(1, 12),
        m = pick(0, 11) * 5;
      return out(
        "なんじ なんぷん？",
        [h, m],
        "みじかい はりが じ。ながい はりは １めもり １ぷん。",
        ["じ", "ふん"],
        ["clock", h, m],
      );
    }
    case "個数":
      return out(
        "ほしが " + a + " こ。あと " + b + " こ もらうと？",
        a + b,
        "もらうと ふえるから たしざん。",
        ["こ"],
      );
    case "代金":
      return out(
        "１こ " + a * 10 + " えんの りんごを " + b + " こ かうと？",
        a * 10 * b,
        a * 10 + " × " + b + " で もとめるよ。",
        ["えん"],
      );
    case "長さ":
      return out(
        "リボンは " +
          (a + b) +
          " " +
          (grade === 1 ? "ます" : "cm") +
          " と " +
          a +
          " " +
          (grade === 1 ? "ます" : "cm") +
          "。ながさの ちがいは？",
        b,
        "ながい ほうから みじかい ほうを ひくよ。",
        [grade === 1 ? "ます" : "cm"],
        ["length", a, b],
      );
    case "時間":
      return out(
        a +
          " じ " +
          b +
          " ふんから " +
          a +
          " じ " +
          (b + c * 5) +
          " ふんまで なんぷん？",
        c * 5,
        "おわりの ふんから はじめの ふんを ひくよ。",
        ["ふん"],
      );
    case "量":
      return out(
        a + " L と " + b + " dL で なん dL？",
        a * 10 + b,
        "１ L は 10 dL。",
        ["dL"],
      );
    case "秒":
      return out(
        a + " ふん " + b + " びょうは なんびょう？",
        a * 60 + b,
        "１ぷんは 60 びょう。",
        ["びょう"],
      );
    case "重さ":
    case "距離": {
      let [u, v] = id === "重さ" ? ["kg", "g"] : ["km", "m"];
      return out(
        a + " " + u + " と " + b * 10 + " " + v + " で なん " + v + "？",
        a * 1000 + b * 10,
        "１ " + u + " は 1000 " + v + "。",
        [v],
      );
    }
    default: {
      const scale = grade === 3 ? [1, 2, 5, 10][pick(0, 3)] : 1;
      const diff = id.endsWith("差"),
        sum = id === "合計",
        fig = [
          id.startsWith("棒") ? "bars" : grade === 1 ? "dots" : "table",
          a,
          b,
          c,
          scale,
        ];
      return out(
        diff
          ? "あかと あおの こすうの ちがいは？"
          : sum
            ? "あかと あおを あわせると？"
            : "あおの ほしは いくつ？",
        (diff ? Math.abs(a - b) : sum ? a + b : b) * scale,
        diff
          ? "おおきい かずから ちいさい かずを ひこう。"
          : sum
            ? "あかと あおの かずを たそう。"
            : "あおの ところを よもう。" +
              (fig[0] === "bars" ? "１めもり " + scale + " こだよ。" : ""),
        ["こ"],
        fig,
      );
    }
  }
}
function shuffleSeeded(pick, a) {
  for (let i = a.length - 1; i > 0; i--) {
    let j = pick(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function nextQuestion(p, r) {
  const { grade, mode } = r;
  const d = (p.orders[grade + "-" + mode] ??= {
    queue: [],
    last: [],
    bags: {},
  });
  if (!d.queue.length) {
    const gs = range(4).map((s) => shuffle(range(4), d.last[s]));
    let prev = d.prev;
    for (let i = 0; i < 4; i++)
      for (const s of mode === 4 ? shuffle(range(4), prev) : [mode]) {
        d.queue.push([s, gs[s][i]]);
        prev = s;
      }
  }
  const [s, g] = d.queue.shift();
  d.prev = s;
  d.last[s] = g;
  const bag = (d.bags[s + "-" + g] ??= { ids: [] });
  const pool =
    s === 1
      ? templates[g][grade - 1]
      : bank
          .filter((q) => q.s === s && q.g === g && q.grade <= grade)
          .map((q) => q.id);
  bag.ids = bag.ids.filter((id) => pool.includes(id));
  if (!bag.ids.length) {
    bag.ids = shuffle(pool, bag.last);
    // Interleave units and grades before exhausting a large kanji collection.
    if (s !== 1) {
      const groups = new Map();
      for (const id of bag.ids) {
        const q = bank.find((v) => v.id === id),
          unit = q.title + q.grade;
        if (!groups.has(unit)) groups.set(unit, []);
        groups.get(unit).push(id);
      }
      bag.ids = [];
      while (groups.size)
        for (const [key, ids] of groups) {
          bag.ids.push(ids.shift());
          if (!ids.length) groups.delete(key);
        }
    }
  }
  const id = (bag.last = bag.ids.shift());
  if (s !== 1) return bank.find((q) => q.id === id);
  for (let i = 0; i < 100; i++) {
    const q = generate(grade, g, id),
      sig = JSON.stringify([q.q, q.fig]);
    if (
      q.ans.every((x) => rational(x)?.valid || q.opts?.includes(x)) &&
      sig !== bag.sig
    ) {
      bag.sig = sig;
      return q;
    }
  }
  throw Error("さんすうの データを つくれません");
}
function reviewList(r) {
  const bins = {};
  for (const x of r.rows)
    if (x.paid && x.tries.length > 1)
      (bins[x.q.s + "-" + x.q.g] ??= []).push(x);
  const out = [];
  while (Object.values(bins).some((a) => a.length))
    for (const b of Object.values(bins)) if (b.length) out.push(b.shift());
  return out;
}
const marks = [1, 3, 10, 30, 100, 300, 1000],
  axes = [
    "いっぱつせいかい",
    "せいかい",
    "べんきょうした ひ",
    "10もん れんぞく",
    "さいごまで プレイ",
    ...subjects
      .slice(0, 4)
      .flatMap((x) => [x + "・いっぱつ", x + "・せいかい"]),
  ];
function prize(i, j) {
  const item =
    i === 0
      ? [
          "かみかざり",
          "うわぎ",
          "ボトムス",
          "くつ",
          "まほうの つえ",
          "きねんコーデ",
          "1000もんコーデ",
        ][j]
      : i === 2
        ? ["", "", "ランプ", "ほんだな", "ソファ", "ベッド", "へやかざり"][j]
        : i === 3
          ? [
              "",
              "きねんの うわぎ",
              "",
              "きねんの つえ",
              "",
              "れんぞくコーデ",
              "",
            ][j]
          : i >= 5 && j === (i % 2 ? 5 : 4)
            ? axes[i] + "の かぐ"
            : "";
  return { item, amount: i === 0 ? 16 * 2 ** j : 16 };
}
function count(p, r, i) {
  const j = marks.indexOf(++p.stats[i]);
  if (j < 0) return;
  const id = i + "-" + j;
  if (p.earned.includes(id)) return;
  p.earned.push(id);
  r.badges.push(id);
  const { item, amount } = prize(i, j);
  for (let k = 0; k < 4; k++) {
    p.coins[k] += amount;
    r.bonus[k] += amount;
    if (item)
      for (const part of j === 6 && i === 0
        ? range(5)
        : item.includes("コーデ")
          ? [1, 2, 3]
          : [0])
        p.owned.push(id + "-" + k + "-" + part);
  }
}
function answer(p, r, input) {
  const x = r.rows.at(-1);
  if (x.paid) return;
  const z = judge(x.q, input),
    first = !x.tries.length,
    s = x.q.s,
    now = new Date();
  x.tries.push({ ...z, input, at: now.toISOString() });
  if (!z.ok) {
    if (!r.review && first) p.run = 0;
    return z;
  }
  const mistakes = new Set(
    x.tries.filter((t) => !t.ok && !t.error).map((t) => t.key),
  ).size;
  x.paid =
    (16 * r.grade * (r.mode === 4 ? 3 : s === 1 ? 2 : 1)) /
    2 ** Math.min(2, mistakes);
  p.coins[s] += x.paid;
  r.gain[s] += x.paid;
  if (!r.review) {
    count(p, r, 1);
    count(p, r, 6 + 2 * s);
    if (first) {
      count(p, r, 0);
      count(p, r, 5 + 2 * s);
      if (++p.run === 10) {
        count(p, r, 3);
        p.run = 0;
      }
    }
    x.date = new Date(+now - now.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
    x.zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!p.days.includes(x.date)) {
      p.days.push(x.date);
      count(p, r, 2);
    }
  }
  return z;
}
