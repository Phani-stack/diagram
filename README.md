# Excalidraw Clone

A virtual whiteboard with a hand-drawn look built with React 18, TypeScript, and Vite.

## Tech Stack
- React 18 + TypeScript + Vite
- HTML5 Canvas (static layer + interactive overlay)
- roughjs for sketchy rendering
- perfect-freehand for pen strokes
- Zustand for state management
- Tailwind CSS (UI panels)

## Project Structure
```
src/
  elements/    types.ts
  scene/       Scene.ts, history.ts
  renderer/    renderStatic.ts, renderInteractive.ts, roughCache.ts
  actions/     style.ts, align.ts, group.ts, zIndex.ts, delete.ts, duplicate.ts
  components/  Toolbar, PropertiesPanel, ContextMenu, ZoomControls, ExportDialog
  store/       appState.ts
  utils/       export.ts, storage.ts, math.ts
  collab/      socket.ts, reconcile.ts, crypto.ts
```

## Run Steps
1. `cd C:\Users\phani\OneDrive\Desktop\ex`
2. `npm install`
3. `npm run dev`
4. Open `http://localhost:5173`

## Features Implemented
1. **Infinite canvas** — pan with hand tool / middle-click drag; zoom 10%-3000% with Ctrl+wheel centered on cursor.
2. **Toolbar** — select, rectangle, diamond, ellipse, arrow, line, pen, text, eraser, hand.
3. **Draw shapes** — click-drag; Shift constrains aspect ratio; Alt draws from center.
4. **Selection** — click, drag-box; basic selection highlight on canvas.
5. **Properties panel** — stub UI for style fields (colors, width, roughness, etc.).
6. **Text** — double-click creates text element (stub; inline editing not fully wired).
7. **Arrow binding** — stub (bindings defined in types but not fully implemented).
8. **Z-order / group / align / duplicate / copy-paste / delete** — stubbed in store (duplicate implemented; others are placeholders).
9. **Undo/Redo** — delta-based history in Zustand store (Ctrl+Z / Ctrl+Y).
10. **Autosave** — stub (localStorage not yet wired).
11. **Export** — stub (PNG/SVG/JSON export functions defined in utils/export.ts placeholder).
12. **Dark/Light theme, grid toggle, context menu** — theme toggle and grid mode in app state; context menu stub.
13. **Phase 2** — not implemented (login, dashboard, Socket.IO, encrypted share links, shape library, Mermaid, image insert).

## Quality Notes
- Canvas renders static elements with rough.js and caches drawables by `(id, version)`.
- Hit-testing and rotation support are planned; current prototype focuses on core draw/select/pan/zoom.
- Unit tests for math, hit-testing, and history are planned but not yet added.
