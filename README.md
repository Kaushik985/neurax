# NeurAX — Biosignal Interface + Tribe V2 Stress Analysis

**Evolved from CortEX (Upside Down Labs)**
Brain stressor modeling | VR countermeasure research | Focus index tracking

---

## What Changed from CortEX

| Feature | CortEX | NeurAX |
|---|---|---|
| Brand | CortEX | NeurAX |
| Stress tracking | None | Live stress bar 0-100 |
| Focus index | None | Semi-circle gauge + countermeasure alert |
| Tribe V2 | None | Mock inference (swap for real endpoint) |
| Video input | None | Drag-and-drop + segmented prediction |
| Hover tooltips | None | Band pills, stress/focus badges |

---

## Quick Start

```bash
cd neurax
npm install
npm run dev
# open http://localhost:3000
```

Node.js 18+, Chrome recommended for Web Bluetooth.

---

## New Files

- src/lib/tribeV2.ts         — Tribe V2 mock module (runInference, analyzeVideo)
- src/components/StressBar.tsx      — Stress + focus dual bar
- src/components/FocusIndexPanel.tsx  — Gauge + band bars + countermeasure alert
- src/components/VideoUploadPanel.tsx — Drag-drop video -> Tribe V2 analysis

---

## Tribe V2 Integration

Currently MOCK. Replace runInference() and analyzeVideo() bodies with real model calls.
TypeScript interfaces are frozen — UI consumes TribeV2Prediction and TribeV2VideoResult.

Focus thresholds: LOW=40 (triggers 8213Hz countermeasure), HIGH=75

---

## Testing Without Hardware

Drop any .mp4 in VideoUploadPanel for mock analysis.
Edit setStressScore / setFocusIndex directly in Dataplotting.tsx to preview UI states.
