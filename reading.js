// The choice keys, generated questions and imported history stay in their
// original spelling. Only the display layer interprets the reading marks.
const readingMark = /([一-龥々]+)\[([ぁ-ん]+)\]/g;
const ruby = (word, reading) =>
  "<ruby>" + word + "<rt>" + reading + "</rt></ruby>";
function jp(source, prompt = false) {
  // Keep small particles, units and arithmetic operators with their operands.
  // Break at the spaces already marked by the author and between sentences.
  const text = String(source)
    .replace(
      /([0-9０-９□★]) (?=[a-zA-Z]+|時\[|分\[|秒\[|本\[|円\[|個|枚|こ|ます|つの|ほん|まい)/g,
      "$1\u00a0",
    )
    .replace(/(時\[じ\]|分\[[ふぷ]ん\]) (?=\d)/g, "$1\u00a0")
    .replace(/(何\[なん\]) (?=[a-zA-Z])/g, "$1\u00a0")
    .replace(/ (が|と|は|の|で|に|を|から|だけ)(?= |[。？！]|$)/g, "\u00a0$1")
    .replace(/ ([＋−×÷＝]) /g, "\u00a0$1\u00a0")
    // Break after the entire quotation, keeping attached particles such as
    // 「春はあけぼの。」の with the quoted text.
    .replace(
      /([。？！]」)(?![のがはをにでとも][ 「『一-龥]|[』！？。、]|$) */g,
      prompt ? "$1\n" : "$1|",
    )
    .replace(/([。？！])(?![」』！？。、\s]|と |$)/g, prompt ? "$1\n" : "$1|")
    .replace(/」(?=「)/g, "」|")
    .replace(/(で|は|の|が)(?=[「『])/g, "$1|")
    .replace(/、(?=[^ 」、])/g, "、|");
  return (
    '<span class="jp">' +
    text
      .split(/([ \n|]+)/)
      .map((part) => {
        if (!part) return "";
        if (part === "\n") return "<br>";
        if (part === "|") return "<wbr>";
        if (!part.trim()) return " ";
        const html = fractionMarkup(esc(part)).replace(
          readingMark,
          (_, word, reading) => ruby(word, reading),
        );
        return '<span class="phrase">' + html + "</span>";
      })
      .join("") +
    "</span>"
  );
}

const subjectText = (i) =>
  jp(
    [
      "国語[こくご]",
      "算数[さんすう]",
      "理科[りか]",
      "社会[しゃかい]",
      "全[ぜん]教科[きょうか]",
    ][i],
  );

// Only apply this vocabulary to the controlled math templates. In prose,
// homophones (e.g. かく) and spelling exercises require explicit annotations.
const mathWords = new Map(
  `個数[こすう]の 個数[こすう]で 個分[こぶん] 数[かず]と 数[かず]から 数[かず]を 数[かず]は 計算[けいさん] 計算[けいさん]するよ 形[かたち] 形[かたち]の 調[しら]べよう
  合[あ]わせると 合[あ]わせて 合[あ]わせた 進[すす]むよ 分[わ]けて 分[わ]けたよ 足[た]しても 足[た]そう 足[た]すよ 足[た]し算[ざん]
  小[ちい]さいのは 小[ちい]さいよ 小[ちい]さい 大[おお]きい 大[おお]きさに 何[なん] 箱[はこ] 面[めん]は 全部[ぜんぶ]で
  横[よこ] 横[よこ]は 角[かど]が 直角[ちょっかく] 直角[ちょっかく]の 直角[ちょっかく]は 四[し]角[かく] 四[し]角[かく]は
  菱形[ひしがた] 五角形[ごかくけい] 三[さん]角[かく] 長方形[ちょうほうけい] 正[せい]方形[ほうけい] 直角三角形[ちょっかくさんかくけい] 正[せい]三角形[さんかくけい] 正[せい]三角形[さんかくけい]の 二等辺[にとうへん]三角形[さんかくけい]
  名[な]前[まえ]は 数[すう]字[じ]は 同[おな]じ 同[おな]じだね 長[なが]さ 長[なが]さの 長[なが]さが 長[なが]さは
  左端[ひだりはし]が 左[ひだり]は 左[ひだり]から 上[うえ]の 玉[たま]は 下[した]は 色[いろ]の 部分[ぶぶん]は 全体[ぜんたい]の
  商[しょう] 考[かんが]えよう 分母[ぶんぼ]は 丸[まる] 中[なか]に 数[かぞ]えよう 円[えん] 球[きゅう] 倍[ばい]
  半径[はんけい] 半径[はんけい]の 直径[ちょっけい]は 何時[なんじ] 何分[なんぷん] 時[じ] 分[ふん] 分[ぷん] 分[ぷん]は 分[ふん]から 分[ふん]まで 分[ふん]を
  短[みじか]い 長[なが]い 目盛[めも]り 星[ほし]が 星[ほし]は 円[えん]の 買[か]うと 方[ほう]から 方[ほう]を 引[ひ]くよ 引[ひ]こう
  終[お]わりの 始[はじ]めの 何[なん]秒[びょう] 秒[びょう] 秒[びょう]は 赤[あか]と 青[あお]の 青[あお]を 読[よ]もう
  数[すう]字[じ]や 分母[ぶんぼ]を 整[せい]数[すう]で 答[こた]えよう 約分[やくぶん]や 最後[さいご]の もう一度[いちど] 個[こ] 個[こ]に 個[こ]だよ 個[こ]と 枚[まい] 針[はり]が 針[はり]は 比[くら]べよう
  位[くらい] 位[くらい]の 辺[へん]は 辺[へん]が 辺[へん]を 辺[ぺん]は 余[あま]り 縦[たて] 縦[たて]と 違[ちが]いは 違[ちが]う 順[じゅん]に
  測[はか]ってみよう 増[ふ]えるから 求[もと]めるよ 戻[もど]せるよ 欄[らん]を 埋[う]めてね 確[たし]かめてね 確[たし]かめよう`
    .split(/\s+/)
    .map((word) => [word.replace(readingMark, "$2"), word]),
);
function mathReading(raw, number = "") {
  if (String(raw).includes("[")) return raw;
  return String(raw).replace(/[ぁ-ん]+/g, (token, i, text) => {
    const before = text.slice(0, i).trimEnd() || number;
    if (/^(?:ふん|ぷん)/.test(token) && /\d$/.test(before))
      return (
        (/[013468]$/.test(before) ? "分[ぷん]" : "分[ふん]") + token.slice(2)
      );
    if (token.startsWith("ほん")) {
      const last = before.normalize("NFKC").slice(-1);
      const reading =
        last === "3" ? "ぼん" : /[0168]/.test(last) ? "ぽん" : "ほん";
      return "本[" + reading + "]" + token.slice(2);
    }
    return mathWords.get(token) ?? token;
  });
}
function lesson(q, field, prompt = false) {
  // A saved attempt may have tested a different word or a longer inflection.
  const current = byId.get(q.id);
  const old = q.practice && (q.q !== current?.q || q.ans[0] !== current.ans[0]);
  const text = old ? q[field] : (lessonText[q.id]?.[field] ?? q[field]);
  let html = jp(q.s === 1 ? mathReading(text) : text, prompt);
  if (field === "q")
    html = html.replace(
      /〔([^〔〕<>]+)〕/g,
      '<strong class="tested">$1</strong>',
    );
  // Single kanji and the long vowel mark each occupy one writing square.
  if (q.practice === "pick" || q.practice === "write" || q.q.startsWith("ボ□ル"))
    return html;
  return html.replaceAll(
    "□",
    '<span class="answer-blank" role="img" aria-label="空欄"></span>',
  );
}
function choice(q, value) {
  if (q.s === 1) return jp(mathReading(value));
  if (q.title === "よみかたは？") return jp(value);
  const options = lessonText[q.id]?.opts;
  return jp(options?.[byId.get(q.id).opts.indexOf(value)] ?? value);
}
