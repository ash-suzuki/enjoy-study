"""無属性の制服の暗い輪郭を測る。元画像は読み取り専用。"""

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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("png", type=Path, nargs="?", default=DEFAULT)
    args = parser.parse_args()
    with Image.open(args.png) as image:
        if image.size != (1024, 1536):
            parser.error("1024 × 1536 px の全身絵を指定してください。")
        pixels = np.asarray(image.convert("RGBA"), dtype=float)
    gray = 255 + (pixels[:, :, :3].mean(axis=2) - 255) * pixels[:, :, 3] / 255
    for name, *geometry in CURVES:
        try:
            center, drop, rms = measure(gray, *geometry)
        except ValueError as error:
            parser.error(f"{name}　{error}")
        print(f"{name}　中央 y = {center:.2f}　落差 {drop:.2f} px　残差 RMS {rms:.2f} px")


if __name__ == "__main__":
    main()
