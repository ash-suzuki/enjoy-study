"""対称素体と標準の全衣装を原寸で検査する。実行には Pillow と NumPy が必要。"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "docs/art"
NEUTRAL = ART / "neutral-layers"
TEMPLATE = json.loads((ROOT / "hero-v2.json").read_text())
GUIDES = TEMPLATE["guides"]
WIDTH, HEIGHT = TEMPLATE["canvas"]


def layer(path, game):
    """透明部分の未使用の色を除き、制作画像とゲームで同じ画素を使う。"""
    with Image.open(path) as png, Image.open(ROOT / game) as webp:
        assert png.size == webp.size == (WIDTH, HEIGHT), path
        a, b = np.asarray(png.convert("RGBA")), np.asarray(webp.convert("RGBA"))
    assert np.array_equal(a[:, :, 3], b[:, :, 3]), game
    visible = a[:, :, 3] > 0
    assert np.array_equal(a[visible], b[visible]), game
    return a


def check_body():
    assert GUIDES["center_x"] * 2 == WIDTH
    for name in ("shoulders", "knees", "socks", "soles"):
        (x1, y1), (x2, y2) = GUIDES[name]
        assert x1 + x2 == WIDTH and y1 == y2, name
    hero = layer(NEUTRAL / "base.png", TEMPLATE["base"])
    with Image.open(NEUTRAL / "body-mask.png") as image:
        mask = np.asarray(image)
    assert mask.shape == (HEIGHT, WIDTH) and np.array_equal(mask, mask[:, ::-1])
    # 髪が後ろにある輪郭の半透明部分は合成後の色が左右で異なる。
    assert np.all(mask <= hero[:, :, 3])
    solid = mask == 255
    assert np.array_equal(hero[solid], hero[:, ::-1][solid])
    assert np.array_equal(mask[360:], hero[360:, :, 3])
    return mask >= 128


def check_set(folder, body):
    name = "neutral" if folder == NEUTRAL else folder.name
    parts = {}
    for slot in TEMPLATE["layers"]:
        stem = f"prize-{name}-{slot}" if folder.parent.name == "prize-layers" else f"{slot}-{name}"
        rgba = layer(folder / f"{slot}.png", f"assets/room/{stem}.webp")
        parts[slot] = rgba[:, :, 3] >= 128

    # 画面左右の手首から指先までをスカートの手前に残す。
    y, x = np.ogrid[:HEIGHT, :WIDTH]
    hands = body & (y >= 344) & (y <= 430) & ((x < 178) | (x >= WIDTH - 178))
    assert not np.any(parts["outfit"] & hands), f"{name} の裾が手に重なっています"
    shoes = parts["shoes"]
    top = np.nonzero(shoes)[0].min()
    drop = 7 if name == "cool" else 6
    for cx, _ in GUIDES["socks"]:
        assert np.flatnonzero(shoes[:, cx])[0] == top + drop, f"{name} の履き口"
    rim = shoes[top:top + drop + 1]
    assert np.array_equal(rim, rim[:, ::-1]), f"{name} の履き口の左右差"
    assert not np.any(body & (y > top + drop) & ~shoes), f"{name} の足元から脚が見えます"


if __name__ == "__main__":
    body = check_body()
    folders = sorted(p.parent for p in ART.rglob("outfit.png"))
    assert len(folders) == 7
    for folder in folders:
        check_set(folder, body)
    print("共通素体の対称性、全7着の手と足元、全29枚のPNGとWebPの一致を確認しました。")
