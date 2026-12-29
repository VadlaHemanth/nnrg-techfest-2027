import json
import os
import cv2
import numpy as np

ROOT = "/home/ubuntu/Downloads/final"
OUT_ANCHORS = os.path.abspath("src/scene/anchors.json")
DEBUG_DIR = "/tmp/nnrg-mask-qa"
os.makedirs(os.path.dirname(OUT_ANCHORS), exist_ok=True)
os.makedirs(DEBUG_DIR, exist_ok=True)

im01 = cv2.imread(f"{ROOT}/NNRG-Shot-01-Desktop-Master-V3.png")
im02 = cv2.imread(f"{ROOT}/NNRG-Shot-02-Mobile-Master-V3.png")
im03 = cv2.imread(f"{ROOT}/NNRG-Shot-03-Desktop-Medium-V3.png")
im04 = cv2.imread(f"{ROOT}/NNRG-Shot-04-Mobile-Medium-V3.png")
im05c = cv2.imread(f"{ROOT}/NNRG-Shot-05-Desktop-Entrance-Closeup.png")
im06 = cv2.imread(f"{ROOT}/NNRG-Shot-06-Mobile-Entrance-V2.png")


def orb_rect(small, big):
    orb = cv2.ORB_create(5000)
    kp1, des1 = orb.detectAndCompute(cv2.cvtColor(small, cv2.COLOR_BGR2GRAY), None)
    kp2, des2 = orb.detectAndCompute(cv2.cvtColor(big, cv2.COLOR_BGR2GRAY), None)
    bf = cv2.BFMatcher(cv2.NORM_HAMMING)
    matches = bf.knnMatch(des1, des2, k=2)
    good = [m for m, n in matches if m.distance < 0.72 * n.distance]
    src = np.float32([kp1[m.queryIdx].pt for m in good]).reshape(-1, 1, 2)
    dst = np.float32([kp2[m.trainIdx].pt for m in good]).reshape(-1, 1, 2)
    H, mask = cv2.findHomography(src, dst, cv2.RANSAC, 4.0)
    h, w = small.shape[:2]
    corners = cv2.perspectiveTransform(
        np.float32([[0, 0], [w, 0], [w, h], [0, h]]).reshape(-1, 1, 2), H
    ).reshape(-1, 2)
    x0 = float(corners[:, 0].min())
    y0 = float(corners[:, 1].min())
    x1 = float(corners[:, 0].max())
    y1 = float(corners[:, 1].max())
    return {
        "x": round(x0, 2),
        "y": round(y0, 2),
        "w": round(x1 - x0, 2),
        "h": round(y1 - y0, 2),
        "inliers": int(mask.sum()),
        "matches": len(good),
    }


