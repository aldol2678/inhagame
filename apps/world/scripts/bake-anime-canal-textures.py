#!/usr/bin/env python3
"""Paint the data textures of the anime canal pilot (apps/world/src/anime-canal).

Everything here is drawn from random numbers and simple shapes: no photograph,
no third-party image and no generated-by-service asset is read. The images hold
light and shape data, not final colours; the runtime palette colours them for
day, sunset and night. Run from any directory:

    python3 apps/world/scripts/bake-anime-canal-textures.py [clouds|skyline|brush|paint ...]

Requires numpy and Pillow. The output is deterministic for one numpy version.
"""
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

OUT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                    '..', 'assets', 'anime-canal'))


def smooth(edge0, edge1, x):
    t = np.clip((x - edge0) / (edge1 - edge0), 0, 1)
    return t * t * (3 - 2 * t)


def tile_noise(rng, height, width, cells_y, cells_x):
    """Smooth value noise that repeats on both axes."""
    grid = rng.random((cells_y, cells_x))
    y = np.arange(height) * cells_y / height
    x = np.arange(width) * cells_x / width
    y0, x0 = np.floor(y).astype(int), np.floor(x).astype(int)
    fy, fx = y - y0, x - x0
    fy, fx = (fy * fy * (3 - 2 * fy))[:, None], (fx * fx * (3 - 2 * fx))[None, :]
    y1, x1 = (y0 + 1) % cells_y, (x0 + 1) % cells_x
    a = grid[y0][:, x0] * (1 - fx) + grid[y0][:, x1] * fx
    b = grid[y1][:, x0] * (1 - fx) + grid[y1][:, x1] * fx
    return a * (1 - fy) + b * fy


def fbm(rng, height, width, cells_y, cells_x, octaves=4, gain=.5):
    total, weight, amount = np.zeros((height, width)), 0, 1
    for _ in range(octaves):
        if cells_y > height or cells_x > width:
            break
        total += tile_noise(rng, height, width, cells_y, cells_x) * amount
        weight += amount
        amount *= gain
        cells_y *= 2
        cells_x *= 2
    return total / weight


def blur(image, radius, wrap_x=False):
    """Three box passes, close to a Gaussian of the given radius in pixels."""
    radius = int(round(radius))
    if radius < 1:
        return image
    out = image
    for _ in range(3):
        for axis in (0, 1):
            pad = [(0, 0), (0, 0)]
            pad[axis] = (radius + 1, radius)
            mode = 'wrap' if axis == 1 and wrap_x else 'edge'
            total = np.cumsum(np.pad(out, pad, mode=mode), axis=axis)
            size = 2 * radius + 1
            if axis == 0:
                out = (total[size:] - total[:-size]) / size
            else:
                out = (total[:, size:] - total[:, :-size]) / size
    return out


def save(name, array, quality=88, lossless=False):
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name)
    pixels = np.clip(np.rint(array * 255), 0, 255).astype(np.uint8)
    mode = {3: 'RGB', 4: 'RGBA'}[pixels.shape[2]]
    # exact keeps the light values under transparent pixels, so edges never
    # pick up a dark fringe when the GPU filters them.
    Image.fromarray(pixels, mode).save(path, quality=quality, method=6, exact=True, lossless=lossless,
                                       alpha_quality=92)
    print(f'{name}: {pixels.shape[1]}x{pixels.shape[0]}, {os.path.getsize(path) / 1024:.0f} KB')


# --- clouds -----------------------------------------------------------------
# u = azimuth (0..360 degrees), v = elevation (CLOUD_TOP at the top row, 0 at the bottom).
CLOUD_W, CLOUD_H, CLOUD_TOP = 2048, 512, 62.0
# Azimuth is measured like the runtime does: 0 = +x (east), 90 = +z (north) in
# campus coordinates. The four large heaps sit beside the four reviewed views.
HERO_CLOUDS = [(262, 7.0, 17, 38), (84, 8.0, 15, 34), (176, 7.5, 18, 40), (352, 8.5, 13, 30)]


