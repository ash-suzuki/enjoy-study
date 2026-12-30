// The game and the offline workshop use the same composite and thumbnails.
const labelOf = (it) =>
  jp(it.source === "addon" ? addonLabel(it.name) : it.name);
const itemTitle = (it) => jp(themeName(it.i)) + " · " + labelOf(it);
const heroBase = artFile("hero"),
  unavailable = new Set();
// 原画の幅1024を基準にした切り抜き位置。割合に直して新旧両方の画像に使う。
const frames = {
  head: [
    [487, 14, 236],
    [479, 8, 206],
    [453, 2, 282],
    [494, 0, 174],
    [538, 57, 114],
  ],
  wrist: [
    [154, 586, 228],
    [178, 610, 192],
    [146, 578, 232],
    [190, 610, 184],
    [266, 666, 88],
  ],
  outfit: [163, 258, 700],
  shoes: [272, 1050, 478],
};
function itemArt(it, mini = false) {
  if (!it) return "";
  if (!it.src) return '<span class="missing">?</span>';
  const style = [];
  if (!it.shape && it.variant)
    style.push("filter:hue-rotate(" + it.variant * 43 + "deg) saturate(1.15)");
  const crop = mini && !it.width;
  if (crop) {
    const frame = frames[it.kind],
      [x, y, w] =
        it.crop ??
        (Array.isArray(frame[0]) ? frame[it.i < 0 ? 4 : it.i] : frame);
    style.push(
      "left:" + (-100 * x) / w + "%",
      "top:" + (-100 * y) / w + "%",
      "width:" + 102400 / w + "%",
    );
  }
  return (
    '<img draggable="false" alt="" src="' +
    it.src +
    '" style="' +
    style.join(";") +
    '" class="' +
    (crop ? "crop " : mini && it.surface === "rug" ? "rug-sample " : "") +
    (it.original === "weapon" ? "old-wand" : "") +
    '">'
  );
}
function avatar(all, dress) {
  if (unavailable.has(heroBase)) return '<span class="missing">?</span>';
  let html =
    '<img class="base" src="' + heroBase + '" draggable="false" alt="">';
  for (const slot of layers) {
    const item = all.get(dress[slot]),
      base = all.get(starterId(slot));
    const ready = item?.src && !unavailable.has(item.src);
    // A v1 half-garment is always backed by the uniform.
    if (
      (slot === "outfit" &&
        (!ready || ["top", "bottom"].includes(item.original))) ||
      (!ready && dress[slot])
    ) {
      if (!unavailable.has(base.src)) html += itemArt(base);
    }
    if (ready) html += itemArt(item);
  }
  return html;
}
const roomPos = (item, f) =>
  "left:" +
  f.x / 16 +
  "%;top:" +
  f.y / 12 +
  "%;width:" +
  item.width / 16 +
  "%;height:" +
  item.height / 12 +
  "%;";
// Back to front in the 1600 × 1200 room. The sofa and table were originally
// aligned on a 1448 × 1086 canvas. Keep their subpixel coordinates.
const originalPatch = (...coords) => coords.map((n) => (n * 1600) / 1448);
const roomPatches = {
  rug: [94, 793, 1400, 354],
  sofa: originalPatch(37, 376, 531, 322),
  bed: [1248, 430, 352, 480],
  wallclock: [1127, 251, 88, 148],
  desk: originalPatch(16, 698, 466, 353),
};
// Standard bed, rug and sofa are already painted into the room.
const defaultPatches = { desk: artFile("desk-default"), wallclock: artFile("wallclock-default") };
const tableCenters = [
  [146, 852],
  [279, 847],
  [408, 838],
];
const tableFootprints = {
  grimoire: [118, 0.945],
  lamp: [92, 0.915],
  plant: [101, 0.94],
  hourglass: [83, 0.937],
  musicbox: [100, 0.93],
  palace: [114, 0.914],
  ...Object.fromEntries(
    Object.entries(keepsakes).map(([key, spec]) => [key, spec.slice(2)]),
  ),
};
function displayHTML(all, display, editable = false, highlight = "") {
  const element = (slot, visual, style, cls = "") => {
    const label = all.get(display[slot]),
      title = label
        ? labelOf(label)
        : jp(slot === "wand" ? "杖置[つえお]き" : furniture[slot][0]);
    const tag = editable ? "button" : "div";
    return (
      "<" +
      tag +
      ' class="fixture ' +
      cls +
      (slot === highlight ? " focused" : "") +
      '" style="' +
      style +
      '" ' +
      (editable ? 'data-act="focusSlot:' + slot + '"' : "") +
      ">" +
      visual +
      '<span class="sr">' +
      title +
      "</span></" +
      tag +
      ">"
    );
  };
  let html = "";
  for (const [slot, [x, y, w, h]] of Object.entries(roomPatches)) {
    const it = all.get(display[slot]);
    const src = it?.src ?? defaultPatches[slot];
    if (!src && !editable) continue;
    const img = src ? '<img alt="" src="' + src + '">' : "";
    html += element(
      slot,
      img,
      roomPos({ width: w, height: h }, { x, y }),
      slot,
    );
  }
  tableSlots.forEach((slot, i) => {
    const it = all.get(display[slot]);
    if (!it) return;
    // Coordinates are the centres of the footprints, not the lower edges
    // of the image. The book touches the table at its two front feet.
    const [x, y] = tableCenters[i];
    const [width, contact] = tableFootprints[it.shape];
    const horizon = 395;
    const w = (width * (y - horizon)) / (tableCenters[1][1] - horizon);
    const h = (w * it.height) / it.width;
    html += element(
      slot,
      itemArt(it),
      roomPos({ width: w, height: h }, { x: x - w / 2, y: y - h * contact }),
      "prop " + it.shape,
    );
  });
  const wand = all.get(display.wand);
  const stand = '<img src="assets/room/stand.webp" alt="">';
  const art = wand?.src
    ? '<span class="staff">' + itemArt(wand) + "</span>" + stand
    : "";
  html += element(
    "wand",
    stand + art,
    roomPos({ width: 160, height: 116 }, { x: 1240, y: 921 }),
    "stand",
  );
  return html;
}
