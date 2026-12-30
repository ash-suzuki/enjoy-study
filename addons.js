// Both the stand-alone builder and the game validate the actual image bytes.
const MiB = 1048576;
function requireValid(
  value,
  message = "ファイルの 形式[けいしき]を 確認[かくにん]してね。",
) {
  if (!value) throw Error(message);
}
const packId = (s) => typeof s === "string" && /^[a-z][a-z0-9-]{0,63}$/.test(s);
const hashBytes = async (bytes) =>
  !crypto.subtle
    ? sha256(bytes)
    : Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
        (b) => b.toString(16).padStart(2, "0"),
      ).join("");
const from64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
function to64(bytes) {
  let text = "";
  for (let i = 0; i < bytes.length; i += 32768)
    text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(text);
}
function keysOnly(o, keys) {
  requireValid(
    o &&
      typeof o === "object" &&
      !Array.isArray(o) &&
      Object.keys(o).every((k) => keys.includes(k)),
  );
}
function checkName(s) {
  requireValid(
    typeof s === "string" &&
      s.trim() &&
      s.length <= 400 &&
      !/[<>&一-龥々\[\]]/.test(
        s.replace(/<ruby>[一-龥々]+<rt>[ぁ-ん]+<\/rt><\/ruby>/g, ""),
      ),
    "名前[なまえ]の 文字[もじ]と ふりがなを 確認[かくにん]してね。",
  );
}
const addonLabel = (s) =>
  s.replace(/<ruby>([一-龥々]+)<rt>([ぁ-ん]+)<\/rt><\/ruby>/g, "$1[$2]");