def cumulus(rng, width, height, base_noise):
    """One heaped cloud on its own canvas: light from left, from right, sky fill, cover."""
    margin = int(height * .35)
    w, h = int(width + margin * 2), int(height * 1.25 + margin)
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float64)
    n1 = base_noise[0][:h, :w] - .5
    n2 = base_noise[1][:h, :w] - .5
    warp = height * (.15 if height < 90 else .075)
    px, py = xx + n1 * warp, yy + n2 * warp
    base = h - margin * .55
    puffs = []

    def crown(t):
        # A lopsided outline: one or two towers over a long flat base.
        value = 0
        for centre, spread, tall in towers:
            value = max(value, tall * np.exp(-abs((t - centre) / spread) ** 3))
        return value * (1 - abs(2 * t - 1) ** 5)

    towers = [(rng.uniform(.30, .70), rng.uniform(.15, .23), 1.0)]
    for _ in range(int(rng.integers(1, 3) + width / height * .8)):
        towers.append((rng.uniform(.10, .90), rng.uniform(.07, .17), rng.uniform(.38, .82)))
    towers.append((.5, .46, .34))
    # A closed row along the foot keeps the base flat and solid.
    row = int(5 + 5.5 * width / height)
    for i in range(row):
        t = .05 + .90 * (i + rng.uniform(-.3, .3)) / (row - 1)
        t = min(.96, max(.04, t))
        radius = height * rng.uniform(.13, .19) * (.55 + .45 * (1 - abs(2 * t - 1) ** 3))
        puffs.append((margin + t * width, base - radius * .55, radius, rng.uniform(-.1, .2) * height))
    count = int(18 + 17 * width / height)
    for _ in range(count):
        t = rng.uniform(.06, .94)
        top = crown(t) * height
        y = rng.uniform(0, 1) ** .8 * top
        radius = height * rng.uniform(.13, .22) * (.70 + .6 * (1 - y / max(top, 1)))
        radius = min(radius, max(height * .07, top * .55))
        puffs.append((margin + t * width, base - y * .88 - radius * .35, radius,
                      rng.uniform(-.25, .25) * height))
    steps = [(4, .52), (3, .5)] if height < 90 else [(5, .56), (4, .52), (3, .5)]
    for level, (children, ratio) in enumerate(steps):
        parents = puffs if level == 0 else puffs[-grown:]
        fresh = []
        for (x, y, radius, z) in parents:
            for _ in range(children):
                angle = rng.uniform(-.12, 1.12) * np.pi
                away = radius * rng.uniform(.62, .95)
                r = radius * ratio * rng.uniform(.75, 1.2)
                if r < height * .012:
                    continue
                fresh.append((x + np.cos(angle) * away, y - np.sin(angle) * away * .92, r,
                              z + radius * rng.uniform(.1, .55)))
        grown = len(fresh)
        puffs += fresh

    surface = np.full((h, w), -1e6)
    for (x, y, r, z) in puffs:
        x0, x1 = int(max(0, x - r - warp)), int(min(w, x + r + warp + 1))
        y0, y1 = int(max(0, y - r - warp)), int(min(h, y + r + warp + 1))
        if x1 <= x0 or y1 <= y0:
            continue
        dx, dy = px[y0:y1, x0:x1] - x, py[y0:y1, x0:x1] - y
        inside = r * r - dx * dx - dy * dy
        ball = np.where(inside > 0, z + np.sqrt(np.maximum(inside, 0)), -1e6)
        np.maximum(surface[y0:y1, x0:x1], ball, out=surface[y0:y1, x0:x1])
    cover = (surface > -1e5).astype(np.float64)
    if cover.sum() < 20:
        return None
    floor = surface[surface > -1e5].min()
    solid = np.where(cover > 0, surface - floor, 0)
    # Fill outside with a blurred copy so slopes at the outline stay soft.
    spread = blur(solid, height * .05) / np.maximum(blur(cover, height * .05), 1e-3)
    solid = np.where(cover > 0, solid, spread * .55)

    def slopes(field, strength):
        gy, gx = np.gradient(field)
        gx, gy = -gx * strength, gy * strength
        length = np.sqrt(gx * gx + gy * gy + 1)
        return gx / length, gy / length, 1 / length

    fine = slopes(blur(solid, max(1, height * .008)), .9)
    broad = slopes(blur(solid, height * .055), 1.15)
    body = slopes(blur(cover * height * .5, height * .16), 1.7)
    nx = fine[0] * .34 + broad[0] * .40 + body[0] * .44
    ny = fine[1] * .34 + broad[1] * .40 + body[1] * .40
    nz = fine[2] * .34 + broad[2] * .40 + body[2] * .34
    length = np.sqrt(nx * nx + ny * ny + nz * nz)
    nx, ny, nz = nx / length, ny / length, nz / length
    crease = np.clip((blur(solid, height * .035) - solid) / (height * .11), 0, 1)
    up = np.clip((base - yy) / (height * 1.02), 0, 1)

    def lit(direction):
        amount = nx * direction * .74 + ny * .62 + nz * .22
        amount = amount * .95 + up * .40 - crease * .40 - .16
        # Two soft steps, the way a painter blocks in light before details.
        return .36 * smooth(-.10, .22, amount) + .64 * smooth(.26, .52, amount)

    fill = np.clip(.30 + up * .52 + ny * .22 - crease * .35, 0, 1)
    edge = blur(cover, max(1, height * .012))
    ragged = .5 + (base_noise[2][:h, :w] - .5) * .75
    foot = smooth(0, 1, (base + height * .06 - yy) / (height * .20) + (ragged - .5) * .9)
    alpha = smooth(.12, .78, edge) * foot
    return lit(-1), lit(1), fill, alpha


