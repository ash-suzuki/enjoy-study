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
const grades = [1, 2, 3, 4, 5, 6];
const templates = [
  [
    ["足", "引", "大小", "穴", "十束"],
    ["足", "引", "かけ", "九九", "位", "等分", "穴", "一万"],
    [
      "足",
      "引",
      "積",
      "大数",
      "余",
      "割",
      "小数",
      "分数",
      "位",
      "珠",
      "穴",
      "一億",
    ],
    [
      "億兆",
      "概数",
      "筆算",
      "余",
      "括弧",
      "千分",
      "小数倍",
      "小数割",
      "同分母",
      "帯分数",
      "位",
    ],
    [
      "小数積",
      "小数商",
      "約数",
      "倍数",
      "異分母",
      "分数差",
      "余",
      "概数",
      "位",
    ],
    ["分数積", "分数商", "混合", "文字式", "逆数", "余", "約数", "倍数", "位"],
  ],
  [
    ["形", "形数", "敷石"],
    ["形数", "辺", "直角", "箱", "長方形", "四角周"],
    ["円", "球", "三角", "正三角", "辺", "三角周"],
    ["面積", "周長", "平行", "角度", "立方体"],
    [
      "三角面積",
      "ひし形",
      "平行面積",
      "台形",
      "多角形",
      "合同",
      "体積",
      "円周",
    ],
    ["円面積", "円柱", "角柱", "拡大", "縮小", "対称", "概形", "点対称"],
  ],
  [
    ["時計", "長さ", "個数", "残数"],
    ["時計", "時間", "長さ", "換算", "量", "代金", "日数", "容積"],
    ["秒", "重さ", "距離", "時間", "代金", "分秒"],
    ["面積換算", "変化", "単価", "何倍"],
    ["速さ", "道のり", "時間数", "百分率", "割引", "単位量", "比例表"],
    ["比", "比配分", "比例", "反比例", "縮尺", "距離速", "分数倍"],
  ],
  [
    ["絵", "合計", "絵差"],
    ["表", "表差", "表計"],
    ["棒", "棒差", "表", "二表"],
    ["折線", "折差", "二表", "二合"],
    ["平均", "逆平均", "帯図", "円図"],
    ["中央値", "偶数中央", "最頻値", "範囲", "組合", "順列", "度数"],
  ],
];
function generate(grade, g, id, seed = Math.floor(Math.random() * 4294967296), legacy = false) {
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
  const title =
    grade >= 4
      ? [
          "数[かず]と 計算[けいさん]",
          "図形[ずけい]",
          "変化[へんか]と 関係[かんけい]",
          "データの 活用[かつよう]",
        ][g]
      : ["かずと けいさん", "かたち", "はかってみよう", "しらべよう"][g];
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
  const gcd = (x, y) => (y ? gcd(y, x % y) : x);
  function frac(n, d) {
    const t = gcd(n, d);
    return t === d ? String(n / d) : n / t + "/" + d / t;
  }
  const A = a + 2,
    B = b + 2,
    C = c + 2;
  const mathCounter = (n) =>
    /3$/.test(n) ? "ぼん" : /[0168]$/.test(n) ? "ぽん" : "ほん";
  const minute = (n) => (/[013468]$/.test(n) ? "ぷん" : "ふん");
  const area = "面積[めんせき]",
    volume = "体積[たいせき]",
    length = "長[なが]さ";
  switch (id) {
    case "帯分数": {
      const d = pick(3, 9);
      return out(
        `${a}と1/${d} ＋ 1/${d}`,
        frac(a * d + 2, d),
        "整数[せいすう]の 部分[ぶぶん]は そのまま、分子[ぶんし]を 足[た]そう。",
      );
    }
    case "ひし形":
      return out(
        `菱形[ひしがた]の 対角線[たいかくせん]は ${2 * A} cmと ${B} cm。面積[めんせき]は？`,
        A * B,
        "対角線[たいかくせん]どうしを 掛[か]けて 2で 割[わ]るよ。",
        ["cm²"],
      );
    case "概形":
      return out(
        `池[いけ]を 縦[たて] 約[やく]${A * 10} m、横[よこ] 約[やく]${B * 10} mの 長方形[ちょうほうけい]と みなすと、面積[めんせき]は 約[やく] 何[なん] m²？`,
        A * B * 100,
        "形[かたち]を 長方形[ちょうほうけい]に 近[ちか]づけて 縦[たて]と 横[よこ]を 掛[か]けよう。",
        ["m²"],
      );
    case "偶数中央": {
      const ns = shuffleSeeded(pick, [a, a + b, a + b + c, a + b + c + 1]);
      return out(
        ns.join("、") + " の 中央値[ちゅうおうち]は？",
        a + b + c / 2,
        "小[ちい]さい 順[じゅん]に 並[なら]べ、中央[ちゅうおう]の 二[ふた]つの 平均[へいきん]を 求[もと]めるよ。",
      );
    }
    case "点対称":
      return out(
        `点対称[てんたいしょう]な 図形[ずけい]で、対応[たいおう]する 2点[てん]の 距離[きょり]は ${2 * A} cm。片方[かたほう]の 点[てん]から 対称[たいしょう]の 中心[ちゅうしん]までは？`,
        A,
        "対応[たいおう]する 点[てん]を 結[むす]ぶ 線分[せんぶん]の 真[ま]ん中[なか]が 中心[ちゅうしん]。",
        ["cm"],
      );
    case "比例表":
      return out(
        `xと yは 比例[ひれい]する。xが ${A}から ${A * B}に なると、yは 何倍[なんばい]？`,
        B,
        "比例[ひれい]では 同[おな]じ 倍率[ばいりつ]で 増[ふ]えるよ。",
        ["倍[ばい]"],
      );
    case "分数倍":
      return out(
        `1 mあたり ${A} gの 針金[はりがね]。1/${B} mは 何[なん] g？`,
        frac(A, B),
        `1 mの 重[おも]さを ${B}等分[とうぶん]するよ。`,
        ["g"],
      );
    case "十束":
      return out(
        `10の 束[たば]が ${a}つと、ばらが ${b}つ。全部[ぜんぶ]で？`,
        10 * a + b,
        `10が ${a}つで ${10 * a}。あと ${b}を 足[た]すよ。`,
      );
    case "敷石":
      return out(
        "青[あお]い ますは いくつ？",
        a + b,
        "上[うえ]と 下[した]の 青[あお]い ますを 足[た]そう。",
        [""],
        ["tiles", a, b],
      );
    case "残数":
      return out(
        `${a + b}個[こ]の りんごを ${a}個[こ] 配[くば]った。残[のこ]りは？`,
        b,
        "初[はじ]めの 数[かず]から 配[くば]った 数[かず]を 引[ひ]くよ。",
        ["こ"],
      );
    case "一万":
      return out(
        `10000 まで あと いくつ？ 今[いま]は ${10000 - 10 * a - b}。`,
        10 * a + b,
        "10000 から 今[いま]の 数[かず]を 引[ひ]こう。",
      );
    case "四角周":
      return out(
        `縦[たて] ${a} cm、横[よこ] ${a + b} cmの 長方形[ちょうほうけい]。周[まわ]りの ${length}は？`,
        2 * (2 * a + b),
        "縦[たて]と 横[よこ]が 2本[ほん]ずつ。",
        ["cm"],
        ["rect", a, a + b],
      );
    case "日数":
      return out(
        `${a}日間[${["", "いちにち", "ふつか", "みっか", "よっか", "いつか", "むいか", "なのか", "ようか", "ここのか"][a]}かん]と ${B}時間[じかん]で 何時間[なんじかん]？`,
        24 * a + B,
        "1日[いちにち]は 24時間[じかん]。",
        ["時間[じかん]"],
      );
    case "容積":
      return out(
        `${a} L と ${b} dL で 何[なん] mL？`,
        a * 1000 + b * 100,
        "1 L は 1000 mL、1 dL は 100 mL。",
        ["mL"],
      );
    case "一億":
      return out(
        `1000万[まん]を ${a + 1}個[こ]と 100万[まん]を ${b}個[こ]。合計[ごうけい]は 何万[なんまん]？`,
        (a + 1) * 1000 + b * 100,
        "万[まん]を 単位[たんい]に そろえよう。",
        ["万[まん]"],
      );
    case "分秒":
      return out(
        `${a}分[${minute(a)}] ${b * 5}秒[びょう]は 何秒[なんびょう]？`,
        60 * a + b * 5,
        "1分[ぷん]は 60秒[びょう]だよ。",
        ["秒[びょう]"],
      );
    case "三角周":
      return out(
        `二等辺三角形[にとうへんさんかくけい]の 辺[へん]は ${A + B}、${A + B}、${B} cm。周[まわ]りの ${length}は？`,
        2 * A + 3 * B,
        "3辺[ぺん]の 長[なが]さを 合計[ごうけい]しよう。",
        ["cm"],
      );
    case "億兆":
      return out(
        `${a}兆[ちょう] ${b * 100 + c}億[おく]は 何億[なんおく]？`,
        a * 10000 + b * 100 + c,
        "1兆[ちょう]は 10000億[おく]。",
        ["億[おく]"],
      );
    case "概数": {
      const n = pick(1210, 98435);
      return out(
        `${n} を 四捨五入[ししゃごにゅう]して 百[ひゃく]の 位[くらい]までの 概数[がいすう]に しよう。`,
        Math.round(n / 100) * 100,
        `十[じゅう]の 位[くらい]の ${Math.floor(n / 10) % 10}を 見[み]よう。5以上[いじょう]なら 切[き]り上[あ]げるよ。`,
      );
    }
    case "筆算":
      return out(
        `${(10 * a + b) * (c + 12)} ÷ ${c + 12}`,
        10 * a + b,
        "商[しょう]と 割[わ]る 数[かず]を 掛[か]けて 確[たし]かめよう。",
      );
    case "括弧":
      return out(
        `${A} × （${B} ＋ ${C}） − ${a}`,
        A * (B + C) - a,
        "括弧[かっこ]の 中[なか]、掛[か]け算[ざん]、引[ひ]き算[ざん]の 順[じゅん]だよ。",
      );
    case "千分":
      return out(
        `${a + b / 10} ＋ ${(10 * b + c) / 1000}`,
        (a * 1000 + b * 110 + c) / 1000,
        "小数点[しょうすうてん]の 位置[いち]を そろえよう。",
      );
    case "小数倍":
      return out(
        `${a / 10} × ${B}`,
        (a * B) / 10,
        `${a} × ${B} の 答[こた]えを 10で 割[わ]ろう。`,
      );
    case "小数割":
      return out(
        `${(a * B) / 10} ÷ ${B}`,
        a / 10,
        "10倍[ばい]して 割[わ]り、答[こた]えを 10で 割[わ]ろう。",
      );
    case "同分母": {
      const d = pick(3, 12),
        x = pick(1, d - 1),
        y = pick(1, d - 1);
      return out(
        `${x}/${d} ＋ ${y}/${d}`,
        frac(x + y, d),
        "分母[ぶんぼ]は そのまま、分子[ぶんし]を 足[た]して 約分[やくぶん]しよう。",
      );
    }
    case "小数積":
      return out(
        `${A + a / 10} × ${b / 10}`,
        ((10 * A + a) * b) / 100,
        "両方[りょうほう]を 10倍[ばい]して 掛[か]けたら、100で 割[わ]ろう。",
      );
    case "小数商":
      return out(
        `${((10 * A + a) * b) / 100} ÷ ${b / 10}`,
        A + a / 10,
        "両方[りょうほう]を 10倍[ばい]しても 商[しょう]は 同[おな]じだよ。",
      );
    case "約数":
    case "倍数": {
      const x = A * C,
        y = (A + b) * C;
      return id === "約数"
        ? out(
            `${x} と ${y} の 最大公約数[さいだいこうやくすう]は？`,
            gcd(x, y),
            "両方[りょうほう]を 割[わ]り切[き]れる 最大[さいだい]の 整数[せいすう]。",
          )
        : out(
            `${A} と ${A + b} の 最小公倍数[さいしょうこうばいすう]は？`,
            (A * (A + b)) / gcd(A, A + b),
            "両方[りょうほう]の 倍数[ばいすう]で、最小[さいしょう]の 正[せい]の 数[かず]。",
          );
    }
    case "異分母":
    case "分数差":
    case "分数積":
    case "分数商":
    case "混合": {
      const x = A,
        y = A === B ? B + 1 : B,
        left = `1/${Math.min(x, y)}`,
        right = `1/${Math.max(x, y)}`;
      if (id === "異分母")
        return out(
          left + " ＋ " + right,
          frac(x + y, x * y),
          "通分[つうぶん]して 分子[ぶんし]を 足[た]そう。",
        );
      if (id === "分数差")
        return out(
          left + " − " + right,
          frac(Math.abs(x - y), x * y),
          "分母[ぶんぼ]を そろえ、分子[ぶんし]を 引[ひ]こう。",
        );
      const n = pick(1, x - 1),
        m = pick(1, y - 1),
        l = frac(n, x),
        r = frac(m, y);
      if (id === "分数積")
        return out(
          l + " × " + r,
          frac(n * m, x * y),
          "分子[ぶんし]どうし、分母[ぶんぼ]どうしを 掛[か]けよう。",
        );
      if (id === "混合")
        return out(
          `（${l} ＋ ${r}） × ${C}`,
          frac((n * y + m * x) * C, x * y),
          "括弧[かっこ]の 中[なか]を 通分[つうぶん]して 先[さき]に 計算[けいさん]するよ。",
        );
      return out(
        l + " ÷ " + r,
        frac(n * y, x * m),
        "割[わ]る 数[かず]を 逆数[ぎゃくすう]に して 掛[か]けよう。",
      );
    }
    case "逆数":
      return out(
        `${frac(a, A)} の 逆数[ぎゃくすう]は？`,
        frac(A, a),
        "掛[か]けて 1に なる 数[かず]。分母[ぶんぼ]と 分子[ぶんし]を 入[い]れ替[か]えるよ。",
      );
    case "文字式":
      return out(
        `x × ${A} ＋ ${b} ＝ ${c * A + b}。x は？`,
        c,
        `${b}を 引[ひ]いてから ${A}で 割[わ]るよ。`,
      );
    case "面積":
    case "周長":
      return out(
        `縦[たて] ${A} cm、横[よこ] ${B} cm。長方形[ちょうほうけい]の ${id === "面積" ? area : "周[まわ]りの 長[なが]さ"}は？`,
        id === "面積" ? A * B : 2 * (A + B),
        id === "面積"
          ? "縦[たて] × 横[よこ]。"
          : "縦[たて]と 横[よこ]の 和[わ]を 2倍[ばい]するよ。",
        [id === "面積" ? "cm²" : "cm"],
        ["rect", A, B],
      );
    case "角度":
    case "平行": {
      const x = pick(2, 15) * 10;
      return id === "角度"
        ? out(
            `一直線[いっちょくせん]を 二[ふた]つの 角[かく]に 分[わ]けた。片方[かたほう]が ${x}°なら もう 一方[いっぽう]は？`,
            180 - x,
            "一直線[いっちょくせん]の 角[かく]は 180°。",
            ["°"],
            ["angle", x],
          )
        : out(
            `平行四辺形[へいこうしへんけい]の 一[ひと]つの 角[かく]が ${x}°。向[む]かいの 角[かく]は？`,
            x,
            "向[む]かい合[あ]う 角[かく]の 大[おお]きさは 等[ひと]しいよ。",
            ["°"],
          );
    }
    case "立方体":
      return out(
        `1辺[ぺん] ${A} cmの 立方体[りっぽうたい]。全[すべ]ての 辺[へん]の 合計[ごうけい]は？`,
        A * 12,
        "同[おな]じ 長[なが]さの 辺[へん]が 12本[ほん]。",
        ["cm"],
      );
    case "三角面積":
    case "平行面積":
    case "台形": {
      const tri = id === "三角面積",
        trap = id === "台形",
        top = C === 2 * A ? C - 1 : C;
      const title = trap
        ? "台形[だいけい]"
        : tri
          ? "三角形[さんかくけい]"
          : "平行四辺形[へいこうしへんけい]";
      return out(
        `${title}の ${area}は？図[ず]の 単位[たんい]は cm。`,
        ((2 * A + (trap ? top : 0)) * B) / (tri || trap ? 2 : 1),
        trap
          ? "（上底[じょうてい] ＋ 下底[かてい]） × 高[たか]さ ÷ 2。"
          : "底辺[ていへん] × 高[たか]さ" + (tri ? " ÷ 2。" : "。"),
        ["cm²"],
        ["height", 2 * A, B, tri ? 0 : trap ? top : 2 * A],
      );
    }
    case "多角形":
      return out(
        `${A}角形[${[6, 8, 10].includes(A) ? "かっけい" : "かくけい"}]の 内角[ないかく]の 和[わ]は？`,
        (A - 2) * 180,
        `三角形[さんかくけい] ${A - 2}個[こ]に 分[わ]けて 180°ずつ 足[た]すよ。`,
        ["°"],
      );
    case "合同":
      return out(
        `三角形[さんかくけい] ABCと DEFは この 順[じゅん]で 合同[ごうどう]。BCが ${B} cmのとき EFは？`,
        B,
        "対応[たいおう]する 辺[へん]は 等[ひと]しいよ。",
        ["cm"],
      );
    case "体積":
      return out(
        `縦[たて] ${A} cm、横[よこ] ${B} cm、高[たか]さ ${C} cm。直方体[ちょくほうたい]の ${volume}は？`,
        A * B * C,
        "縦[たて] × 横[よこ] × 高[たか]さ。",
        ["cm³"],
      );
    case "円周":
    case "円面積":
    case "円柱": {
      const around = id === "円周",
        cyl = id === "円柱";
      return out(
        `半径[はんけい] ${A} cm${cyl ? "、高[たか]さ " + B + " cmの 円柱[えんちゅう]の " + volume : "の 円[えん]の " + (around ? "円周[えんしゅう]" : area)}は？円周率[えんしゅうりつ]は 3.14。`,
        (314 * A * (around ? 2 : A) * (cyl ? B : 1)) / 100,
        around
          ? "直径[ちょっけい] × 円周率[えんしゅうりつ]。"
          : "半径[はんけい] × 半径[はんけい] × 3.14" +
              (cyl ? " × 高[たか]さ。" : "。"),
        [around ? "cm" : cyl ? "cm³" : "cm²"],
      );
    }
    case "角柱":
      return out(
        `底面積[ていめんせき] ${A * B} cm²、高[たか]さ ${C} cmの 角柱[かくちゅう]の ${volume}は？`,
        A * B * C,
        "底面積[ていめんせき] × 高[たか]さ。",
        ["cm³"],
      );
    case "拡大":
      return out(
        legacy ? `辺[へん]の ${length}を ${A}倍[ばい]に 拡大[かくだい]。${area}は 何倍[なんばい]？`
          : `正方形[せいほうけい]の 一辺[いっぺん]の ${length}を ${A}倍[ばい]にして、新[あたら]しい 正方形[せいほうけい]を 作[つく]る。${area}は 元[もと]の 何倍[なんばい]？`,
        A * A,
        legacy ? "縦[たて]と 横[よこ]の 両方[りょうほう]が 同[おな]じ 倍率[ばいりつ]に なるよ。"
          : `縦[たて]も 横[よこ]も ${A}倍[ばい]に なるから、${area}は ${A} × ${A} ＝ ${A * A}倍[ばい]だよ。`,
        ["倍[ばい]"],
      );
    case "縮小":
      return out(
        legacy ? `${A * B} cmの 辺[へん]を 1/${A} に 縮小[しゅくしょう]。何[なん] cm？`
          : `一辺[いっぺん]が ${A * B} cmの 正方形[せいほうけい]を 1/${A} に 縮小[しゅくしょう]した。縮小後[しゅくしょうご]の 一辺[いっぺん]は 何[なん] cm？`,
        B,
        `元[もと]の 長[なが]さを ${A}で 割[わ]るよ。`,
        ["cm"],
      );
    case "対称":
      return out(
        !legacy && A === 4
          ? "正方形[せいほうけい]の 対称[たいしょう]の 軸[じく]は 何本[なんぼん]？"
          : `正[せい]${A}角形[${[6, 8, 10].includes(A) ? "かっけい" : "かくけい"}]の 対称[たいしょう]の 軸[じく]は 何本[なんぼん]？`,
        A,
        !legacy && A === 4
          ? "対角線[たいかくせん]が 2本[ほん]、向[む]かい合[あ]う 辺[へん]の 真[ま]ん 中[なか]を 結[むす]ぶ 線[せん]が 2本[ほん]で、合計[ごうけい] 4本[ほん]だよ。"
          : "正多角形[せいたかくけい]では 辺[へん]と 同[おな]じ 数[かず]。",
        ["ほん"],
      );
    case "面積換算":
      return out(
        `${A} m² は 何[なん] cm²？`,
        A * 10000,
        "1 m² は 100 cm × 100 cm。",
        ["cm²"],
      );
    case "変化":
      return out(
        `最初[さいしょ]に ${a} L。毎分[まいふん] ${B} Lずつ 足[た]すと ${C} 分後[${minute(C)}ご]は？`,
        a + B * C,
        "初[はじ]めの 量[りょう]に 増[ふ]えた 量[りょう]を 足[た]そう。",
        ["L"],
      );
    case "単価":
      return out(
        `同[おな]じ ノート ${A}冊[さつ]で ${A * B * 20}円[えん]。1冊[さつ]は？`,
        20 * B,
        "合計[ごうけい]を 冊数[さっすう]で 割[わ]るよ。",
        ["円[えん]"],
      );
    case "何倍":
      return out(
        `${A * B} mは ${B} mの 何倍[なんばい]？`,
        A,
        "比[くら]べる 量[りょう]を 基[もと]にする 量[りょう]で 割[わ]ろう。",
        ["倍[ばい]"],
      );
    case "速さ":
    case "道のり":
    case "時間数":
    case "距離速": {
      const v = 10 * A,
        t = B,
        d = v * t;
      if (id === "距離速")
        return out(
          `時速[じそく] ${v} kmで ${6 * b} 分間[${minute(6 * b)}かん]に 進[すす]む 距離[きょり]は？`,
          A * b,
          `${6 * b}分[${minute(6 * b)}]を 60で 割[わ]ると ${b / 10}時間[じかん]。`,
          ["km"],
        );
      if (id === "速さ")
        return out(
          `${d} kmを ${t}時間[じかん]で 進[すす]んだ。平均[へいきん]の 時速[じそく]は？`,
          v,
          "道[みち]のり ÷ 時間[じかん]。",
          ["km/h"],
        );
      if (id === "時間数")
        return out(
          `時速[じそく] ${v} kmで ${d} km 進[すす]む 時間[じかん]は？`,
          t,
          "道[みち]のり ÷ 速[はや]さ。",
          ["時間[じかん]"],
        );
      return out(
        `時速[じそく] ${v} kmで ${t}時間[じかん] 進[すす]むと？`,
        d,
        "速[はや]さ × 時間[じかん]。",
        ["km"],
      );
    }
    case "百分率":
      return out(
        `${20 * A}人[にん]の うち ${A * b}人[にん]は 何[なん]％？`,
        b * 5,
        "部分[ぶぶん] ÷ 全体[ぜんたい] × 100。",
        ["％"],
      );
    case "割引":
      return out(
        `${A * 100}円[えん]の ${b}割引[わりびき]。代金[だいきん]は？`,
        A * 10 * (10 - b),
        `支払[しはら]うのは 元[もと]の ${10 - b}割[わり]だよ。`,
        ["円[えん]"],
      );
    case "単位量":
      return out(
        `${A} m²に 花[はな]が ${A * B}本[${mathCounter(A * B)}]。1 m² あたりの 本数[ほんすう]は？`,
        B,
        "本数[ほんすう] ÷ 面積[めんせき]。",
        ["ほん"],
      );
    case "比":
      return out(
        `${A}：${B} ＝ ${A * C}：□`,
        B * C,
        `左[ひだり]と 同[おな]じく ${C}倍[ばい]するよ。`,
      );
    case "比配分":
      return out(
        `${(A + B) * C} mを ${A}：${B} に 分[わ]ける。${A}に 当[あ]たるのは？`,
        A * C,
        `全体[ぜんたい]を ${A + B}等分[とうぶん]して ${A}個分[こぶん]。`,
        ["m"],
      );
    case "比例":
      return out(
        `yは xに 比例[ひれい]。x＝${a}で y＝${a * B}。x＝${a + c}のとき yは？`,
        (a + c) * B,
        `y ÷ x は いつも ${B}。`,
      );
    case "反比例":
      return out(
        `yは xに 反比例[はんぴれい]。x＝${A}で y＝${B * C}。x＝${A * C}のとき yは？`,
        B,
        `x × y は いつも ${A * B * C}。`,
      );
    case "縮尺":
      return out(
        `縮尺[しゅくしゃく] 1/${A * 1000} の 地図[ちず]で ${B} cm。実際[じっさい]は 何[なん] m？`,
        A * B * 10,
        `地図[ちず]の 1 cmが 実際[じっさい]の ${A * 10} m。`,
        ["m"],
      );
    case "二表":
    case "二合":
      return out(
        id === "二表"
          ? "表[ひょう]で Bの 2列目[れつめ]の 数[かず]は？"
          : "表[ひょう]で 1列目[れつめ]の 合計[ごうけい]は？",
        id === "二表" ? a + b : a + c,
        id === "二表"
          ? "Bの 行[ぎょう]と 2の 列[れつ]が 交[まじ]わる ところ。"
          : "1の 列[れつ]を 縦[たて]に 足[た]そう。",
        [""],
        ["cross", a, b, c, a + b],
      );
    case "折線":
    case "折差":
      return out(
        id === "折線"
          ? "正午[しょうご]の 気温[きおん]は？"
          : "8時[じ]から 12時[じ]までに 気温[きおん]は 何度[なんど] 上[あ]がった？",
        id === "折線" ? a + b + 8 : b,
        id === "折線"
          ? "12時[じ]の 点[てん]を 読[よ]もう。"
          : "12時[じ]の 気温[きおん]から 8時[じ]の 気温[きおん]を 引[ひ]こう。",
        ["℃"],
        ["trend", a + 8, a + b + 8, 10 + c],
      );
    case "平均":
      return out(
        `${A}、${A + B}、${A + 2 * B} の 平均[へいきん]は？`,
        A + B,
        "3個[こ]の 合計[ごうけい]を 3で 割[わ]るよ。",
      );
    case "逆平均":
      return out(
        `${A}個[こ]の 平均[へいきん]が ${B} g。全部[ぜんぶ]の 重[おも]さは？`,
        A * B,
        "平均[へいきん] × 個数[こすう]。",
        ["g"],
      );
    case "帯図":
    case "円図":
      return out(
        `全体[ぜんたい]は ${A * 10}人[にん]。青[あお]い 部分[ぶぶん]は 何人[なんにん]？`,
        A * b,
        "全体[ぜんたい] × 割合[わりあい]。％を 100で 割[わ]って 使[つか]おう。",
        ["人[にん]"],
        [id === "帯図" ? "strip" : "pie", b],
      );
    case "度数": {
      const x = pick(10, 30),
        y = pick(10, 30);
      return out(
        `${a}、${A + 10}、${20 + c}、${x}、${y}。10以上[いじょう] 20未満[みまん]は 何個[なんこ]？`,
        [a, A + 10, 20 + c, x, y].filter((n) => n >= 10 && n < 20).length,
        "10を 含[ふく]み、20は 含[ふく]まないよ。",
        ["こ"],
      );
    }
    case "中央値":
    case "最頻値":
    case "範囲": {
      const ns = shuffleSeeded(pick, [
        a,
        a + b,
        a + b + c,
        a + b + c + 1,
        a + b,
      ]);
      return out(
        ns.join("、") +
          " の " +
          (id === "中央値"
            ? "中央値[ちゅうおうち]"
            : id === "範囲"
              ? "範囲[はんい]"
              : "最頻値[さいひんち]") +
          "は？",
        id === "範囲" ? b + c + 1 : a + b,
        id === "中央値"
          ? "小[ちい]さい 順[じゅん]に 並[なら]べて 3番目[ばんめ]。"
          : id === "範囲"
            ? "最大値[さいだいち]から 最小値[さいしょうち]を 引[ひ]こう。"
            : "最[もっと]も 多[おお]く 現[あらわ]れる 値[あたい]。",
      );
    }
    case "組合":
    case "順列": {
      const n = A * 2;
      return id === "組合"
        ? out(
            `${n}人[にん]から 代表[だいひょう]を 2人[ふたり] 選[えら]ぶ。何通[なんとお]り？`,
            (n * (n - 1)) / 2,
            "順番[じゅんばん]を 入[い]れ替[か]えた 分[ぶん]を 除[のぞ]くため、2で 割[わ]るよ。",
          )
        : out(
            `${n}人[にん]から 班長[はんちょう]と 副班長[ふくはんちょう]を 1人[ひとり]ずつ 重複[ちょうふく]なしで 選[えら]ぶ。何通[なんとお]り？`,
            n * (n - 1),
            `班長[はんちょう]は ${n}通[とお]り。残[のこ]りは ${n - 1}人[にん]。`,
          );
    }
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
      let m = grade >= 4 ? 100000000 : grade === 2 ? 100 : 1000,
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
      let y = grade >= 4 ? pick(11, 89) : pick(2, 9),
        r = pick(1, y - 1);
      if (grade >= 4) {
        const quotient = pick(12, 99);
        return out(
          quotient * y + r + " ÷ " + y,
          [quotient, r],
          y + " × " + quotient + " ＋ " + r + " で 確[たし]かめよう。",
          ["しょう", "あまり"],
        );
      }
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
    case "表":
    case "棒":
    case "棒差":
    case "表差":
    case "表計":
    case "絵":
    case "合計":
    case "絵差": {
      const scale = grade === 3 ? [1, 2, 5, 10][pick(0, 3)] : 1;
      const diff = id.endsWith("差"),
        sum = id === "合計" || id === "表計",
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
    default:
      throw Error("Unknown maths template " + id);
  }
}
function shuffleSeeded(pick, a) {
  for (let i = a.length - 1; i > 0; i--) {
    let j = pick(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const byId = new Map(bank.map((q) => [q.id, q]));
// Start each pass with this grade, then alternate new material and review.
// Round-robin by unit inside each group, consuming every question once.
function orderedPool(ids, grade, last) {
  const units = new Map();
  for (const id of ids) {
    const q = byId.get(id),
      key = q.title + q.grade;
    if (!units.has(key)) units.set(key, []);
    units.get(key).push(id);
  }
  const current = [],
    previous = [],
    result = [];
  while (units.size) {
    for (const [key, group] of units) {
      const id = group.shift();
      (byId.get(id).grade === grade ? current : previous).push(id);
      if (!group.length) units.delete(key);
    }
  }
  for (let i = 0; i < Math.max(current.length, previous.length); i++) {
    if (current[i]) result.push(current[i]);
    if (previous[i]) result.push(previous[i]);
  }
  if (last === result[0] && result.length > 1) result.push(result.shift());
  return result;
}
// A broken template must not block the other questions in its genre.
// Only exclude it for this page load, so a corrected release can rejoin the bag.
const brokenTemplates = new Set();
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
  const allowed = (q) => q && q.s === s && q.g === g && q.grade <= grade;
  const templateKey = (id) => grade + "/" + g + "/" + id;
  const math = templates[g][grade - 1].filter(
    (id) => !brokenTemplates.has(templateKey(id)),
  );
  bag.ids = bag.ids.filter((id) =>
    s === 1 ? math.includes(id) : allowed(byId.get(id)),
  );
  // Add the new exercises to a pass already in progress without replaying
  // previously answered questions. Empty bags get the complete pool below.
  const practice = g === 0 && (s === 0 || s === 3) && !bag.twoWayPractice;
  if (s !== 1 && (practice || !bag.sets)) {
    if (bag.ids.length) {
      const existing = new Set(bag.ids);
      const added = bank
        .filter((q) =>
          allowed(q) && !existing.has(q.id) &&
          ((practice && q.practice) || (!bag.sets && q.group)),
        )
        .map((q) => q.id);
      const pending = orderedPool(shuffle(added), grade, bag.last);
      // Keep the relative order of the player's old questions.
      const merged = [];
      for (let i = 0; i < Math.max(bag.ids.length, pending.length); i++) {
        if (pending[i]) merged.push(pending[i]);
        if (bag.ids[i]) merged.push(bag.ids[i]);
      }
      bag.ids = merged;
    }
    if (practice) bag.twoWayPractice = true;
    bag.sets = true;
  }
  if (!bag.ids.length) {
    bag.ids =
      s === 1
        ? shuffle(math, bag.last)
        : orderedPool(
            shuffle(bank.filter(allowed).map((q) => q.id)),
            grade,
            bag.last,
          );
  }
  if (s !== 1) return byId.get((bag.last = bag.ids.shift()));
  const remaining = new Set(math);
  while (remaining.size) {
    if (!bag.ids.length) bag.ids = shuffle([...remaining], bag.last);
    const id = bag.ids.shift();
    if (!remaining.delete(id)) continue;
    try {
      for (let i = 0; i < 100; i++) {
        const q = generate(grade, g, id),
          sig = JSON.stringify([q.q, q.fig]);
        if (q.ans.length && judge(q, q.ans).ok && sig !== bag.sig) {
          bag.last = id;
          bag.sig = sig;
          return q;
        }
      }
    } catch (error) {
      console.warn("Skipped maths template", id, error);
    }
    brokenTemplates.add(templateKey(id));
  }
  d.queue.unshift([s, g]);
  throw Error("算数[さんすう]の 問題[もんだい]が 足[た]りません。");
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
// Indexes are part of saved badge IDs. Extend only the first-answer track.
const firstMarks = [...marks, 10000],
  marksFor = (axis) => (axis === 0 ? firstMarks : marks),
  validBadge = (id) => {
    if (typeof id !== "string" || !/^(?:[0-9]|1[012])-\d$/.test(id))
      return false;
    const [axis, j] = id.split("-").map(Number);
    return j < marksFor(axis).length;
  };

// Artwork and labels are shared by the award list, result and inventory.
// A commemorative outfit grants all four independently wearable parts.
const outfitParts = ["head", "outfit", "wrist", "shoes"];
const clearGifts = {
  "0-0": ["quill", "羽根[はね]ペン"],
  "0-1": ["tea", "薔薇[ばら]のティーカップ"],
  "0-2": ["stars", "天球儀[てんきゅうぎ]"],
  "0-3": ["scholar", "学園[がくえん]の 郵便屋[ゆうびんや]さん", outfitParts],
  "0-4": ["feather", "羽根[はね]の 杖[つえ]"],
  "0-5": ["telescope", "星空[ほしぞら]の 望遠鏡[ぼうえんきょう]"],
  "0-6": ["trophy", "星[ほし]の 優勝[ゆうしょう]カップ"],
  "0-7": ["regalia", "星空[ほしぞら]の 女王[じょおう]", outfitParts],
  "2-2": ["lamp", "翼[つばさ]の ランプ"],
  "2-3": ["grimoire", "星座[せいざ]の 魔導書[まどうしょ]"],
  "2-4": ["sofa", "星空[ほしぞら]の ソファ"],
  "2-5": ["desk", "星空[ほしぞら]の テーブル"],
  "2-6": ["tree", "水晶[すいしょう]の 木[き]"],
  "3-1": ["rabbit", "白[しろ]ウサギの 置物[おきもの]"],
  "3-3": ["phoenix", "不死鳥[ふしちょう]の 杖[つえ]"],
  "3-5": ["swan", "白鳥[はくちょう]の 置物[おきもの]"],
  "5-5": ["fan", "桜[さくら]の 扇[おうぎ]"],
  "6-4": ["books", "物語[ものがたり]の 本[ほん]"],
  "7-5": ["clock", "歯車[はぐるま]の 時計[とけい]"],
  "8-4": ["abacus", "星[ほし]の そろばん"],
  "9-5": ["microscope", "金色[きんいろ]の 顕微鏡[けんびきょう]"],
  "10-4": ["butterfly", "蝶[ちょう]の 標本[ひょうほん]"],
  "11-5": ["ship", "帆船[はんせん]の 模型[もけい]"],
  "12-4": ["globe", "地球儀[ちきゅうぎ]"],
};
function giftIds(key) {
  const gift = clearGifts[key];
  return gift ? (gift[2] || ["item"]).map((part) => key + "-" + part) : [];
}
function prize(i, j) {
  const key = i + "-" + j;
  return {
    item: clearGifts[key]?.[1],
    amount: i === 0 ? 16 * 2 ** j : 16,
    ids: giftIds(key),
  };
}
function grantBadge(p, r, i, j) {
  const id = i + "-" + j;
  if (p.earned.includes(id)) return;
  p.earned.push(id);
  r.badges.push(id);
  const { ids, amount } = prize(i, j);
  p.owned.push(...ids);
  for (let k = 0; k < 4; k++) {
    p.coins[k] += amount;
    r.bonus[k] += amount;
  }
}
function count(p, r, i) {
  const j = marksFor(i).indexOf(++p.stats[i]);
  if (j >= 0) grantBadge(p, r, i, j);
}
function distinctMistakes(row) {
  return new Set(
    row.tries.filter((t) => !t.ok && !t.error).map((t) => t.key),
  ).size;
}
function canGiveUp(row) {
  return !row.q.opts && !row.paid && !row.gaveUp && distinctMistakes(row) >= 3;
}
function answer(p, r, input) {
  const x = r.rows.at(-1);
  if (x.paid || x.gaveUp) return;
  const z = judge(x.q, input),
    first = !x.tries.length,
    s = x.q.s,
    now = new Date();
  x.tries.push({ ...z, input, at: now.toISOString() });
  if (!z.ok) {
    if (!r.review && first) p.run = 0;
    return z;
  }
  x.paid =
    (16 * r.grade * (r.mode === 4 ? 3 : s === 1 ? 2 : 1)) /
    2 ** Math.min(2, distinctMistakes(x));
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
