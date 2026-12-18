# AirSpec

Inspect, explode, and customize 3D cars in mid-air using webcam hand gestures — built with **Three.js**, **MediaPipe HandLandmarker**, and **Vite**.

## Features

- **Real-Time Hand Gesture Controls** (`@mediapipe/tasks-vision`, locally cached WASM + `HandLandmarker`):
  - **👌 1-Hand Pinch + Move**: Orbit 360° smoothly with inertia
  - **🔄 Rotate Hand (Clockwise / Counter-Clockwise)**: Turn an open palm or fist like a dial to zoom in & out
  - **🤏 2-Hand Pinch**: Spread/squeeze to zoom, move together to pan
  - **🙌 2 Open Hands Up / Down**: Pull apart vertically to explode components / open dihedral doors & active aero; bring back together to close
  - **✌️ Peace Sign (Hold)**: Cycle automotive clearcoat paint finishes
  - **☝️ Point Up (Hold)**: Toggle holographic X-Ray wireframe mode
  - **👍 Thumbs Up (Hold)**: Cycle lighting atmospheres (`Gallery`, `Dark Studio`, `Neon Night`)
  - **🖐️ Open Palm**: Neutral release / coast
- **Two Built-In 3D Cars + Custom `.GLB` Support**:
  - **Ferrari 458 Italia** (`.glb` with Draco decompression & radial exploded teardown)
  - **AirSpec V12 Apex** (bespoke procedural Three.js hypercar with sculpted bodywork, upward-swinging dihedral doors, visible twin-turbo V12 bay, and active rear wing)
  - **Drag & Drop / Export `.GLB`**: Drop any custom `.glb`/`.gltf` model into the browser or export the active car as `.glb`
- **Minimalist Luxury Gallery UI**: Paint swatches, live alloy wheel finish switcher, lighting scene previews, camera angle presets, and a collapsible MediaPipe hand-tracking popover.

## Run Locally

```bash
npm install
npm run dev
```

Open `http://localhost:5173/` and click **Enable Hand Control** to start inspecting with your webcam (mouse orbit/zoom and keyboard shortcuts `1/2`, `E`, `X`, `L`, `C`, `R`, `←/→` also work anytime).
