"""制服の暗い輪郭、または足元の透過素材から履き口の高さを測る。元画像は読み取り専用。"""

import argparse
from pathlib import Path

import numpy as np
from PIL import Image


DEFAULT = Path(__file__).resolve().parents[4] / "docs/art/neutral.png"

# 名称、中心 x、横半径、左右端の予測 y、落差、暗線の探索半径（px）。
# 左右端に近い 3 px は縫い目や輪郭の縦線が混ざるため除く。
CURVES = [
    ("腰帯", 514, 76, 551, 5, 3),
    ("裾", 512, 188, 820.46, 24.54, 5),
    ("靴下・画面左", 428, 44, 1142.31, 12.69, 4),
    ("靴下・画面右", 590, 44, 1142.31, 12.69, 4),
]

# 分割後の制服。腰帯と履き口は新しい絵の輪郭を基準にする。
LAYER_CURVES = [
    ("腰帯", 256, 37, 272, 3, 3),
    ("裾", 256, 94, 410, 12, 4),
    ("靴下・画面左", 215, 24, 570, 6, 3),
    ("靴下・画面右", 297, 24, 570, 6, 3),
]


def measure(gray, cx, radius, side, drop, search):
    x = np.arange(cx - radius + 3, cx + radius - 2)
    t = (x - cx) / radius
    arc = np.sqrt(1 - t**2)
    predicted = np.rint(side + drop * arc).astype(int)
    samples = predicted[:, None] + np.arange(-search, search + 1)
    values = gray[samples, x[:, None]]
    offsets = values.argmin(axis=1) - search
    valid = (abs(offsets) < search) & (values.min(axis=1) < 150)
    if valid.sum() < len(x) / 2:
        raise ValueError("予測位置付近に十分な輪郭がありません。原寸で確認してください。")

    # y = 左右端の平均高さ + 左右の傾き × t + 落差 × 半楕円
    matrix = np.column_stack((np.ones_like(t), t, arc))[valid]
    y = (predicted + offsets)[valid]
    fit = np.linalg.lstsq(matrix, y, rcond=None)[0]
    rms = np.mean((matrix @ fit - y) ** 2) ** 0.5
    return fit[0] + fit[2], fit[2], rms


def measure_socks(path):
    # 銀の縁や刺繍は暗線を探すと内側の柄を拾うので、足元単体の外周を使う。
    with Image.open(path) as image:
        if image.size != (512, 768) or "A" not in image.getbands():
            raise ValueError(f"{path} は透過チャンネルのある 512 × 768 の画像にしてください。")
        visible = np.asarray(image.getchannel("A")) >= 128
    results = []
    for side, start, end, center in [("左", 0, 256, 215), ("右", 256, 512, 297)]:
        rows = np.flatnonzero(visible[:, start:end].any(axis=1))
        front = np.flatnonzero(visible[:, center])
        if not rows.size or not front.size:
            raise ValueError(f"{path} の画面{side}に履き口が見つかりません。")
        results.append(f"{side}　上端 {rows[0]}　中央 {front[0]}　落差 {front[0] - rows[0]} px")
    print(path.parent.name, *results, sep="　")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("png", type=Path, nargs="?")
    parser.add_argument("--socks", action="store_true", help="足元の透過PNGを測る。省略時は全衣装")
    args = parser.parse_args()
    if args.socks:
        paths = [args.png] if args.png else sorted(DEFAULT.parent.rglob("shoes.png"))
        if not paths:
            parser.error("足元の画像が見つかりません。")
        for path in paths:
            try:
                measure_socks(path)
            except ValueError as error:
                parser.error(str(error))
        return
    with Image.open(args.png or DEFAULT) as image:
        if image.size not in ((512, 768), (1024, 1536)):
            parser.error("512 × 768 または 1024 × 1536 px の全身絵を指定してください。")
        curves = LAYER_CURVES if image.width == 512 else CURVES
        pixels = np.asarray(image.convert("RGBA"), dtype=float)
    gray = 255 + (pixels[:, :, :3].mean(axis=2) - 255) * pixels[:, :, 3] / 255
    for name, *geometry in curves:
        try:
            center, drop, rms = measure(gray, *geometry)
        except ValueError as error:
            parser.error(f"{name}　{error}")
        print(f"{name}　中央 y = {center:.2f}　落差 {drop:.2f} px　残差 RMS {rms:.2f} px")


if __name__ == "__main__":
    main()