def clouds():
    rng = np.random.default_rng(20261223)
    canvas = np.zeros((CLOUD_H, CLOUD_W, 4))
    canvas[..., :3] = [.8, .8, .62]
    degrees = CLOUD_W / 360.0

    # A few high, thin veils first; they sit behind every heap.
    sweep = fbm(rng, CLOUD_H, CLOUD_W, 24, 10, 4, .55)
    streak = blur(sweep, 1.5, True)
    rows = np.linspace(CLOUD_TOP, 0, CLOUD_H)[:, None]
    band = smooth(24, 38, rows) * (1 - smooth(52, 61, rows))
    where = smooth(.50, .72, fbm(rng, CLOUD_H, CLOUD_W, 3, 5, 2))
    canvas[..., 3] = smooth(.50, .80, streak) * band * where * .34

    # Heaps as (azimuth, foot, height, width) in degrees: long banks on the
    # horizon, loose mid-size groups, and four large ones that frame the views.
    heaps = []
    for index in range(11):
        tall = rng.uniform(2.6, 5.2)
        heaps.append(((index + rng.uniform(.05, .95)) * 360 / 11, rng.uniform(1.0, 3.2), tall,
                      tall * rng.uniform(4.2, 8.0)))
    for index in range(7):
        centre = (index + rng.uniform(.1, .9)) * 360 / 7
        foot = rng.uniform(5.5, 10)
        for _ in range(rng.integers(1, 4)):
            tall = rng.uniform(3.2, 7.5)
            heaps.append((centre + rng.uniform(-15, 15), foot + rng.uniform(-1.2, 2.4), tall,
                          tall * rng.uniform(1.9, 3.6)))
    for _ in range(6):
        tall = rng.uniform(1.6, 3.4)
        heaps.append((rng.uniform(0, 360), rng.uniform(16, 34), tall, tall * rng.uniform(2.2, 4.0)))
    for (azimuth, foot, tall, wide) in HERO_CLOUDS:
        heaps.append((azimuth, foot, tall, wide))
    heaps.sort(key=lambda heap: heap[2])

    for (azimuth, foot, tall, wide) in heaps:
        vertical = CLOUD_H / CLOUD_TOP
        # Paint square pixels, then fit the wide-angle grid.
        scale = max(vertical, degrees) * 1.6
        width, height = wide * scale, tall * scale
        size = (int(height * 2.2) + 8, int(width + height) + 8)
        noise = [fbm(rng, *size, 5, max(4, int(5 * size[1] / size[0])), 4, .55) for _ in range(3)]
        heap = cumulus(rng, width, height, noise)
        if heap is None:
            continue
        h, w = heap[0].shape
        target_w = max(2, int(round(w * degrees / scale / np.cos(np.radians(min(foot + tall * .5, 55))))))
        target_h = max(2, int(round(h * vertical / scale)))
        layer = [np.asarray(Image.fromarray(c.astype(np.float32)).resize((target_w, target_h), Image.LANCZOS))
                 for c in heap]
        bottom = CLOUD_H - foot * vertical + target_h * .10
        y0 = int(round(bottom - target_h))
        x0 = int(round(azimuth * degrees - target_w / 2))
        ys = np.arange(target_h) + y0
        keep = (ys >= 0) & (ys < CLOUD_H)
        xs = (np.arange(target_w) + x0) % CLOUD_W
        alpha = np.clip(layer[3], 0, 1)[keep]
        haze = np.clip(1 - foot / 9, 0, 1) * .35
        grid = np.ix_(ys[keep], xs)
        old = canvas[grid]
        fresh = np.stack([np.clip(c, 0, 1)[keep] for c in layer[:3]], axis=-1)
        fresh = fresh * (1 - haze) + np.array([.72, .72, .70]) * haze
        total = alpha + old[..., 3] * (1 - alpha)
        old[..., :3] = np.where(total[..., None] > 1e-4,
                                (fresh * alpha[..., None] + old[..., :3] * (old[..., 3] * (1 - alpha))[..., None])
                                / np.maximum(total, 1e-4)[..., None], old[..., :3])
        old[..., 3] = total
        canvas[grid] = old

    # Carry light values a little beyond the outline for clean filtering.
    alpha = canvas[..., 3]
    solid = (alpha > .5).astype(np.float64)
    weight = blur(solid, 3, True)
    for channel in range(3):
        grown = blur(canvas[..., channel] * solid, 3, True) / np.maximum(weight, 1e-4)
        canvas[..., channel] = np.where((alpha < .5) & (weight > .01), grown, canvas[..., channel])
    save('clouds.webp', canvas, 86)


