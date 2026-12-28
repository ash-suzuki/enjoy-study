function diagram(fig, grade) {
  if (!fig) return "";
  const [type, a, b, c, k] = fig;
  const names = {
    いえ: "家",
    こうえん: "公園",
    えき: "駅",
    がっこう: "学校",
    としょかん: "図書館",
    あか: "赤",
    あお: "青",
    みどり: "緑",
  };
  // SVG text has no native ruby layout. Draw the reading on its own baseline.
  function caption(x, y, value) {
    if (!grade) return value;
    const word = names[value];
    let reading = value,
      base = word;
    if (typeof value === "string" && value.endsWith("ねん")) {
      reading = "ねん";
      base = value.slice(0, -2) + "年";
      x += 16;
    } else if (value === "ほしの かず（こ）" && grade >= 2) {
      base = "星の 数（こ）";
      reading = "ほしの かず";
      x -= 18;
    } else if (value === "まほうの まちの ねんぴょう") {
      base = "まほうの 町の 年表";
      reading = "まちの ねんぴょう";
      x += 29;
    } else if (!word || !knows(word, grade)) return value;
    return (
      base +
      '<tspan x="' +
      x +
      '" y="' +
      (y - 14) +
      '" font-size="8">' +
      reading +
      "</tspan>"
    );
  }
  const text = (x, y, t) =>
    '<text x="' +
    x +
    '" y="' +
    y +
    '" fill="#343352" text-anchor="middle" font-size="14" stroke="none">' +
    caption(x, y, t) +
    "</text>";
  const line = (x, y, u, v) =>
    '<path d="M' + x + " " + y + "L" + u + " " + v + '"/>';
  const rect = (x, y, w, h, fill = "#abbffe") =>
    '<rect x="' +
    x +
    '" y="' +
    y +
    '" width="' +
    w +
    '" height="' +
    h +
    '" fill="' +
    fill +
    '"/>';
  const circle = (x, y, r, fill = "white") =>
    '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + fill + '"/>';
  let body = "",
    h = 120,
    label = "";
  const colors = ["#f993ad", "#84c8ff", "#82e0bb"],
    labels = ["あか", "あお", "みどり"];
  switch (type) {
    case "map":
      label = "まちの えちず";
      body =
        rect(10, 3, 280, 114, "#f9f1da") +
        line(150, 3, 150, 117) +
        line(10, 60, 290, 60);
      ["いえ", "こうえん", "えき", "がっこう"].forEach((n, i) => {
        const x = 80 + (i % 2) * 140,
          y = i < 2 ? 19 : 76;
        body +=
          (i === 1
            ? line(x, y + 10, x, y) + circle(x, y - 3, 11, "#7edaac")
            : rect(x - 16, y - 9, 32, 19, colors[i % 3]) +
              rect(x - 4, y, 8, 10, "white") +
              rect(x - 19, y - 13, 38, 5, "#f7b870")) + text(x, y + 36, n);
      });
      break;
    case "town":
      label = "まちの れきし";
      body =
        text(150, 23, "まほうの まちの ねんぴょう") +
        line(12, 65, 288, 65) +
        ["こうえん", "えき", "としょかん"]
          .map(
            (name, i) =>
              text(52 + i * 98, 48, 1970 + i * 20 + "ねん") +
              circle(52 + i * 98, 65, 6, colors[i]) +
              text(52 + i * 98, 102, name),
          )
          .join("");
      break;
    case "magnet":
      label = "ぼうじしゃくが ２ほん";
      h = 70;
      body = [15, 165]
        .map(
          (x) =>
            rect(x, 16, 60, 38, colors[0]) +
            rect(x + 60, 16, 60, 38, colors[1]) +
            text(x + 30, 40, "N") +
            text(x + 90, 40, "S"),
        )
        .join("");
      break;
    case "plant":
      label = "しょくぶつの からだ";
      body =
        rect(20, 74, 260, 44, "#f0d2ac") +
        '<path d="M145 74V22 Q137 6 109 9 Q109 31 145 34 M145 43 Q161 15 184 20 Q180 44 145 43" stroke="#388462" stroke-width="5" fill="#86dd94"/><path d="M145 74v36m0-30l-20 22m20-10l20 17m-30-19l-12 2" stroke="#986349" stroke-width="3"/>' +
        line(175, 28, 205, 28) +
        text(220, 32, "ア") +
        line(145, 58, 205, 58) +
        text(220, 62, "イ") +
        line(149, 97, 205, 97) +
        text(220, 101, "ウ");
      break;
    case "cat":
      label = "ねこと はこ";
      body =
        '<path fill="#ffe4bd" d="M108 45L112 4L135 20Q150 17 165 20L188 4L192 45Q195 79 150 81Q105 79 108 45Z"/>' +
        circle(132, 43, 4, "#514784") +
        circle(168, 43, 4, "#514784") +
        text(150, 58, "ω") +
        rect(90, 66, 120, 48, "#deaa74") +
        rect(85, 66, 130, 12, "#ffdd97") +
        circle(120, 68, 8, "#ffe4bd") +
        circle(180, 68, 8, "#ffe4bd");
      break;
    case "clock": {
      h = 160;
      label = "とけい";
      const hand = (v, len, start = 0) => {
        const rad = v * Math.PI * 2,
          s = Math.sin(rad),
          t = Math.cos(rad);
        return line(
          150 + s * start,
          80 - t * start,
          150 + s * len,
          80 - t * len,
        );
      };
      body =
        circle(150, 80, 77) +
        range(60)
          .map((i) => hand(i / 60, 75, i % 5 ? 72 : 69))
          .join("") +
        range(12)
          .map((i) =>
            text(
              150 + 57 * Math.sin((i * Math.PI) / 6),
              85 - 57 * Math.cos((i * Math.PI) / 6),
              i || 12,
            ),
          )
          .join("") +
        '<g stroke-width="6">' +
        hand((a + b / 60) / 12, 38) +
        '</g><g stroke="#dd4577" stroke-width="3">' +
        hand(b / 60, 65) +
        "</g>" +
        circle(150, 80, 4, "gold");
      break;
    }
    case "abacus":
      label = "そろばん";
      body =
        [a, b]
          .map((n, i) => {
            let x = 118 + i * 64;
            return (
              line(x, 0, x, 120) +
              rect(x - 22, n >= 5 ? 28 : 2, 44, 12, "#ffd48a") +
              range(4)
                .map((j) =>
                  rect(
                    x - 22,
                    45 + j * 14 + (j >= n % 5 ? 18 : 0),
                    44,
                    12,
                    "#ffd48a",
                  ),
                )
                .join("")
            );
          })
          .join("") + line(80, 42, 220, 42);
      break;
    case "circle":
      label = "はんけい " + a + " cm";
      body =
        circle(150, 60, 56) +
        line(150, 60, 206, 60) +
        circle(150, 60, 2) +
        text(175, 51, a + " cm");
      break;
    case "rect": {
      const w = (105 * b) / Math.max(a, b),
        v = (105 * a) / Math.max(a, b);
      h = 132;
      label = "しかく";
      body =
        rect(98, 2, w, v) +
        text(70, 10 + v / 2, a + " cm") +
        text(98 + w / 2, v + 19, b + " cm");
      break;
    }
    case "triangle":
      label = "さんかくけい";
      body =
        '<path fill="#ffd2da" d="M150 5 L94 102 H206 Z"/>' +
        text(95, 50, a + " cm") +
        text(205, 50, a + " cm") +
        text(150, 119, (b ? a : a + 1) + " cm");
      break;
    case "parts":
      label = a + " とうぶん";
      h = 70;
      body = range(a)
        .map((i) =>
          rect(30 + (i * 240) / a, 10, 240 / a, 50, i ? "white" : "#ffc979"),
        )
        .join("");
      break;
    case "shapes":
      label = "かたちの れつ";
      body = fig
        .slice(2)
        .map((n, i) => {
          let x = 38 + (i % 5) * 56,
            y = 35 + Math.floor(i / 5) * 55;
          return (
            (n === 2
              ? circle(x, y, 18, colors[n])
              : n === 1
                ? rect(x - 17, y - 17, 34, 34, colors[n])
                : '<path d="M' +
                  x +
                  " " +
                  (y - 18) +
                  'l20 35h-40Z" fill="' +
                  colors[n] +
                  '"/>') + (a && !i ? text(x, y + 7, "★") : "")
          );
        })
        .join("");
      break;
    case "length":
      h = 80;
      label = "リボン";
      body = [a + b, a]
        .map((n, i) =>
          range(n)
            .map((j) => rect(10 + 15 * j, 5 + 40 * i, 15, 24, colors[i]))
            .join(""),
        )
        .join("");
      break;
    default:
      label = "ほしの かず（こ）";
      body = text(150, 23, label);
      if (type === "bars") {
        h = 179;
        body += range(10)
          .map(
            (i) =>
              line(45, 146 - i * 13, 265, 146 - i * 13) +
              text(24, 151 - i * 13, i * k),
          )
          .join("");
      }
      body += [a, b, c]
        .map((n, i) => {
          let y = i * 31 + 48,
            x = 85 + i * 70;
          if (type === "bars")
            return (
              rect(x - 20, 146 - n * 13, 40, n * 13, colors[i]) +
              text(x, 172, labels[i])
            );
          return (
            text(60, y + 4, labels[i]) +
            (type === "table"
              ? rect(115, y - 19, 100, 27, "white") + text(165, y, n)
              : range(n)
                  .map((j) => circle(108 + j * 20, y - 5, 8, colors[i]))
                  .join(""))
          );
        })
        .join("");
  }
  return (
    '<svg class="figure" role="img" aria-label="' +
    label +
    '" viewBox="0 0 300 ' +
    h +
    '" stroke="#514784" stroke-width="1.4">' +
    body +
    "</svg>"
  );
}
