# FanSync design system

Live reference: `/styleguide`. Tokens live in `src/styles/globals.css` and `tailwind.config.js`.

## The idea: the issuing office

FanSync is a place that issues something. The interface is the counter: dark, quiet, mono labels, one accent. The **card** is the document, and the only loud object on screen. It wears the artist's colors, not ours. If a screen competes with the card, the screen is wrong.

## Interface tokens

| Token      | Hex       | Use                                                            |
| ---------- | --------- | -------------------------------------------------------------- |
| `void`     | `#0B0B08` | Page ground                                                    |
| `carbon`   | `#16160F` | Panels, inputs                                                 |
| `graphite` | `#2A2A22` | Lines, idle borders                                            |
| `ash`      | `#8A897F` | Secondary text, labels                                         |
| `bone`     | `#F4F3EC` | Primary text                                                   |
| `volt`     | `#DAE100` | FanSync's one loud color: primary action, focus ring, progress |
| `signal`   | `#FF4D2E` | Stamp ink, errors, destructive actions                         |

Colors are CSS variables wrapped in `color-mix`, so opacity modifiers work (`bg-volt/5`, `border-card-ink/40`). Never hex in components, except satori share images and emails, which can't read CSS variables.

## Card material tokens

Set per artist on the card root by `cardVars(theme)`:

| Token           | From                                                       | Rule                                       |
| --------------- | ---------------------------------------------------------- | ------------------------------------------ |
| `--card-accent` | Dominant saturated hue of the artist photo, S ≥ 55%, L 55% | Artist band, anthem label, official badge  |
| `--card-ink`    | Same hue, L 10%                                            | All text on paper. ≥ 7:1 on paper (tested) |
| `--card-paper`  | Same hue, L 95%                                            | Card ground                                |
| `--card-glow`   | Same hue, L 62%, saturated                                 | Halo while the anthem plays                |

**Matte black.** A fan can pick a matte finish (`withFinish` in `src/lib/color.ts`): paper `#141411`, bone ink and band text, the artist's accent and glow kept. It's stored per license (`Fan.cardFinish`), and `publicLicense()` resolves it, so the card, the floating card and share images all follow. Changeable from the manage page.

Extraction: `themeFromPixels` in `src/lib/color.ts` (48×48 sample, 4-bit buckets, score = count × saturation² × mid-lightness). Gray photos fall back to House (volt).

## Type

- **Display**: Archivo variable, width 68%, weight 850, caps (`.type-display`). Headlines, card names, numbers.
- **Body**: Archivo 400–700.
- **Label**: IBM Plex Mono, caps, +14% tracking (`.type-label`). Field labels, metadata, the step rail.

Fonts ship in `assets/fonts` (OFL). Builds never fetch fonts.

## The card

Portrait 5:8. Every measurement is in `cqw` (container width), so the same component renders at 120px in a grid and 380px in the builder.

Layers, back to front: paper → guilloche (security linework, seeded from the license number, unique per card) → artist band (grayscale photo × accent) → data → glare → laminate (holo foil, only after issue) → stamp.

Regions (`photo`, `identity`, `anthem`, `signature`) are buttons while building: tap any part of the card to edit it. The active one gets an accent ring.

Public cards never show the full name. The handle takes the big line.

**Photo or icon.** A photo is optional. Fans crop theirs to a square in the builder (drag, zoom), which also shrinks big phone photos before upload. Without one, the card gets one of six icon presets (`src/lib/presets.ts`, drawn to `public/presets` by `npm run presets`).

### The artist header

The band at the top of the card is the artist's **Spotify photo** (the ≥600px image), toned grayscale × accent. It refreshes from Spotify at most once a day, so a new press photo reaches new cards. Unclaimed artists get a new theme when the photo changes. Claimed artists keep theirs.

Next: claimed artists choose their own header image, colors and card layout for their fan base. The theme already belongs to the artist row, and claimed artists' themes are never overwritten by a refresh, so that feature only needs an editor and a `cardDesign` field.

### Two cards, one look

- **Building:** a DOM card in CSS 3D. Text types onto it, you sign on it, tap a region to edit it.
- **Issued:** the same card as a floating WebGL object with thickness, drift, drag to spin and a foil laminate. Its faces are rendered by the share-image code, so what floats, what's shared and what's emailed all match.

## Motion

| Moment      | Motion                                                                                                                        | Why                              |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Card enters | Spring from below, −4° to 0                                                                                                   | It's handed to you               |
| Photo       | Drops in from 1.35× and −6°, spring 260/20                                                                                    | Settles into the frame           |
| Typing      | Each character falls 0.35em with a 3px blur, 180ms                                                                            | Ink, not pixels                  |
| Anthem      | Album art flips 180° on Y                                                                                                     | A record turning over            |
| Playing     | Card breathes ±1.2% at 120 bpm, glow pulses                                                                                   | It hears the song                |
| Issue       | Stamp slams (spring 520/16), laminate fades in, card turns over                                                               | The one loud moment, earned      |
| Tilt        | Pointer follows with spring 180/18, ±10° × ±14°                                                                               | Light catches it                 |
| Home deck   | Whole stack turns toward the pointer (±16°), each card drifts on its own beat, the front card is dealt to the back every 3.8s | Every artist's colors get a turn |

Reduced motion: no tilt, no flip (faces swap), stamp fades, typing is instant, the home deck holds still and changes only on tap. Weak devices (≤4 cores and ≤2 GB) start in 2D. Everyone can switch with the "Switch to 2D/3D" control.

## Voice

- Say: _Issue my license · Pick your anthem · Sign it · Fan #1,204 of SGaWD_
- Don't say: _Submit · Proceed · Unlock exclusive perks_
- Errors say what happened and what to do: "That photo is over 8 MB."
- Honesty is part of the design: unclaimed pages and cards say **Unofficial** and "fan-made" on the card itself.
