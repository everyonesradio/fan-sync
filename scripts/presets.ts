/** Draws public/presets/*.png from src/lib/presets.ts. Run after changing a preset. */
import { mkdirSync } from "fs";
import { join } from "path";

import sharp from "sharp";

import { PHOTO_PRESETS, presetSvg } from "../src/lib/presets";

const out = join(process.cwd(), "public", "presets");
mkdirSync(out, { recursive: true });

void Promise.all(
  PHOTO_PRESETS.map(({ id }) =>
    sharp(Buffer.from(presetSvg(id)))
      .png({ compressionLevel: 9 })
      .toFile(join(out, `${id}.png`))
  )
).then(() => console.log(`Wrote ${PHOTO_PRESETS.length} presets to ${out}`));
