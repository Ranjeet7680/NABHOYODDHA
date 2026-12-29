---
version: alpha
name: Nabhoyoddha Flight HUD
description: Tactical aerial combat & next-gen flight simulator design system for NABHOYODDHA (SKYROOT Gaming Technology).
colors:
  primary: "#22D3EE"
  primary-bright: "#55E6FF"
  secondary: "#FFB341"
  surface: "#040810"
  surface-elevated: "#071321"
  on-surface: "#F5F8FF"
  muted: "#94A3B8"
  error: "#F43F5E"
  success: "#34D399"
typography:
  headline-display:
    fontFamily: Orbitron
    fontSize: 30px
    fontWeight: 900
    lineHeight: 1.1
    letterSpacing: 0.14em
  headline-md:
    fontFamily: Orbitron
    fontSize: 18px
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: 0.12em
  hud-label:
    fontFamily: Rajdhani
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.16em
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.5
    letterSpacing: 0em
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: 0.08em
rounded:
  sm: 8px
  md: 12px
  lg: 16px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
components:
  hud-panel:
    backgroundColor: "{colors.surface-elevated}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: 20px
  cta-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#04101D"
    rounded: "{rounded.md}"
    padding: 12px
  cta-guest:
    backgroundColor: "{colors.surface-elevated}"
    textColor: "{colors.secondary}"
    rounded: "{rounded.md}"
    padding: 12px
---

# NABHOYODDHA Design System

## Overview
NABHOYODDHA is a 3D arcade fighter jet simulator built by SKYROOT Gaming Technology. The interface pairs deep night-sky surfaces with crisp tactical cyan telemetry and warm amber/gold highlights inspired by modern fighter-jet HUDs and hangar briefings.

## Colors
- **Primary (`#22D3EE` / `#55E6FF`)**: Tactical HUD cyan for primary CTAs, progress indicators, active states, and borders.
- **Secondary (`#FFB341`)**: Aviation amber/gold for progress percentages, guest/flight callouts, and key badges.
- **Surface (`#040810` / `#071321`)**: Deep navy-black canvas and translucent glassmorphic panels (`backdrop-blur-md`).

## Typography
- **Display & Headings**: `Orbitron` with wide uppercase tracking.
- **HUD & Telemetry**: `Rajdhani` (`tabular-nums` for counters and percentages).
- **Body & Forms**: `Inter` and `Noto Sans Devanagari` for bilingual EN/हिंदी support.

## Layout
Full-viewport (`100dvh`) responsive layouts with safe-area padding, glassmorphic cards over full-bleed aviation key art, and minimal visual clutter.

## Elevation & Depth
Translucent dark panels (`bg-[#071321]/80`) with `1px` luminous cyan/white borders and subtle radial glow shadows rather than opaque drop shadows.

## Shapes
Clean chamfered/rounded rectangles (`12px`–`16px` for cards and buttons, `9999px` for status pills and progress bars).

## Components
- **Auth & Briefing Cards**: Glassmorphic containers with high-contrast scrims over aviation artwork.
- **Loading / Flight Deck Prep**: Full-bleed key art backdrop with dark radial scrim, spinning tactical reticle, `tabular-nums` progress readout, and concise flight tips.

## Do's and Don'ts
- **Do** preserve high text contrast over background artwork using directional gradient scrims.
- **Do** respect `reducedMotion` preferences on all animations and transitions.
- **Don't** block navigation or lazy-loaded routes with artificial multi-second delays.
