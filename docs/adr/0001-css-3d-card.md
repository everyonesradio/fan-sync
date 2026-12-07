# 1. The license card is a DOM card in CSS 3D, not react-three-fiber

Date: 2026-12-07 · Status: accepted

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