def detect_portico_precise(im, cfg):
    """Detect exact outer column edges, canopy top, steps bottom, and gate rect."""
    gray = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    b, g, r = im[:, :, 0].astype(int), im[:, :, 1].astype(int), im[:, :, 2].astype(int)

    # 1. Pillar outer edges from vertical intensity profile inside mid-pillar height band
    py0, py1 = cfg["pillar_y"]
    lx0, lx1 = cfg["left_pillar_x"]
    rx0, rx1 = cfg["right_pillar_x"]
    lprof = gray[py0:py1, lx0:lx1].mean(axis=0)
    rprof = gray[py0:py1, rx0:rx1].mean(axis=0)
    # Find bright white pillar thresholds relative to band peak
    l_thr = lprof.min() + 0.55 * (lprof.max() - lprof.min())
    r_thr = rprof.min() + 0.55 * (rprof.max() - rprof.min())
    l_on = np.where(lprof > l_thr)[0]
    r_on = np.where(rprof > r_thr)[0]
    col_l_outer = int(lx0 + l_on[0])
    col_l_inner = int(lx0 + l_on[-1])
    col_r_inner = int(rx0 + r_on[0])
    col_r_outer = int(rx0 + r_on[-1])

    # 2. Gate rect (between yellow banner bottom and top granite step)
    gx0, gx1 = cfg["gate_search_x"]
    gy0, gy1 = cfg["gate_search_y"]
    # Find yellow banner bottom
    roi_b = b[gy0:gy1, gx0:gx1]
    roi_g = g[gy0:gy1, gx0:gx1]
    roi_r = r[gy0:gy1, gx0:gx1]
    yel_frac = ((roi_r > 135) & (roi_g > 115) & (roi_b < 115)).mean(axis=1)
    yel_rows = np.where(yel_frac > 0.25)[0]
    gate_top = int(gy0 + (yel_rows[-1] + 2 if len(yel_rows) else 0))

    # Find horizontal line where vertical black bars end (strong drop in high-freq x-gradient)
    gx_roi = gray[gate_top:cfg["steps_bottom_search"][1], gx0:gx1]
    # Gate x bounds: where darkness + vertical bar texture is strong inside top half of gate
    bar_h = max(12, int((cfg["gate_bottom_est"] - gate_top) * 0.7))
    bar_zone = gray[gate_top:gate_top + bar_h, gx0:gx1].astype(float)
    bar_grad = np.abs(np.diff(bar_zone, axis=1)).mean(axis=0)
    bar_cols = np.where(bar_grad > max(12.0, bar_grad.max() * 0.32))[0]
    gate_x0 = int(gx0 + bar_cols[0])
    gate_x1 = int(gx0 + bar_cols[-1])

    # Gate bottom: row inside [gate_top+bar_h*0.5 .. steps_bottom_search[0]] where vertical-bar texture drops into smooth grey granite top step
    row_grad = np.abs(np.diff(gray[gate_top:cfg["steps_bottom_search"][0], gate_x0:gate_x1].astype(float), axis=1)).mean(axis=1)
    # Find last row with significant black vertical bar density (dark columns across width)
    row_dark = (gray[gate_top:cfg["steps_bottom_search"][0], gate_x0:gate_x1] < 55).mean(axis=1)
    bar_rows = np.where((row_grad > np.median(row_grad[:max(10, int(len(row_grad) * 0.65))]) * 0.45) & (row_dark > 0.25))[0]
    gate_bottom = int(gate_top + (bar_rows[-1] + 2 if len(bar_rows) else len(row_grad) - 1))

    # 3. Canopy top edge (horizontal cornice edge against blue glazing above)
    cy0, cy1 = cfg["canopy_top_y"]
    cx0, cx1 = col_l_outer + int((col_r_outer - col_l_outer) * 0.15), col_r_outer - int((col_r_outer - col_l_outer) * 0.15)
    # Exclude small dome at very center by splitting left & right wings
    mid = (cx0 + cx1) // 2
    pad = int((cx1 - cx0) * 0.16)
    wings = np.concatenate([gray[cy0:cy1, cx0:mid - pad], gray[cy0:cy1, mid + pad:cx1]], axis=1).mean(axis=1)
    # Bright transition going down from dark blue window to bright white canopy lip
    canopy_top = int(cy0 + np.argmax(np.diff(wings)))

    # 4. Steps bottom edge (lowest strong dark-to-bright transition from bottom step to asphalt)
    sy0, sy1 = cfg["steps_bottom_search"]
    s_roi = gray[sy0:sy1, gate_x0 + 10:gate_x1 - 10].mean(axis=1)
    s_diff = np.diff(s_roi)
    bright_jumps = np.where(s_diff > max(8.0, s_diff.max() * 0.45))[0]
    steps_bottom = int(sy0 + (bright_jumps[-1] + 1 if len(bright_jumps) else np.argmax(s_diff)))

    return {
        "colLeftOuter": col_l_outer,
        "colLeftInner": col_l_inner,
        "colRightInner": col_r_inner,
        "colRightOuter": col_r_outer,
        "canopyTop": canopy_top,
        "stepsBottom": steps_bottom,
        "gate": {
            "x": gate_x0,
            "y": gate_top,
            "w": gate_x1 - gate_x0,
            "h": gate_bottom - gate_top,
            "cx": round((gate_x0 + gate_x1) / 2, 1),
            "cy": round((gate_top + gate_bottom) / 2, 1),
        },
    }