# --- skyline ----------------------------------------------------------------
# u = azimuth, v = elevation from SKY_LOW (bottom row) to SKY_HIGH (top row).
# R: tone (below .5 = foliage and hills, above .5 = walls), G: window lit at
# night, B: distance haze, A: cover.
SKY_W, SKY_H, SKY_LOW, SKY_HIGH = 4096, 256, -5.0, 11.0

# From, to (degrees), height of the tallest towers above the horizon, share of
# the ground they fill. These rows follow the field photographs taken beside the
# canal and before the main hall; every other direction is an estimate.
DISTRICTS = [(176, 184, 7.4, .95), (184, 192, 7.8, .80), (192, 213, 8.6, .78), (213, 230.5, 9.2, .95),
             (230.5, 240.8, 7.9, .95), (240.8, 246.8, 1.2, .10), (246.8, 257.5, 6.9, .90),
             (257.5, 261.5, 5.6, .85), (261.5, 274, 1.6, .20)]


def district(azimuth):
    azimuth %= 360
    for start, end, height, share in DISTRICTS:
        if start <= azimuth < end:
            return height, share
    height = 2.7
    for centre, spread, tall in [(300, 24, 2.8), (345, 22, 2.2), (30, 24, 1.8), (150, 14, .8)]:
        gap = abs((azimuth - centre + 180) % 360 - 180)
        height += tall * np.exp(-(gap / spread) ** 2)
    return height, .30 + height * .07


