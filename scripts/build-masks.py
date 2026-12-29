"""Generate genuine alpha sky cutouts, clean ghost-free sky plates, roofline profiles, and foliage layers."""
import json
import os
import cv2
import numpy as np

ROOT = "/home/ubuntu/Downloads/final"
OUT_TMP = "/tmp/nnrg-assets-raw"
DEBUG_DIR = "/tmp/nnrg-mask-qa"
os.makedirs(OUT_TMP, exist_ok=True)
os.makedirs(DEBUG_DIR, exist_ok=True)


def build_layers(src_path, variant, sky_only_y):
    im = cv2.imread(src_path, cv2.IMREAD_COLOR)
    h, w = im.shape[:2]
    b = im[:, :, 0].astype(np.float32)
    g = im[:, :, 1].astype(np.float32)
    r = im[:, :, 2].astype(np.float32)

    # Row-wise reference sky color (vectorized fallback propagation)
    sky_ref = np.zeros((h, 3), dtype=np.float32)
    sky_basic = (b > r + 24) & (b >= g - 2) & (b > 140)
    last_good = np.array([235.0, 198.0, 152.0], dtype=np.float32)
    for y in range(h):
        row_mask = sky_basic[y]
        if row_mask.sum() > w * 0.08:
            last_good = np.median(im[y][row_mask], axis=0).astype(np.float32)
        sky_ref[y] = last_good

    diff = np.linalg.norm(im.astype(np.float32) - sky_ref[:, None, :], axis=2)
    sat = np.maximum(np.maximum(b, g), r) - np.minimum(np.minimum(b, g), r)

    # Primary sky candidate (matches row sky color without hitting building white or windows)
    is_sky_candidate = (
        ((b > r + 18) & (b >= g - 4) & (b > 135) & (diff < 68) & (sat > 20))
        | ((b > r + 28) & (b > 155) & (sat > 24))
    )

    # Hazy pale horizon sky strictly in the Engineering-Pharmacy gap & far right horizon on desktop
    if variant == "d":
        gap_box = np.zeros((h, w), dtype=bool)
        gap_box[350:510, 1207:1281] = True
        gap_box[355:495, 1630:1672] = True
        # Pale blue-white horizon sky: bright, cooler than wall (b >= r + 9), not green tree, not dark window
        hazy_sky = gap_box & (b > 202) & (g > 192) & (r > 178) & (b >= r + 9) & (b >= g)
        is_sky_candidate |= hazy_sky

    is_sky_candidate[:sky_only_y, :] = True

    # Connected component flood-fill from top row (y=0) -> NEVER touches enclosed blue window glazing!
    num_labels, labels = cv2.connectedComponents(is_sky_candidate.astype(np.uint8), connectivity=4)
    top_labels = np.unique(labels[0, :])
    sky_mask = np.isin(labels, top_labels) & (labels > 0)

    # Rescue tiny pure-sky pockets between leaves/roof/antennas strictly in upper band (vectorized bounding check)
    gap_limit_y = int(h * (0.58 if variant == "d" else 0.50))
    if gap_limit_y > 0:
        sub_labels = labels[:gap_limit_y, :]
        cand_labels = np.unique(sub_labels)
        for lbl in cand_labels:
            if lbl == 0 or lbl in top_labels:
                continue
            ys_all = (labels == lbl)
            # Quick check: doesn't leak past gap_limit_y
            if labels[gap_limit_y:, :][ys_all[gap_limit_y:, :]].any() if gap_limit_y < h else False:
                continue
            px = im[ys_all]
            if len(px) < 6:
                continue
            mean_bgr = px.mean(axis=0)
            if mean_bgr[0] > 212 and mean_bgr[1] > 175 and (mean_bgr[0] - mean_bgr[2]) > 35:
                sky_mask |= ys_all

    # Alpha mask with crisp anti-aliased edge feathering ONLY on 1px boundary
    fg_bin = (~sky_mask).astype(np.uint8)
    kernel = np.ones((3, 3), np.uint8)
    boundary = cv2.dilate(fg_bin, kernel, iterations=1) - cv2.erode(fg_bin, kernel, iterations=1)

    alpha = fg_bin.astype(np.float32) * 255.0
    edge_soft = np.clip((diff - 10.0) / 36.0, 0.0, 1.0) * 255.0
    red_or_green = (r > b + 20) | (g > b + 8)
    alpha = np.where((boundary > 0) & (~red_or_green), np.minimum(alpha, edge_soft), alpha)
    alpha = np.where((boundary > 0) & sky_mask & (diff > 22), np.maximum(alpha, edge_soft * 0.6), alpha)
    alpha[:sky_only_y, :] = 0.0
    alpha_blur = cv2.GaussianBlur(alpha, (3, 3), 0.7)
    alpha = np.where(boundary > 0, alpha_blur, alpha)
    alpha[:max(0, sky_only_y - 2), :] = 0.0
    alpha_u8 = np.clip(alpha, 0, 255).astype(np.uint8)

    # Decontaminate blue sky fringe strictly on semi-transparent boundary pixels
    fg_bgr = im.copy().astype(np.float32)
    semi = (alpha_u8 > 5) & (alpha_u8 < 245)
    if semi.any():
        a_f = (alpha_u8[semi] / 255.0)[:, None]
        ref_px = np.broadcast_to(sky_ref[:, None, :], (h, w, 3))[semi]
        decontam = (fg_bgr[semi] - (1.0 - a_f) * ref_px) / np.maximum(a_f, 0.25)
        fg_bgr[semi] = np.clip(0.55 * fg_bgr[semi] + 0.45 * decontam, 0, 255)

    fg_bgra = np.dstack([fg_bgr.astype(np.uint8), alpha_u8])
    cv2.imwrite(f"{OUT_TMP}/campus-{variant}-fg.png", fg_bgra)

    # 1/4-scale grayscale alpha mask for fast client pointer hit-testing
    mask_q = cv2.resize(alpha_u8, (max(1, w // 4), max(1, h // 4)), interpolation=cv2.INTER_AREA)
    cv2.imwrite(f"{OUT_TMP}/campus-{variant}-mask.png", mask_q)

    # Vectorized roofline JSON (first foreground y per column where alpha >= 128)
    fg_bool = alpha_u8 >= 128
    has_fg = fg_bool.any(axis=0)
    first_fg = np.argmax(fg_bool, axis=0)
    roofline = np.where(has_fg, first_fg, h).astype(int)
    roofline_q = roofline[::4].tolist()
    with open(f"{OUT_TMP}/roofline-{variant}.json", "w") as f:
        json.dump({"w": w, "h": h, "step": 4, "skyOnlyY": sky_only_y, "y": roofline_q}, f, separators=(",", ":"))

    # CLEAN GHOST-FREE SKY PLATE:
    # Shrink valid sky slightly inside the building boundary (erode 6px) so ZERO roof/sign/tree pixels bleed in!
    pure_sky = cv2.erode(sky_mask.astype(np.uint8), np.ones((11, 11), np.uint8), iterations=1).astype(bool)
    pure_sky[:max(1, sky_only_y - 4), :] = True
    # Last pure sky pixel color per column (vectorized via flipped argmax!)
    rev_pure = pure_sky[::-1, :]
    last_sky_idx = (h - 1) - np.argmax(rev_pure, axis=0)
    col_indices = np.arange(w)
    has_sky_col = pure_sky.any(axis=0)
    last_sky_color = im[last_sky_idx, col_indices].astype(np.float32)
    fallback_c = np.median(im[:max(1, sky_only_y - 10)], axis=(0, 1)).astype(np.float32)
    last_sky_color[~has_sky_col] = fallback_c
    # Smooth horizontal color variation to avoid vertical streaks
    last_sky_color = cv2.GaussianBlur(last_sky_color[None, :, :], (0, 0), sigmaX=24, sigmaY=1)[0]

    # Extrapolate pure sky gradient smoothly behind building (no blur leaking upward into real sky!)
    grad_bg = np.repeat(sky_ref[:, None, :], w, axis=1)
    # Softly blend from real last_sky_color at roofline to horizon sky_ref further down
    sky_fill = np.clip(0.55 * last_sky_color[None, :, :] + 0.45 * grad_bg, 0, 255)
    # Keep 100% pure_sky pixels intact, replace everything NOT pure_sky with sky_fill, then feather ONLY inward
    sky_plate = np.where(pure_sky[:, :, None], im.astype(np.float32), sky_fill)
    # Smooth ONLY inside non-pure-sky region using inpaint-like feather
    non_pure_blur = cv2.GaussianBlur(sky_plate, (0, 0), sigmaX=10, sigmaY=10)
    sky_plate = np.where(pure_sky[:, :, None], im.astype(np.float32), non_pure_blur)
    cv2.imwrite(f"{OUT_TMP}/sky-{variant}.png", np.clip(sky_plate, 0, 255).astype(np.uint8))

    # Registered near foliage depth layer (no large translation, only subtle opacity/blur settle)
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
    green = (hsv[:, :, 0] >= 24) & (hsv[:, :, 0] <= 82) & (hsv[:, :, 1] >= 48) & (hsv[:, :, 2] >= 28)
    tree_zone = np.zeros((h, w), dtype=bool)
    if variant == "d":
        tree_zone[int(h * 0.33):, :int(w * 0.36)] = True
        tree_zone[int(h * 0.49):, int(w * 0.44):int(w * 0.99)] = True
    else:
        tree_zone[int(h * 0.56):, :int(w * 0.43)] = True
        tree_zone[int(h * 0.56):, int(w * 0.57):] = True
    tree_mask = (green & tree_zone & (alpha_u8 >= 200)).astype(np.uint8) * 255
    tree_mask = cv2.morphologyEx(tree_mask, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    tree_mask = cv2.GaussianBlur(tree_mask, (3, 3), 0.9)
    cv2.imwrite(f"{OUT_TMP}/trees-{variant}.png", np.dstack([im, tree_mask]))

    # QA composites
    for bg_name, bg_bgr in [("dark", (18, 14, 17)), ("light", (245, 248, 250))]:
        bg = np.full((h, w, 3), bg_bgr, dtype=np.float32)
        af = (alpha_u8 / 255.0)[:, :, None]
        comp = fg_bgr * af + bg * (1.0 - af)
        out_w = 1280 if variant == "d" else 720
        out_h = int(h * out_w / w)
        cv2.imwrite(f"{DEBUG_DIR}/cutout-{variant}-{bg_name}.png", cv2.resize(comp.astype(np.uint8), (out_w, out_h)))

    if variant == "d":
        bg = np.full((h, w, 3), (18, 14, 17), dtype=np.float32)
        af = (alpha_u8 / 255.0)[:, :, None]
        comp = (fg_bgr * af + bg * (1.0 - af)).astype(np.uint8)
        cv2.imwrite(f"{DEBUG_DIR}/zoom-d-gap.png", cv2.resize(comp[330:560, 1140:1360], (440, 460), interpolation=cv2.INTER_NEAREST))
        cv2.imwrite(f"{DEBUG_DIR}/sky-d-qa.png", cv2.resize(sky_plate.astype(np.uint8), (960, int(h * 960 / w))))
        win_holes = int((alpha_u8[415:485, 450:880] < 240).sum())
    else:
        cv2.imwrite(f"{DEBUG_DIR}/sky-m-qa.png", cv2.resize(sky_plate.astype(np.uint8), (540, int(h * 540 / w))))
        win_holes = int((alpha_u8[1850:1960, 620:1550] < 240).sum())

    print(
        f"MASK_{variant.upper()}_OK {w}x{h} sky_frac={sky_mask.mean():.3f} "
        f"window_holes={win_holes} roof_min={int(roofline.min())} "
        f"roof_sign={int(roofline[int(w*0.35):int(w*0.52)].min())}"
    )


build_layers(f"{ROOT}/NNRG-Shot-01-Desktop-Master-V3.png", "d", 300)
build_layers(f"{ROOT}/NNRG-Shot-02-Mobile-Master-V3.png", "m", 1665)