p01 = detect_portico_precise(im01, {
    "pillar_y": (525, 600),
    "left_pillar_x": (565, 602),
    "right_pillar_x": (735, 770),
    "gate_search_x": (595, 735),
    "gate_search_y": (548, 578),
    "gate_bottom_est": 606,
    "canopy_top_y": (486, 512),
    "steps_bottom_search": (602, 646),
})

p02 = detect_portico_precise(im02, {
    "pillar_y": (2050, 2190),
    "left_pillar_x": (900, 990),
    "right_pillar_x": (1185, 1270),
    "gate_search_x": (960, 1200),
    "gate_search_y": (2075, 2135),
    "gate_bottom_est": 2188,
    "canopy_top_y": (1970, 2015),
    "steps_bottom_search": (2180, 2260),
})

p05c = detect_portico_precise(im05c, {
    "pillar_y": (700, 1200),
    "left_pillar_x": (980, 1260),
    "right_pillar_x": (2580, 2860),
    "gate_search_x": (1360, 2480),
    "gate_search_y": (1160, 1300),
    "gate_bottom_est": 1555,
    "canopy_top_y": (260, 360),
    "steps_bottom_search": (1530, 1860),
})

p06 = detect_portico_precise(im06, {
    "pillar_y": (1650, 2200),
    "left_pillar_x": (360, 560),
    "right_pillar_x": (1580, 1790),
    "gate_search_x": (640, 1520),
    "gate_search_y": (2110, 2225),
    "gate_bottom_est": 2415,
    "canopy_top_y": (1420, 1510),
    "steps_bottom_search": (2390, 2660),
})

# Compute similarity transform (scale, tx, ty) mapping portico photo -> master photo
# using pillar outer edges + canopy top + steps bottom
def fit_similarity(src_p, dst_p):
    src_pts = np.array([
        [src_p["colLeftOuter"], src_p["canopyTop"]],
        [src_p["colRightOuter"], src_p["canopyTop"]],
        [src_p["colLeftOuter"], src_p["stepsBottom"]],
        [src_p["colRightOuter"], src_p["stepsBottom"]],
        [src_p["gate"]["cx"], src_p["gate"]["cy"]],
    ], dtype=np.float64)
    dst_pts = np.array([
        [dst_p["colLeftOuter"], dst_p["canopyTop"]],
        [dst_p["colRightOuter"], dst_p["canopyTop"]],
        [dst_p["colLeftOuter"], dst_p["stepsBottom"]],
        [dst_p["colRightOuter"], dst_p["stepsBottom"]],
        [dst_p["gate"]["cx"], dst_p["gate"]["cy"]],
    ], dtype=np.float64)
    # Isotropic similarity (no rotation since both are level architectural shots)
    src_c = src_pts.mean(axis=0)
    dst_c = dst_pts.mean(axis=0)
    scale = float(np.sum((src_pts - src_c) * (dst_pts - dst_c)) / np.sum((src_pts - src_c) ** 2))
    tx = float(dst_c[0] - scale * src_c[0])
    ty = float(dst_c[1] - scale * src_c[1])
    pred = src_pts * scale + np.array([tx, ty])
    rmse = float(np.sqrt(np.mean(np.sum((pred - dst_pts) ** 2, axis=1))))
    return {
        "scale": round(scale, 6),
        "tx": round(tx, 2),
        "ty": round(ty, 2),
        "rmsePx": round(rmse, 2),
    }