def skyline():
    rng = np.random.default_rng(49052)
    k = 2
    w, h = SKY_W * k, SKY_H * k
    tone, glow, haze, cover = [Image.new('L', (w, h), 0) for _ in range(4)]
    pens = [ImageDraw.Draw(i) for i in (tone, glow, haze, cover)]
    per_u, per_v = w / 360.0, h / (SKY_HIGH - SKY_LOW)
    row = lambda elevation: (SKY_HIGH - elevation) * per_v

    def rect(x0, y0, x1, y1, t, g, z):
        for shift in (-w, 0, w):
            box = [round(x0 + shift), round(y0), round(x1 + shift) - 1, round(y1) - 1]
            if box[2] < 0 or box[0] >= w or box[2] < box[0] or box[3] < box[1]:
                continue
            for pen, value in zip(pens, (t, g, z, 1)):
                if value is not None:
                    pen.rectangle(box, fill=int(np.clip(value, 0, 1) * 255))

    def ridge(low, high, cells, tone_value, haze_value, wobble=0.0):
        line = fbm(rng, 1, w, 1, cells, 4, .5)[0]
        line = (line - line.min()) / (line.max() - line.min())
        tops = row(low + (high - low) * line)
        for x in range(0, w, 2):
            rect(x, tops[x], x + 2, h, tone_value, 0, haze_value)

    def tower(azimuth, width, top, depth, near):
        x0, x1 = azimuth * per_u, (azimuth + width) * per_u
        y0, y1 = row(top), row(-.4)
        side = (x1 - x0) * rng.uniform(.20, .38)
        # One sun for the whole town, a late morning in the south (270 degrees):
        # the wall that looks that way is light, the one around the corner blue.
        beyond = (azimuth - 270 + 180) % 360 - 180
        low_lit = (beyond > 0) != (rng.random() < .10)
        glass = near and rng.random() < .28
        front = rng.uniform(.90, .99) - .05 * (1 + np.cos(np.radians(beyond))) - (.20 if glass else 0)
        wall = lambda value: max(value, .56)
        shade = wall(front - rng.uniform(.28, .38))
        fx0, fx1 = (x0, x1 - side) if low_lit else (x0 + side, x1)
        rect(x0, y0, x1, y1, shade, 0, depth)
        rect(fx0, y0, fx1, y1, front, 0, depth)
        if rng.random() < .8:
            cap = (fx1 - fx0) * rng.uniform(.25, .5)
            cx = rng.uniform(fx0, fx1 - cap)
            rect(cx, y0 - rng.uniform(.10, .30) * per_v, cx + cap, y0, wall(front - .10), 0, depth)
        floor = max(5.0, per_v * rng.uniform(.150, .185) * (1 if near else .8))
        columns = max(2, int((fx1 - fx0) / (per_u * (.34 if near else .28))))
        cell = (fx1 - fx0) / columns
        core = rng.integers(0, columns)
        y = y0 + floor * 1.1
        while y < y1:
            rect(fx0, y - 1, fx1, y, wall(front - .10), None, None)
            for column in range(columns):
                a = fx0 + column * cell + cell * .16
                b = fx0 + (column + 1) * cell - cell * .16
                lit = rng.random() < .34
                value = rng.uniform(.45, 1) if lit else 0
                if column == core:
                    rect(a + cell * .2, y + floor * .15, b - cell * .2, y + floor * .85, wall(front - .20), value * .4, None)
                else:
                    rect(a, y + floor * .22, b, y + floor * .74, wall(front - rng.uniform(.20, .30)), value, None)
            if rng.random() < .22:
                inner = (x1 - side, x1) if low_lit else (x0, x0 + side)
                rect(inner[0] + side * .35, y + floor * .25, inner[1] - side * .35, y + floor * .75,
                     wall(shade - .06), rng.uniform(.3, .8) * (rng.random() < .4), None)
            y += floor
        if glass:                                                    # light ribs on the darker towers
            for column in range(columns + 1):
                x = fx0 + column * cell
                rect(x - cell * .09, y0, x + cell * .09, y1, front + .20, 0, None)

    ridge(.6, 2.6, 7, .30, .80)
    ridge(.3, 1.7, 15, .27, .62)
    azimuth = 0.0
    while azimuth < 360:
        width = rng.uniform(1.0, 2.4)
        rise, share = min(district(azimuth), district(azimuth + width))
        if rng.random() < (min(.86, share + .25) if share > .25 else share):
            tower(azimuth, width, rise * rng.uniform(.56, .86), rng.uniform(.42, .56), False)
        azimuth += width * rng.uniform(.75, 1.25)
    azimuth = 0.0
    while azimuth < 360:
        slab = rng.random() < .30
        width = rng.uniform(3.6, 6.0) if slab else rng.uniform(1.5, 2.8)
        rise, share = min(district(azimuth), district(azimuth + width))
        if rng.random() < share:
            top, depth = rise * (rng.uniform(.70, .88) if slab else rng.uniform(.76, 1.0)), rng.uniform(.14, .28)
            if not slab and rng.random() < .55:                      # a lower twin leans against it
                tower(azimuth + width * .7, width * rng.uniform(.6, .9), top * rng.uniform(.82, .95), depth + .05, True)
            tower(azimuth, width, top, depth, True)
        azimuth += width * rng.uniform(1.0, 1.35)
    azimuth = 0.0
    while azimuth < 360:
        width = rng.uniform(1.6, 5.0)
        if rng.random() < .5:
            tower(azimuth, width, rng.uniform(1.0, 2.4), rng.uniform(.10, .20), True)
        azimuth += width * rng.uniform(1.0, 1.9)

    data = [np.asarray(i).astype(np.float64) / 255 for i in (tone, glow, haze, cover)]
    # Tree belt: rounded crowns, light above and dark below, down to the foot.
    yy = np.arange(h)[:, None]
    for (low, high, size, far, light) in [(.85, 2.05, .95, .26, .40), (.35, 1.35, 1.2, .14, .36),
                                          (-.35, .60, 1.6, .05, .33)]:
        top = np.full(w, float(h))
        crowns = int(360 / size * 1.5)
        shade = np.zeros((h, w))
        shape = np.zeros((h, w), dtype=bool)
        rise = fbm(rng, 1, w, 1, 26, 3, .55)[0]
        for index in range(crowns):
            cx = (index + rng.uniform(-.4, .4)) * w / crowns
            radius = size * rng.uniform(.34, .62) * per_u
            cy = row(low + (high - low) * rise[int(cx) % w] + rng.uniform(-.12, .16)) + radius * .55
            xs = np.arange(int(cx - radius), int(cx + radius) + 1)
            dx = (xs - cx) / radius
            arch = np.sqrt(np.maximum(0, 1 - dx * dx)) * radius * .92
            y0 = np.maximum(0, (cy - arch)).astype(int)
            tint = rng.uniform(-.05, .05)
            for x, y, d in zip(xs % w, y0, dx):
                y_end = min(h, int(cy + radius * .5))
                if y >= y_end:
                    continue
                span = np.arange(y, y_end)
                shade[span, x] = light + tint - .20 * smooth(0, radius * 1.3, span - y) - .05 * d
                shape[span, x] = True
                top[x] = min(top[x], y)
        for _ in range(64):
            gap = top >= h
            if not gap.any():
                break
            top = np.where(gap, np.minimum(np.roll(top, 1), np.roll(top, -1)), top)
        fill = yy >= top[None, :]
        body = fill & ~shape
        shade[body] = light - .22
        data[0] = np.where(fill, np.clip(shade, .06, .46), data[0])
        data[1] = np.where(fill, 0, data[1])
        data[2] = np.where(fill, far, data[2])
        data[3] = np.where(fill, 1, data[3])
    solid = data[3]
    # Fill the open sky with the nearest wall tone below it (no dark fringe).
    for index in (0, 2):
        base = np.where(solid > 0, data[index], np.nan)
        for y in range(h - 2, -1, -1):
            base[y] = np.where(np.isnan(base[y]), base[y + 1], base[y])
        data[index] = base
    small = [d.reshape(SKY_H, k, SKY_W, k).mean(axis=(1, 3)) for d in data]
    save('skyline.webp', np.stack(small, axis=-1), 84)


