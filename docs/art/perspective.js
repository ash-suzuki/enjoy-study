const $ = (id) => document.getElementById(id);
const data = [
  { name: "腰帯の下端", x: [514], a: 76, y: 556, b: 6.2, box: "388 514 252 63", id: "waist" },
  { name: "スカートの裾", x: [512], a: 188, y: 845, b: 19.5, box: "288 755 448 119", id: "hem" },
  { name: "靴下の上端", x: [428, 590], a: 44, y: 1155, b: 19.8, box: "343 1102 333 84", id: "socks" },
];
const initial = {
  foot: ["足長", 23, 20, 27, 0.5, "cm"],
  plus: ["靴外寸の上乗せ", 2, 1, 3, 0.1, "cm"],
  eye: ["目の高さ", 135, 120, 160, 1, "cm"],
  waist: ["腰の奥行き比", 0.7, 0.5, 1, 0.01, ""],
  hem: ["裾の奥行き比", 0.75, 0.4, 1.05, 0.01, ""],
  socks: ["靴下の奥行き比", 1.1, 0.85, 1.5, 0.01, ""],
  depth: ["甲までの前後差 ÷ 外寸", 0.45, 0.35, 0.55, 0.01, ""],
  height: ["甲との高低差 ÷ 外寸", 0.29, 0.23, 0.35, 0.01, ""],
};
const h = 184;
const fields = Object.keys(initial);
function setup() {
  for (const option of document.querySelectorAll("input[name=version]")) {
    option.onchange = () => $("model").setAttribute("href", option.value);
  }
  $("tiles").innerHTML = data
    .map(
      (d, i) =>
        `<article class="tile box" id="tile${i}"><div class="row"><h2><i>${i + 1}</i>${d.name}</h2><div class="num"><span>${d.b}</span><i>→</i><strong id="out${i}"></strong><small>px</small></div></div><div class="view"><svg viewBox="${d.box}" id="area${i}" role="img" aria-label="${d.name}での原画と計算した弧の比較"></svg></div><div class="end"><span id="label${i}"></span><b id="move${i}"></b></div></article>`,
    )
    .join("");
  fields.forEach((key, i) => {
    let [label, v, min, max, step] = initial[key];
    $(i >= 6 ? "shape" : "params").insertAdjacentHTML(
      "beforeend",
      `<label class="slider"><span>${label}<output for="${key}" id="show${key}"></output></span><input id="${key}" aria-label="${label}" type="range" min="${min}" max="${max}" step="${step}" value="${v}"></label>`,
    );
    $(key).addEventListener("input", render);
  });
  for (const key of ["art", "orig", "fit", "rear"])
    $(key).onchange = () =>
      document.body.classList.toggle("hide" + key[0].toUpperCase() + key.slice(1), !$(key).checked);
  $("reset").onclick = () => {
    document.querySelector("input[name=version]").click();
    for (const k of fields) $(k).value = initial[k][1];
    for (const k of ["art", "orig", "fit", "rear"]) {
      $(k).checked = k !== "rear";
      $(k).onchange();
    }
    render();
  };
  $("export").onclick = () => {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1536" width="1024" height="1536"><title>AIと学ぼう　衣装の作画ガイド</title>' +
      data
        .map((d) =>
          d.x
            .map(
              (x) =>
                curve(x, d.y, d.a, d.result.b, "proposed", 1.5, false) +
                ($("rear").checked ? curve(x, d.y, d.a, d.result.b, "rear", 1, true) : ""),
            )
            .join(""),
        )
        .join("") +
      "</svg>";
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "manabi-guide.svg";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };
  render();
}
function shoe(v) {
  const L = v.foot + v.plus,
    scale = (1519 - h) / (v.eye - 0.05 * L),
    rise = v.height * L * scale,
    D = ((1409 - h) * v.depth * L) / (110 - rise);
  const f = scale * D,
    width = (f * 0.355 * L) / (D + 0.31 * L);
  return { L, rise, D, f, width };
}
function project(d, r, f) {
  const k = (d.a * r) / Math.hypot(f, d.a * r),
    b = ((d.y - h) * k) / (1 + k),
    alpha = (Math.atan(((d.y - h - b) * (1 - k * k)) / f) * 180) / Math.PI;
  return { b, alpha };
}
function curve(x, y, a, b, cls, w, rear) {
  const cmd =
    "M" + (x - a) + " " + (y - b) + " a" + a + " " + b + " 0 0 " + (rear ? 1 : 0) + " " + 2 * a + " 0";
  const dash =
    cls === "original"
      ? 'stroke-dasharray="' + w * 2.5 + " " + w * 2.3 + '"'
      : rear
        ? 'stroke-dasharray="' + w * 3 + " " + w * 3 + '"'
        : "";
  return `<g class="${cls}" fill="none" stroke-linecap="round" ${dash}><path d="${cmd}" stroke="white" opacity=".92" stroke-width="${w * 1.78}"/><path d="${cmd}" stroke="${cls === "original" ? "#bd3544" : "#007674"}" stroke-width="${w}"/></g>`;
}
function guides(d, w) {
  return d.x
    .map(
      (x) =>
        curve(x, d.y, d.a, d.result.b, "rear", w * 0.7, true) +
        curve(x, d.y, d.a, d.result.b, "proposed", w, false) +
        curve(x, d.y, d.a, d.b, "original", w * 0.81, false),
    )
    .join("");
}
function fmt(n) {
  return n.toFixed(1);
}
function render() {
  const v = {};
  for (const key of fields) {
    v[key] = Number($(key).value);
    $("show" + key).textContent =
      v[key].toFixed(initial[key][4] == 1 ? 0 : initial[key][4] >= 0.1 ? 1 : 2) + " " + initial[key][5];
  }
  const c = shoe(v);
  $("info").textContent =
    "足長 " + v.foot + " cm　靴外寸 " + Number(c.L.toFixed(1)) + " cm　目の高さ " + v.eye + " cm";
  const img = '<use class="art" href="#model"/>';
  const invalid = c.rise >= 110;
  $("decomp").textContent = invalid
    ? "仮定した高低差だけで110 pxを超えます。甲の高さを下げるか、目の高さを上げてください。"
    : "高さによる差は " +
      fmt(c.rise) +
      " px、遠近による差は " +
      fmt(110 - c.rise) +
      " px。靴底の前端までの水平距離は約 " +
      (c.D / 100).toFixed(2) +
      " m、焦点距離は約 " +
      Math.round(c.f).toLocaleString("ja-JP") +
      " px です。";
  $("check").textContent = invalid
    ? ""
    : "この条件での靴幅は約 " + fmt(c.width) + " px。原画での最大幅は左右とも約 89 px です。";
  $("sensitive").textContent = invalid
    ? ""
    : "足長だけを 22 cm、23 cm、24 cm と変えたときの裾の落差は順に " +
      [22, 23, 24]
        .map((foot) => {
          const s = shoe({ ...v, foot });
          return s.rise >= 110 ? "推定不可" : fmt(project(data[1], v.hem, s.f).b) + " px";
        })
        .join("、") +
      " です。";
  $("export").disabled = invalid;
  let full =
    img +
    '<g font-size="25" font-weight="600" fill="#414865"><path d="M145 184 H880" stroke="#fff" stroke-width="5" opacity=".72"/><path d="M145 184 H880" stroke="#61597b" stroke-width="2.1" stroke-dasharray="9 9"/><text x="148" y="167">目の高さ</text><text x="879" y="167" text-anchor="end">y = 184</text></g>';
  data.forEach((d, i) => {
    const key = d.id;
    d.result = project(d, v[key], c.f);
    const { b, alpha } = d.result,
      delta = b - d.b;
    $("out" + i).textContent = invalid ? "—" : fmt(b);
    $("label" + i).textContent = invalid
      ? "設定を確認してください"
      : "奥行き比 " + v[key].toFixed(2) + "　俯角 " + fmt(alpha) + "°";
    $("move" + i).textContent = invalid
      ? ""
      : Math.abs(delta) < 0.5
        ? "ほぼ同じ"
        : "補正前の両端を " + fmt(Math.abs(delta)) + " px " + (delta > 0 ? "上げる" : "下げる");
    $("area" + i).innerHTML = img + (invalid ? "" : guides(d, [1.13, 1.86, 1.36][i]));
    if (!invalid) full += guides(d, 5);
    const y = d.y - (invalid ? d.b : b);
    full += `<g fill="#514c70"><path d="M${d.x[d.x.length - 1] + d.a + 10} ${y} H839" stroke="white" stroke-width="5"/><path d="M${d.x[d.x.length - 1] + d.a + 10} ${y} H839" stroke="#766f8a" stroke-dasharray="6 5" stroke-width="2"/><circle cx="860" cy="${y}" r="24"/><text text-anchor="middle" x="860" y="${y + 9}" fill="white" font-size="28" font-weight="600">${i + 1}</text></g>`;
  });
  $("full").innerHTML = full;
  $("liveNumbers").textContent = invalid
    ? "この組み合わせでは推定できません。"
    : data.map((d, i) => ["腰", "裾", "靴下"][i] + " " + fmt(d.result.b) + " px").join("　");
  const { a, y, b } = data[1];
  $("inverse").textContent = invalid
    ? ""
    : "今の靴と目の高さで補正前の裾に合う奥行き比は約 " +
      ((c.f * b) / (a * Math.sqrt((y - h - b) ** 2 - b * b))).toFixed(2) +
      " です。奥行き比を 0.60 と 0.75 にすると、裾の落差はそれぞれ " +
      fmt(project(data[1], 0.6, c.f).b) +
      " px、" +
      fmt(project(data[1], 0.75, c.f).b) +
      " px になります。";
}
setup();