function imageFormat(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const str = (a, n) => String.fromCharCode(...bytes.subarray(a, a + n));
  const png = str(0, 8) === "\x89PNG\r\n\x1a\n";
  requireValid(png || (str(0, 4) === "RIFF" && str(8, 4) === "WEBP"));
  for (let i = png ? 8 : 12; i < bytes.length;) {
    const kind = str(i + (png ? 4 : 0), 4),
      n = view.getUint32(i + (png ? 0 : 4), !png);
    requireValid(!["acTL", "ANIM", "ANMF"].includes(kind));
    i += n + (png ? 12 : 8 + (n % 2));
    requireValid(i <= bytes.length);
  }
  if (png)
    requireValid(view.getUint32(16) <= 4096 && view.getUint32(20) <= 4096);
  return png ? "image/png" : "image/webp";
}
async function assetRecord(id, bytes) {
  requireValid(packId(id) && bytes.length <= 8 * MiB);
  const mime = imageFormat(bytes),
    url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const width = img.naturalWidth,
      height = img.naturalHeight;
    requireValid(width > 0 && height > 0 && Math.max(width, height) <= 4096);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const pixels = ctx.getImageData(0, 0, width, height).data;
    let clear = false,
      solid = false;
    for (let i = 3; i < pixels.length && !(clear && solid); i += 4) {
      clear ||= pixels[i] === 0;
      solid ||= pixels[i] >= 160;
    }
    canvas.width = 0;
    requireValid(
      clear && solid,
      "背景[はいけい]が 透明[とうめい]な 画像[がぞう]を 選[えら]んでね。",
    );
    return {
      asset_id: id,
      mime,
      width,
      height,
      bytes: bytes.length,
      sha256: await hashBytes(bytes),
      data: to64(bytes),
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
const baseKeys = [
  "format_version",
  "addon_id",
  "revision",
  "name_html",
  "template_id",
  "items",
  "assets",
];
function checkPack(pack, saved = false) {
  keysOnly(pack, saved ? [...baseKeys, "disabled"] : baseKeys);
  requireValid(
    !saved || pack.disabled === undefined || typeof pack.disabled === "boolean",
  );
  requireValid(
    pack.format_version === 1 &&
      ["hero-v1", "hero-v2"].includes(pack.template_id) &&
      packId(pack.addon_id) &&
      pack.addon_id !== "core" &&
      Number.isSafeInteger(pack.revision) &&
      pack.revision > 0,
  );
  checkName(pack.name_html);
  requireValid(
    Array.isArray(pack.items) &&
      pack.items.length > 0 &&
      pack.items.length <= (saved ? 2048 : 256) &&
      Array.isArray(pack.assets),
  );
  const ids = new Set(),
    files = new Map(),
    seen = new Set();
  for (const a of pack.assets) {
    keysOnly(a, [
      "asset_id",
      "mime",
      "width",
      "height",
      "bytes",
      "sha256",
      "data",
    ]);
    requireValid(
      packId(a.asset_id) &&
        !files.has(a.asset_id) &&
        ["image/png", "image/webp"].includes(a.mime) &&
        typeof a.data === "string" &&
        a.data.length <= 12 * MiB &&
        a.bytes <= 8 * MiB &&
        /^[0-9a-f]{64}$/.test(a.sha256),
    );
    files.set(a.asset_id, a);
  }
  for (const it of pack.items) {
    const equip = it.kind === "equipment";
    keysOnly(it, [
      "id",
      "kind",
      "price_class",
      "variants",
      ...(equip ? ["slot"] : ["surface", "display_width", "max_instances"]),
      ...(saved ? ["retired"] : []),
    ]);
    requireValid(
      (it.retired === undefined || it.retired === true) &&
        packId(it.id) &&
        !ids.has(it.id),
    );
    ids.add(it.id);
    if (equip)
      requireValid(
        (pack.template_id === "hero-v1" ? oldSlots : slots).includes(it.slot) &&
          it.slot === it.price_class,
      );
    else
      requireValid(
        it.kind === "furniture" &&
          Object.hasOwn(limits, it.price_class) &&
          ["floor", "wall"].includes(it.surface) &&
          it.max_instances === limits[it.price_class] &&
          Number.isInteger(it.display_width) &&
          it.display_width > 0 &&
          it.display_width <= 1600,
      );
    keysOnly(it.variants, series);
    for (const t of series) {
      const v = it.variants[t];
      keysOnly(
        v,
        saved
          ? ["name_html", "asset_id", "width", "height", "digest"]
          : ["name_html", "asset_id"],
      );
      checkName(v.name_html);
      const a = files.get(v.asset_id);
      requireValid(
        packId(v.asset_id) &&
          (a ||
            (saved && (it.retired || (pack.disabled && !pack.assets.length)))),
      );
      if (a && v.digest !== undefined) requireValid(v.digest === a.sha256);
      if (a) v.digest = a.sha256;
      requireValid(/^[0-9a-f]{64}$/.test(v.digest));
      if (a) {
        v.width = a.width;
        v.height = a.height;
        seen.add(v.asset_id);
      }
      requireValid(
        [v.width, v.height].every(
          (n) => Number.isInteger(n) && n > 0 && n <= 4096,
        ),
      );
      const h = Math.round((it.display_width * v.height) / v.width);
      requireValid(
        equip
          ? (v.width === 1024 && v.height === 1536) ||
              (pack.template_id === "hero-v2" &&
                v.width === 512 && v.height === 768)
          : h >= 1 && h <= 1200,
        "画像[がぞう]の 大[おお]きさを 確認[かくにん]してね。",
      );
    }
  }
  requireValid(seen.size === files.size);
}
async function checkImages(pack) {
  for (const a of pack.assets) {
    const verified = await assetRecord(a.asset_id, from64(a.data));
    requireValid(
      Object.keys(verified).every((k) => a[k] === verified[k]),
      "画像[がぞう]が 壊[こわ]れています。",
    );
  }
}
function updatePack(old, pack) {
  if (!old) return pack;
  requireValid(pack.template_id === old.template_id);
  requireValid(
    pack.revision >= old.revision,
    "もっと 新[あたら]しい 版[ばん]が あります。",
  );
  if (old.disabled && old.assets.length && old.revision === pack.revision)
    pack.disabled = true;
  const items = new Map(pack.items.map((it) => [it.id, it]));
  const files = new Map(old.assets.map((a) => [a.asset_id, a]));
  const same = pack.revision === old.revision;
  if (same) {
    requireValid(
      pack.name_html === old.name_html &&
        old.items.filter((it) => !it.retired).length === items.size,
    );
  }
  for (const prev of old.items) {
    const next = items.get(prev.id);
    if (next) {
      requireValid(
        [
          "kind",
          "slot",
          "surface",
          "display_width",
          "price_class",
          "max_instances",
        ].every((k) => prev[k] === next[k]),
      );
      for (const t of series) {
        const a = prev.variants[t],
          b = next.variants[t];
        if (same)
          requireValid(
            !prev.retired &&
              a.name_html === b.name_html &&
              a.asset_id === b.asset_id &&
              a.digest === b.digest,
          );
      }
    } else {
      requireValid(!same || prev.retired);
      const retired = structuredClone(prev);
      retired.retired = true;
      for (const v of Object.values(retired.variants)) {
        const file = files.get(v.asset_id);
        if (!file) {
          v.asset_id = "r" + v.digest.slice(0, 60);
          continue;
        }
        let key = file.asset_id;
        if (
          pack.assets.some(
            (a) => a.asset_id === key && a.sha256 !== file.sha256,
          )
        ) {
          key = "r" + file.sha256.slice(0, 60);
          requireValid(
            !pack.assets.some(
              (a) => a.asset_id === key && a.sha256 !== file.sha256,
            ),
          );
        }
        if (!pack.assets.some((a) => a.asset_id === key))
          pack.assets.push({ ...file, asset_id: key });
        v.asset_id = key;
      }
      pack.items.push(retired);
    }
  }
  return pack;
}
async function loadAddon(file, u) {
  requireValid(file.size <= 64 * MiB);
  const pack = JSON.parse(await file.text());
  checkPack(pack);
  await checkImages(pack);
  const old = u.addons?.find((a) => a.addon_id === pack.addon_id);
  updatePack(old, pack);
  checkPack(pack, true);
  return pack;
}