# --- brush marks --------------------------------------------------------------
# A 2x2 atlas of leaf masses: needles, broad leaves, blossoms, needles again.
# R: tone of each mark, G: 1 on petals, A: cover.
def brush():
    rng = np.random.default_rng(7705)
    size, k = 256, 4
    atlas = np.zeros((size * 2, size * 2, 4))

    def cell(kind, seed):
        gen = np.random.default_rng(seed)
        side = size * k
        tone, petal, cover = [Image.new('L', (side, side), 0) for _ in range(3)]
        pens = [ImageDraw.Draw(i) for i in (tone, petal, cover)]

        def shape(points, t, p=0.0):
            points = [(float(x), float(y)) for x, y in points]
            for pen, value in zip(pens, (t, p, 1)):
                pen.polygon(points, fill=int(np.clip(value, 0, 1) * 255))

        def leaf(x, y, angle, length, width, t, p=0.0, tip=.62):
            c, s = np.cos(angle), np.sin(angle)
            outline = [(0, 0), (.22, .42), (tip, .5), (.86, .3), (1, 0), (.86, -.3), (tip, -.5), (.22, -.42)]
            shape([(x + (u * length) * c - (v * width) * s, y + (u * length) * s + (v * width) * c)
                   for u, v in outline], t, p)

        r = side * .5
        if kind == 'needle':
            marks = 760
            for index in range(marks):
                f = index / marks
                angle = gen.uniform(0, 2 * np.pi)
                radius = gen.uniform(0, 1) ** .5 * .60 * r
                x, y = r + np.cos(angle) * radius, r + np.sin(angle) * radius * .92
                out = np.arctan2(y - r, x - r) if radius > r * .16 else gen.uniform(0, 2 * np.pi)
                heading = out + gen.normal(0, .55)
                up = -np.pi / 2
                blend = .30
                heading = np.arctan2(np.sin(heading) * (1 - blend) + np.sin(up) * blend,
                                     np.cos(heading) * (1 - blend) + np.cos(up) * blend)
                height = 1 - y / side
                t = .30 + .42 * height + .22 * f + gen.normal(0, .09)
                leaf(x, y, heading, r * gen.uniform(.20, .34), r * gen.uniform(.030, .052), t)
        elif kind == 'broad':
            marks = 210
            for index in range(marks):
                f = index / marks
                angle = gen.uniform(0, 2 * np.pi)
                radius = gen.uniform(0, 1) ** .5 * .66 * r
                x, y = r + np.cos(angle) * radius, r + np.sin(angle) * radius * .94
                heading = np.arctan2(y - r, x - r) + gen.normal(0, .8)
                height = 1 - y / side
                t = .26 + .44 * height + .26 * f + gen.normal(0, .10)
                leaf(x, y, heading, r * gen.uniform(.20, .30), r * gen.uniform(.10, .155), t, tip=.5)
        else:
            for index in range(150):
                angle = gen.uniform(0, 2 * np.pi)
                radius = gen.uniform(0, 1) ** .5 * .62 * r
                x, y = r + np.cos(angle) * radius, r + np.sin(angle) * radius * .9
                leaf(x, y, angle + gen.normal(0, .7), r * gen.uniform(.2, .32), r * .085,
                     .22 + .3 * (1 - y / side) + gen.normal(0, .06))
            for index in range(34):
                angle = gen.uniform(0, 2 * np.pi)
                radius = gen.uniform(0, 1) ** .5 * .72 * r
                x, y = r + np.cos(angle) * radius, r + np.sin(angle) * radius * .86 - r * .06
                bloom = r * gen.uniform(.10, .15)
                spin = gen.uniform(0, np.pi)
                petals = 9
                for petal_index in range(petals):
                    a = spin + petal_index * 2 * np.pi / petals
                    leaf(x, y, a, bloom, bloom * .5, .80 + gen.uniform(-.1, .18), 1.0)
                shape([(x + np.cos(a) * bloom * .30, y + np.sin(a) * bloom * .30)
                       for a in np.linspace(0, 2 * np.pi, 10)], .52, 1.0)
        layers = [np.asarray(i.resize((size, size), Image.LANCZOS)).astype(np.float64) / 255
                  for i in (tone, petal, cover)]
        a = np.maximum(layers[2], 1e-3)
        t, p = np.clip(layers[0] / a, 0, 1), np.clip(layers[1] / a, 0, 1)
        solid = (layers[2] > .5).astype(np.float64)
        for radius in (2, 5, 12, 30):
            weight = blur(solid, radius)
            t = np.where((layers[2] < .5) & (weight > .02), blur(t * solid, radius) / np.maximum(weight, 1e-3), t) \
                if radius == 2 else np.where(known, t, np.where(weight > .02, blur(t * solid, radius) / np.maximum(weight, 1e-3), t))
            known = (layers[2] >= .5) | (weight > .02) if radius == 2 else known | (weight > .02)
        return np.stack([t, p, np.zeros_like(t), layers[2]], axis=-1)

    atlas[:size, :size] = cell('needle', 11)
    atlas[:size, size:] = cell('broad', 12)
    atlas[size:, :size] = cell('bloom', 13)
    atlas[size:, size:] = cell('needle', 14)
    save('brush.webp', atlas, 84)


