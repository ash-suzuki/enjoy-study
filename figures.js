function diagram(fig) {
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
    const word = names[value];
    let reading = value,
      base = word;
    if (typeof value === "string" && value.endsWith("ねん")) {
      reading = "ねん";
      base = value.slice(0, -2) + "年";
      x += 16;
    } else if (value === "ほしの かず（こ）") {
      base = "星の 数（個）";
      reading = "ほしの かず　 こ";
    } else if (value === "まほうの まちの ねんぴょう") {
      base = "魔法の 町の 年表";
      reading = value;
    } else if (!word) return value;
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
    case "locate": {
      const targets = fig.slice(1);
      const paths = japan.map(
        (entry, i) =>
          `<path d="${entry[4]}" fill="${targets.includes(i + 1) ? "#f04964" : "#9fdcc5"}"/>`,
      );
      const markers = targets.map((n, i) => {
        const [, x, y] = japan[n - 1];
        return `<g transform="translate(${x} ${y})" stroke="#8b1744" stroke-width="14">
          <circle r="83" fill="none"/>
          <path d="M-62,-56L-168,-150" stroke-width="21"/>
          <circle cx="-209" cy="-186" r="114" fill="#8b1744" stroke="white"/>
          <text x="-209" y="-124" text-anchor="middle" font-weight="bold" font-size="173" fill="white" stroke="none">${"ABCD"[i]}</text>
        </g>`;
      });
      return `<svg class="figure locate" role="img" aria-label="にほんの ちず。Aから Dの あかい ばしょを みくらべよう" viewBox="-50 -112 2360 2590" stroke="#416f85" stroke-width="7" stroke-linejoin="round">
        ${paths.join("")}${markers.join("")}</svg>`;
    }
    case "pref": {
      label = "にほんの りゃくずと かくだいず。あかい ところを えらぼう";
      h = 150;
      const target = japan[Number(a) - 1],
        [, x, y, size] = target;
      const extent = Math.max(245, size * 1.55);
      // Bounds are in km. The right panel enlarges the mainland or largest island.
      function region(left, box, zoom) {
        const paths = japan
          .map((entry) => {
            if (entry === target) return "";
            if (
              zoom &&
              (Math.abs(entry[1] - x) > extent / 2 + entry[3] ||
                Math.abs(entry[2] - y) > extent / 2 + entry[3])
            )
              return "";
            return `<path d="${entry[4]}"/>`;
          })
          .join("");
        const focus = zoom
          ? ""
          : `<circle cx="${x}" cy="${y}" r="${Math.max(100, size * 0.6)}" fill="none" stroke="#d43256" stroke-width="19"/>`;
        return `<svg x="${left}" y="3" width="144" height="144" viewBox="${box}" overflow="hidden" fill="#9fdcc5" stroke="#416f85" stroke-width="${zoom ? extent / 240 : 7}" stroke-linejoin="round">${paths}<path d="${target[4]}" fill="#f04964" stroke="#aa1b44"/>${focus}</svg>`;
      }
      body =
        rect(3, 3, 144, 144, "#eef8ff") +
        rect(153, 3, 144, 144, "#eef8ff") +
        region(3, "-125 -85 2600 2600", false) +
        region(
          153,
          [x - extent / 2, y - extent / 2, extent, extent].join(" "),
          true,
        ) +
        text(20, 22, "N") +
        line(20, 27, 20, 43) +
        line(16, 31, 20, 27) +
        line(24, 31, 20, 27);
      break;
    }
    case "tiles":
      label = "あおい ます";
      [a, b].forEach((count, i) => {
        for (let j = 0; j < 10; j++)
          body += rect(
            20 + j * 26,
            32 + i * 26,
            25,
            25,
            j < count ? colors[1] : "white",
          );
      });
      break;
    case "height": {
      label = "ていへんと たかさ";
      const scale = Math.min(180 / Math.max(a, c), 80 / b),
        top = 98 - b * scale;
      const x = 135 - (Math.max(a, c) * scale) / 2;
      body =
        `<path fill="#d7ecff" d="M${x} 98h${a * scale}L${x + 34 + c * scale} ${top}h-${c * scale}Z"/>` +
        `<path stroke-dasharray="4 3" d="M${x + 34} ${top}V98"/>` +
        rect(x + 34, 91, 7, 7, "white") +
        rect(x + 25, (top + 98) / 2 - 9, 18, 18, "white") +
        text(x + 34, (top + 98) / 2 + 5, b) +
        text(x + (a * scale) / 2, 115, a) +
        (c ? text(x + 34 + (c * scale) / 2, top - 5, c) : "");
      break;
    }
    case "angle": {
      label = "ちょくせんと かく";
      const t = (a * Math.PI) / 180;
      body =
        line(28, 100, 272, 100) +
        line(150, 100, 150 + 85 * Math.cos(t), 100 - 85 * Math.sin(t)) +
        `<path fill="#c4e3ff" d="M150 100h33A33 33 0 0 0 ${150 + 33 * Math.cos(t)} ${100 - 33 * Math.sin(t)}Z"/>` +
        text(150 + 64 * Math.cos(t / 2), 104 - 64 * Math.sin(t / 2), a + "°") +
        text(150 - 64 * Math.sin(t / 2), 104 - 64 * Math.cos(t / 2), "?");
      break;
    }
    case "cross":
      label = "ふたつの ぎょうと れつ";
      ["", 1, 2, "A", a, b, "B", c, k].forEach((v, i) => {
        const x = 45 + (i % 3) * 70,
          y = 8 + Math.floor(i / 3) * 34;
        body +=
          rect(x, y, 70, 34, i < 3 || i % 3 === 0 ? "#ede4ff" : "white") +
          text(x + 35, y + 22, v);
      });
      break;
    case "trend": {
      label = "きおんの へんか";
      h = 164;
      for (let i = 0; i <= 30; i += 10)
        body +=
          line(44, 130 - 4 * i, 272, 130 - 4 * i) +
          text(21, 135 - 4 * i, i + "℃");
      const xs = [75, 150, 225],
        ys = [a, b, c].map((n) => 130 - 4 * n);
      for (let i = 0; i < 3; i++) {
        if (i) body += line(xs[i - 1], ys[i - 1], xs[i], ys[i]);
        body +=
          circle(xs[i], ys[i], 4, colors[0]) +
          rect(xs[i] - 14, ys[i] - 24, 28, 18, "white") +
          text(xs[i], ys[i] - 10, [a, b, c][i]) +
          text(xs[i], 153, 8 + 4 * i + ":00");
      }
      break;
    }
    case "strip":
    case "pie": {
      label = "わりあい";
      const t = (a * Math.PI) / 5;
      body =
        type === "strip"
          ? rect(20, 38, 260, 42, "#eeeaf9") +
            rect(20, 38, 26 * a, 42, colors[1])
          : circle(104, 60, 54, "#eeeaf9") +
            `<path fill="${colors[1]}" d="M104 60V6A54 54 0 ${a > 5 ? 1 : 0} 1 ${104 + 54 * Math.sin(t)} ${60 - 54 * Math.cos(t)}Z"/>`;
      const y = type === "strip" ? 95 : 53;
      body += rect(182, y, 15, 15, colors[1]) + text(229, y + 13, a * 10 + "%");
      break;
    }
    case "lever":
      label = "てこの つりあい";
      body =
        `<path fill="#eedafa" d="M150 39L126 105H174Z"/>` +
        line(24, 39, 276, 39) +
        line(42, 39, 42, 73) +
        line(222, 39, 222, 73) +
        rect(23, 73, 38, 29, colors[1]) +
        rect(203, 73, 38, 29, colors[0]) +
        text(42, 92, "20 g") +
        text(222, 92, "?") +
        text(92, 22, "30 cm") +
        text(187, 22, "20 cm");
      break;
    case "sprout":
      label = "たねの はつが じっけん";
      ["A", "B", "C"].forEach((v, i) => {
        const x = 18 + 94 * i;
        body +=
          text(x + 35, 19, v) +
          rect(x, 33, 70, 52, "#f1f9ff") +
          rect(x + 1, 68, 68, 16, i === 1 ? "#fff9eb" : "#9ed8ff") +
          `<ellipse cx="${x + 34}" cy="62" rx="12" ry="8" fill="#c37645"/>` +
          text(x + 35, 105, i === 2 ? "5℃" : "25℃");
      });
      break;
    case "strata":
      label = "ちそうの かさなり";
      ["A", "B", "C"].forEach((v, i) => {
        body +=
          rect(36, 10 + i * 32, 228, 32, ["#ffdfbb", "#d7d8e4", "#f0c2a4"][i]) +
          text(56, 31 + i * 32, v);
        for (let j = 0; j < 15; j++)
          body += circle(
            80 + j * 12,
            25 + i * 32 + Math.sin(j * 4) * 6,
            i === 2 ? 4 : 1.5,
            i === 1 ? "#786fa1" : "#fff9ea",
          );
      });
      break;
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
              ? rect(115, y - 19, 100, 27, "white") + text(165, y, n * k)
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