# Refine gate bottom via direct visual check on 05c & 06:
# Save annotated crops of portico & gate so we can visually inspect exact detection
def save_portico_qa(im, p, name):
    vis = im.copy()
    thick = max(2, im.shape[1] // 600)
    cv2.line(vis, (p["colLeftOuter"], 0), (p["colLeftOuter"], im.shape[0]), (0, 255, 0), thick)
    cv2.line(vis, (p["colRightOuter"], 0), (p["colRightOuter"], im.shape[0]), (0, 255, 0), thick)
    cv2.line(vis, (0, p["canopyTop"]), (im.shape[1], p["canopyTop"]), (255, 255, 0), thick)
    cv2.line(vis, (0, p["stepsBottom"]), (im.shape[1], p["stepsBottom"]), (255, 0, 255), thick)
    g = p["gate"]
    cv2.rectangle(vis, (g["x"], g["y"]), (g["x"] + g["w"], g["y"] + g["h"]), (0, 120, 255), thick)
    h, w = vis.shape[:2]
    if w > 1200:
        vis = cv2.resize(vis, (1200, int(h * 1200 / w)))
    cv2.imwrite(f"{DEBUG_DIR}/anchor-{name}.png", vis)


# Save blended alignment check: portico warped into master crop!
def save_blend_qa(master, portico, sim, box, name):
    x0, y0, x1, y1 = box
    crop_m = master[y0:y1, x0:x1]
    M = np.array([[sim["scale"], 0, sim["tx"] - x0], [0, sim["scale"], sim["ty"] - y0]], dtype=np.float32)
    warped = cv2.warpAffine(portico, M, (x1 - x0, y1 - y0))
    blend = cv2.addWeighted(crop_m, 0.5, warped, 0.5, 0)
    side = np.hstack([crop_m, blend, warped])
    if side.shape[1] > 1800:
        side = cv2.resize(side, (1800, int(side.shape[0] * 1800 / side.shape[1])))
    cv2.imwrite(f"{DEBUG_DIR}/blend-{name}.png", side)


sim_d = fit_similarity(p05c, p01)
sim_m = fit_similarity(p06, p02)

save_portico_qa(im05c, p05c, "05c")
save_portico_qa(im06, p06, "06")
save_blend_qa(im01, im05c, sim_d, (510, 440, 830, 675), "desktop")
save_blend_qa(im02, im06, sim_m, (760, 1720, 1420, 2320), "mobile")

# Building roof span metrics for headline placement
# Desktop 01: main white building left edge ~ x=45, right edge of Engineering ~ x=1205, Pharmacy ~ x=1275..1645
# Mobile 02: building spans full width 0..2160
med03 = orb_rect(im03, im01)
med04 = orb_rect(im04, im02)

anchors = {
    "desktop": {
        "master": {"w": im01.shape[1], "h": im01.shape[0]},
        "mediumRect": med03,
        "portico": p01,
        "porticoMaster": {"w": im05c.shape[1], "h": im05c.shape[0]},
        "porticoCloseup": p05c,
        "porticoToMaster": sim_d,
        "gateCenterNorm": [round(p01["gate"]["cx"] / im01.shape[1], 4), round(p01["gate"]["cy"] / im01.shape[0], 4)],
        "signTopY": 330,
        "mainRoofY": 374,
        "engPharmGapX": [1205, 1278],
        "engPharmGapSkyBottomY": 485,
        "skyOnlyY": 300,
    },
    "mobile": {
        "master": {"w": im02.shape[1], "h": im02.shape[0]},
        "mediumRect": med04,
        "portico": p02,
        "porticoMaster": {"w": im06.shape[1], "h": im06.shape[0]},
        "porticoCloseup": p06,
        "porticoToMaster": sim_m,
        "gateCenterNorm": [round(p02["gate"]["cx"] / im02.shape[1], 4), round(p02["gate"]["cy"] / im02.shape[0], 4)],
        "signTopY": 1690,
        "mainRoofY": 1776,
        "skyOnlyY": 1665,
    },
}

with open(OUT_ANCHORS, "w") as f:
    json.dump(anchors, f, indent=2)

print("ANCHORS_OK")
print(json.dumps({
    "d_med": med03, "d_p01": p01, "d_p05c": p05c, "d_sim": sim_d,
    "m_med": med04, "m_p02": p02, "m_p06": p06, "m_sim": sim_m,
}, indent=2))