# --- paint --------------------------------------------------------------------
# Tiling helper marks. R: broad wash, G: short grass dabs, B: light web on the
# canal floor, A: fine grain.
def paint():
    rng = np.random.default_rng(31)
    size, k = 256, 3
    wash = fbm(rng, size, size, 3, 3, 4, .55)
    wash = (wash - wash.min()) / (wash.max() - wash.min())

    side = size * k
    dabs = Image.new('L', (side, side), 118)
    pen = ImageDraw.Draw(dabs)
    for index in range(5200):
        x, y = rng.uniform(0, side, 2)
        length, width = rng.uniform(16, 40), rng.uniform(3.2, 7.0)
        lean = rng.normal(0, .42)
        value = int(np.clip(rng.normal(128, 46), 10, 245))
        c, s = np.sin(lean), -np.cos(lean)
        shape = [(0, 0), (.35, .5), (1, 0), (.35, -.5)]
        for ox in (-side, 0, side):
            for oy in (-side, 0, side):
                if not (-60 < x + ox < side + 60 and -60 < y + oy < side + 60):
                    continue
                pen.polygon([(x + ox + u * length * c - v * width * s, y + oy + u * length * s + v * width * c)
                             for u, v in shape], fill=value)
    dabs = np.asarray(dabs.resize((size, size), Image.LANCZOS)).astype(np.float64) / 255

    cells = 7
    seeds = (np.stack(np.meshgrid(np.arange(cells), np.arange(cells)), -1).reshape(-1, 2)
             + rng.uniform(.08, .92, (cells * cells, 2))) / cells
    yy, xx = (np.mgrid[0:size, 0:size] + .5) / size
    bend = 2 * np.pi
    wx = xx + .020 * np.sin(bend * (yy * 2 + .2)) + .012 * np.sin(bend * (xx * 3 + yy * 2))
    wy = yy + .020 * np.sin(bend * (xx * 2 + .6)) + .012 * np.sin(bend * (yy * 3 - xx * 2))
    near = np.full((size, size), 9.0)
    second = np.full((size, size), 9.0)
    for sx, sy in seeds:
        dx = np.abs((wx - sx + .5) % 1 - .5)
        dy = np.abs((wy - sy + .5) % 1 - .5)
        d = np.hypot(dx, dy)
        second = np.where(d < near, near, np.minimum(second, d))
        near = np.minimum(near, d)
    web = np.clip(1 - (second - near) * cells * 1.9, 0, 1) ** 2.4
    grain = rng.random((size, size)) * .6 + fbm(rng, size, size, 64, 64, 1) * .4
    # Lossless, because lossy colour coding would bleed one mark into another.
    steps = np.array([63, 31, 31, 15])
    data = np.stack([wash, dabs, web, grain], axis=-1)
    save('paint.webp', np.rint(data * steps) / steps, 100, lossless=True)


JOBS = {'clouds': clouds, 'skyline': skyline, 'brush': brush, 'paint': paint}

if __name__ == '__main__':
    for job in sys.argv[1:] or JOBS:
        JOBS[job]()
