const byId = (id) => document.getElementById(id),
  esc = (x) =>
    String(x)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;"),
  fractionMarkup = (x) => x;
for (const el of document.querySelectorAll("[data-text]"))
  el.innerHTML = jp(el.dataset.text);
const labels = [
  "かみかざり",
  "ドレス",
  "うでかざり",
  "くつ",
  "つえ",
  "ランプ",
  "いす",
  "つくえ",
];
for (const kind of [...wardrobeOrder, "small", "medium", "large"])
  byId("example").add(new Option(labels[kinds.indexOf(kind)], kind));
byId("style").add(new Option("無属性（むぞくせい）", -1));
for (const [i, name] of themes.entries())
  byId("style").add(new Option(name, i));
byId("example").value = "outfit";
const baseItems = new Map();
for (const slot of slots)
  [-1, 0, 1, 2, 3].forEach((i) =>
    baseItems.set(starterId(slot, i), {
      kind: slot,
      i,
      src: starterFile(slot, i),
    }),
  );
let items,
  output,
  outfit,
  prop,
  generation = 0;
function preview() {
  const zoom = byId("closeUp").checked;
  byId("position").hidden = !prop || zoom;
  const pos = prop && constrain(prop, +byId("px").value, +byId("py").value);
  byId("preview").innerHTML =
    '<div class="stage ' +
    (zoom ? "zoomed" : "") +
    '">' +
    displayHTML(items, prop?.kind === "wand" ? { wand: prop.id } : {}) +
    '<div class="hero">' +
    avatar(items, outfit) +
    "</div>" +
    (prop && prop.kind !== "wand"
      ? '<div class="placed" style="' +
        roomPos(prop, pos) +
        '">' +
        itemArt(prop) +
        "</div>"
      : "") +
    "</div>";
  for (const button of byId("products").children) {
    button.classList.toggle(
      "chosen",
      Object.values(outfit).includes(button.dataset.id) ||
        prop?.id === button.dataset.id,
    );
  }
}
function resetDress() {
  outfit = Object.fromEntries(
    slots.map((s) => [s, starterId(s, +byId("style").value)]),
  );
  preview();
}
function tryOn(item) {
  if (item.width) {
    prop = item;
    byId("closeUp").checked = false;
  } else outfit[item.kind] = item.id;
  preview();
}
function feedback(text) {
  byId("feedback").innerHTML = jp(text);
}
function resetBuild() {
  generation++;
  items = baseItems;
  output = prop = null;
  byId("write").disabled = true;
  byId("products").replaceChildren();
  feedback("");
  resetDress();
}
function sample() {
  const kind = byId("example").value,
    equip = slots.includes(kind);
  const label = labels[kinds.indexOf(kind)];
  byId("yaml").value = jsyaml.dump({
    format_version: 1,
    addon_id: "sample",
    revision: 1,
    name_html: "サンプル",
    template_id: "hero-v2",
    items: [
      {
        id: "sample-" + kind,
        kind: equip ? "equipment" : "furniture",
        price_class: kind,
        ...(equip
          ? { slot: kind }
          : {
              surface: "floor",
              display_width: 300,
              max_instances: limits[kind],
            }),
        variants: Object.fromEntries(
          series.map((t, i) => [
            t,
            {
              name_html: themes[i] + "の" + label,
              image: kind + "-" + t + ".webp",
            },
          ]),
        ),
      },
    ],
  });
  resetBuild();
}
function parseSource(src) {
  requireValid(src.length < 2 * MiB);
  const pack = jsyaml.load(src, {
    schema: jsyaml.JSON_SCHEMA,
    listener: (event, state) => {
      if (event === "close")
        requireValid(
          !state.anchor &&
            (!state.tag ||
              state.tag === "?" ||
              /^tag:yaml.org,2002:(int|float|bool|null)$/.test(state.tag)),
          "タグや アンカーは 使[つか]えません。",
        );
    },
  });
  keysOnly(
    pack,
    baseKeys.filter((k) => k !== "assets"),
  );
  requireValid(Array.isArray(pack.items) && pack.items.length <= 256);
  return pack;
}
async function buildPack(source, pictures) {
  const pack = parseSource(source),
    files = new Map(),
    linked = new Map();
  pack.assets = [];
  let size = 0;
  for (const f of pictures) {
    requireValid(
      !files.has(f.name),
      "同[おな]じ 名前[なまえ]の 画像[がぞう]が あります。",
    );
    files.set(f.name, f);
  }
  for (const item of pack.items) {
    keysOnly(item.variants, series);
    for (const t of series) {
      const v = item.variants[t];
      keysOnly(v, ["name_html", "image"]);
      const file = files.get(v.image);
      requireValid(
        file,
        "画像[がぞう]が 見[み]つかりません。 " + String(v.image).slice(0, 160),
      );
      if (!linked.has(file)) {
        size += file.size;
        requireValid(
          file.size <= 8 * MiB && size <= 48 * MiB,
          "画像[がぞう]の 容量[ようりょう]が 大[おお]きすぎます。",
        );
        const a = await assetRecord(
          "img-" + (linked.size + 1),
          new Uint8Array(await file.arrayBuffer()),
        );
        linked.set(file, a.asset_id);
        pack.assets.push(a);
      }
      item.variants[t] = { name_html: v.name_html, asset_id: linked.get(file) };
    }
  }
  const blob = new Blob([JSON.stringify(pack)], { type: "application/json" });
  requireValid(blob.size <= 64 * MiB);
  checkPack(pack);
  return { pack, blob };
}
byId("check").onclick = async () => {
  resetBuild();
  const id = generation;
  feedback("検査中[けんさちゅう]…");
  byId("check").disabled = true;
  try {
    const result = await buildPack(
      byId("yaml").value,
      Array.from(byId("pictures").files),
    );
    if (generation !== id) return;
    items = catalog({ addons: [result.pack] }, new Map(baseItems));
    const goods = [...items.values()].filter((it) => it.source === "addon");
    byId("products").innerHTML = goods
      .map(
        (it) =>
          '<button class="card series' +
          it.i +
          '" data-id="' +
          it.id +
          '"><span class="tile">' +
          itemArt(it, true) +
          "</span>" +
          labelOf(it) +
          "<small>ジュエル " +
          prices[it.kind] +
          jp("個[こ]") +
          "</small></button>",
      )
      .join("");
    tryOn(goods[0]);
    feedback(
      goods.length +
        "点[てん]を 確認[かくにん]しました。基準価格[きじゅんかかく]を 表示[ひょうじ]しています。",
    );
    output = result;
    byId("write").disabled = false;
    if (matchMedia("(max-width:899px)").matches)
      byId("preview").scrollIntoView({ block: "start" });
  } catch (error) {
    if (id === generation)
      feedback(
        error.mark
          ? "YAMLの " +
              (error.mark.line + 1) +
              "行目[ぎょうめ]を 確認[かくにん]してね。"
          : error.message.includes("[")
            ? error.message
            : "YAMLと 画像[がぞう]を 確認[かくにん]してね。",
      );
  } finally {
    byId("check").disabled = false;
  }
};
byId("write").onclick = () => {
  if (!output) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(output.blob);
  a.download = output.pack.addon_id + ".addon.json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
byId("products").onclick = (e) => {
  const id = e.target.closest("button")?.dataset.id;
  if (id) tryOn(items.get(id));
};
byId("insert").onclick = sample;
byId("source").onchange = async (e) => {
  resetBuild();
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 2 * MiB) return feedback("ファイルが 大[おお]きすぎます。");
  byId("yaml").value = await file.text();
  resetBuild();
};
byId("style").onchange = resetDress;
for (const id of ["px", "py", "closeUp"]) byId(id).oninput = preview;
byId("pictures").onchange = byId("yaml").oninput = resetBuild;
sample();
