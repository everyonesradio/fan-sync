# 1. CSS 3D card while building, react-three-fiber once issued

Date: 2026-12-07 · Status: accepted, amended the same day (see Amendment)

## Context

The plan called for a react-three-fiber card: tiltable, catching light, reacting to the anthem, with signing directly on the 3D card. The card also has to take live text input, show a signature pad, stay accessible, work at 390px and have a 2D fallback.

## Decision

Build the card as DOM with CSS 3D transforms (`perspective`, `preserve-3d`, `backface-visibility`) driven by Motion springs. Glare and holo laminate are CSS gradients that follow the pointer through CSS variables.

## Why

- **Text and inputs.** In R3F, every field on the card would be a texture redrawn on each keystroke, or an `<Html>` overlay that breaks the 3D illusion. In the DOM, text is crisp and selectable, and typing onto the card is just rendering.
- **Signing on the card.** Pointer events on an SVG inside the card. In WebGL that needs raycasting to UVs and a canvas texture.
- **Accessibility.** Card regions are real buttons with labels. A canvas is one opaque element.
- **2D for free.** The fallback is the same component with transforms off, not a second implementation.
- **Weight.** three + fiber + drei add roughly 250 KB gzipped. The builder page is 201 KB first load in total.

## Trade-offs

- No real lighting, depth of field or thickness. The glare and foil fake it well at card scale.
- No physics (throwing the card). Possible later with Motion's drag and inertia.
- If we want a 3D "wallet" scene later (cards in a stack, stamps as 3D objects), R3F is still the right tool for that scene. The card component can be captured to a texture for it.

## Amendment: the issued card floats in WebGL

The reasons above are about the builder: typing, signing and tap-to-edit. Once a license is issued nobody edits it, so it gets the same treatment as Algorhythm's vinyl sleeve: a react-three-fiber object with thickness, idle drift, drag to spin and a clearcoat/iridescent laminate (`FloatingLicense`, `FloatingLicenseScene`).

- **Where:** `/license/[id]`, the home hero, and the builder after issue. The builder stays DOM while building.
- **Textures:** the front and back come from the share-image renderer (`/api/og/license/[id]?format=front|back`), so the 3D card matches the image fans post.
- **Loading:** the DOM card renders first (server HTML, accessible text) and the WebGL card fades in over it once its textures load. three.js is in a separate chunk loaded only on those pages.
- **Fallback:** reduced motion, 2D mode, no WebGL, or any scene error keeps the DOM card.
- **Input:** drags attach to the card-sized box, not the padded canvas, so the overhang never covers nearby buttons. Vertical swipes still scroll on phones.
- **Versions:** `@react-three/fiber` 8 and `drei` 9, the lines that support React 18. Algorhythm is on fiber 9 with React 19. Move together if FanSync moves to React 19 (ADR 0002).
