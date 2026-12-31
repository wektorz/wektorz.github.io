#!/usr/bin/env python3
"""Generate index.html from template.html.

Tune the scene by editing the PARAMS block below, then run:

    python3 gen.py

The generated index.html is committed and deployed as-is (GitHub Pages
serves static files; no build step runs on the server).
"""
from pathlib import Path

ROOT = Path(__file__).parent

PARAMS = {
    # fog
    "FOG_COLOR": "0x1c1614",
    "FOG_NEAR": "14",
    "FOG_FAR": "38",
    # environment + lights (dusk palette)
    "ENV_INTENSITY": "0.25",
    "HEMI_SKY": "0xd8c2a4",
    "HEMI_GROUND": "0x2c241c",
    "HEMI_INTENSITY": "0.5",
    "KEY_COLOR": "0xffd9a8",
    "KEY_INTENSITY": "1.05",
    "RIM_COLOR": "0x7186b8",
    "RIM_INTENSITY": "0.35",
    # sky dome
    "SKY_RADIUS": "45",
    "SKY_TOP": "0x171310",
    "SKY_HORIZON": "0x5a4636",
    # hills / ground / contact shadow
    "HILL_COUNT": "12",
    "HILL_COLOR": "0x2c2318",
    "GROUND_RADIUS": "40",
    "GROUND_COLOR": "0x3d3322",
    "CONTACT_RADIUS": "1.1",
    "CONTACT_OPACITY": "0.3",
    # grass
    "GRASS_BLADES": "5",
    "GRASS_HEIGHT": "0.45",
    "GRASS_WIDTH": "0.055",
    "GRASS_COUNT": "5000",
    "GRASS_INNER": "1.2",
    "GRASS_OUTER": "11",
    "GRASS_BASE": "0x2e3d1e",
    "GRASS_TIP": "0x9cae4a",
    "GRASS_SWAY_X": "0.10",
    "GRASS_SWAY_Z": "0.06",
    "GRASS_WARM_TINT": "0.3",
    # dust
    "DUST_COUNT": "250",
    "DUST_SPAN": "24",
    "DUST_COLOR": "0xcbb890",
    "DUST_SIZE": "0.035",
    "DUST_OPACITY": "0.45",
    # spin
    "SPIN_SPEED": "0.8",
    "SPIN_STEP": "0.4",
    "SPIN_MAX": "4",
}


def render(template: str, params: dict) -> str:
    out = template
    for key, value in params.items():
        token = "__" + key + "__"
        if token not in out:
            raise SystemExit(f"template has no token {token} (unused param {key}?)")
        out = out.replace(token, value)
    leftover = [t for t in ("__FOG", "__GRASS", "__SKY", "__HILL", "__GROUND",
                            "__CONTACT", "__DUST", "__SPIN", "__KEY", "__RIM",
                            "__HEMI", "__ENV") if t in out]
    if leftover:
        raise SystemExit(f"unreplaced tokens remain: {leftover}")
    return out


def main() -> None:
    template = (ROOT / "template.html").read_text()
    (ROOT / "index.html").write_text(render(template, PARAMS))
    print("index.html generated")


if __name__ == "__main__":
    main()