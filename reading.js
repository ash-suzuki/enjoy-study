// The choice keys, generated questions and imported history stay in their
// original spelling. Only the display layer interprets the reading marks.
const learned = schoolKanji.map(
  (_, i) => new Set(schoolKanji.slice(0, i + 1).join("")),
);
const readingMark = /([一-龥]+)\[([ぁ-ん]+)\]/g;
const knows = (word, grade) =>
  [...word].every((ch) => learned[grade - 1].has(ch));
const ruby = (word, reading) =>
  "<ruby>" + word + "<rt>" + reading + "</rt></ruby>";
function jp(source, grade = r?.grade ?? p?.grade ?? 1, prompt = false) {
  // Keep small particles, units and arithmetic operators with their operands.
  // Break at the spaces already marked by the author and between sentences.
  const text = String(source)
    .replace(
      /([0-9０-９□★]) (?=[a-zA-Z]+|時\[|分\[|秒\[|本\[|円\[|こ|ます|つの|ほん|まい)/g,
      "$1\u00a0",
    )
    .replace(/(時\[じ\]|分\[[ふぷ]ん\]) (?=\d)/g, "$1\u00a0")
    .replace(/(何\[なん\]) (?=[a-zA-Z])/g, "$1\u00a0")
    .replace(/ (が|と|は|の|で|に|を|から|だけ)(?= |[。？！]|$)/g, "\u00a0$1")
    .replace(/ ([＋−×÷＝]) /g, "\u00a0$1\u00a0")
    .replace(/([。？！]」?)(?![」！？。、\s]|と |$)/g, prompt ? "$1\n" : "$1|")
    .replace(/」(?=「)/g, "」|")
    .replace(/(で|は|の)(?=「)/g, "$1|")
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
          (_, word, reading) =>
            knows(word, grade) ? ruby(word, reading) : reading,
        );
        return '<span class="phrase">' + html + "</span>";
      })
      .join("") +
    "</span>"
  );
}

const subjectText = (i, grade) =>
  jp(
    [
      "国語[こくご]",
      "算数[さんすう]",
      "理科[りか]",
      "社会[しゃかい]",
      "全[ぜん]教科[きょうか]",
    ][i],
    grade,
  );

// Only apply this vocabulary to the controlled math templates. In prose,
// homophones (e.g. かく) and spelling exercises require explicit annotations.
const mathWords = new Map(
  `こ数[すう]の こ数[すう]で こ分[ぶん] 数[かず]と 数[かず]から 数[かず]を 数[かず]は 計算[けいさん] 計算[けいさん]するよ 形[かたち] 形[かたち]の 調[しら]べよう
  合[あ]わせると 合[あ]わせて 合[あ]わせた 進[すす]むよ 分[わ]けて 分[わ]けたよ 足[た]しても 足[た]そう 足[た]すよ たし算[ざん]
  小[ちい]さいのは 小[ちい]さいよ 小[ちい]さい 大[おお]きい 大[おお]きさに 何[なん] 箱[はこ] 面[めん]は 全部[ぜんぶ]で
  横[よこ] 横[よこ]は 角[かど]が 直角[ちょっかく] 直角[ちょっかく]の 直角[ちょっかく]は 四[し]角[かく] 四[し]角[かく]は
  三[さん]角[かく] 長方形[ちょうほうけい] 正[せい]方形[ほうけい] 直角三角形[ちょっかくさんかくけい] 正[せい]三角形[さんかくけい] 正[せい]三角形[さんかくけい]の 二[に]等[とう]へん三角形[さんかくけい]
  名[な]前[まえ]は 数[すう]字[じ]は 同[おな]じ 同[おな]じだね 長[なが]さ 長[なが]さの 長[なが]さが 長[なが]さは
  左[ひだり]はしが 左[ひだり]は 左[ひだり]から 上[うえ]の 玉[たま]は 下[した]は 色[いろ]の 部分[ぶぶん]は 全体[ぜんたい]の
  商[しょう] 考[かんが]えよう 分母[ぶんぼ]は 丸[まる] 中[なか]に 数[かぞ]えよう 円[えん] 球[きゅう] 倍[ばい]
  半[はん]けい 半[はん]けいの 直[ちょっ]けいは 何時[なんじ] 何分[なんぷん] 時[じ] 分[ふん] 分[ぷん] 分[ぷん]は 分[ふん]から 分[ふん]まで 分[ふん]を
  短[みじか]い 長[なが]い 目[め]もり 星[ほし]が 星[ほし]は 円[えん]の 買[か]うと 方[ほう]から 方[ほう]を 引[ひ]くよ 引[ひ]こう
  終[お]わりの 始[はじ]めの 何[なん]秒[びょう] 秒[びょう] 秒[びょう]は 赤[あか]と 青[あお]の 青[あお]を 読[よ]もう
  数[すう]字[じ]や 分母[ぶんぼ]を 整[せい]数[すう]で 答[こた]えよう やく分[ぶん]や さい後[ご]の もう一[いち]度[ど]`
    .split(/\s+/)
    .map((word) => [word.replace(readingMark, "$2"), word]),
);
function mathReading(raw, number = "") {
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
  if (q.s === 1) return jp(mathReading(q[field]), undefined, prompt);
  const text = lessonText[q.id] ?? {
    title: "読[よ]み方[かた]は？",
    q: q.q,
    why:
      "「" +
      q.ans[0] +
      "」と 読[よ]むよ。声[こえ]に 出[だ]して 読[よ]んでみよう。",
  };
  return jp(text[field], undefined, prompt);
}
function choice(q, value) {
  if (q.s === 1) return jp(mathReading(value));
  return jp(lessonText[q.id]?.opts[q.opts.indexOf(value)] ?? value);
}
