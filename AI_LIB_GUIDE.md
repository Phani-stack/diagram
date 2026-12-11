# Guide: Rewriting the AI Library of the Whiteboard App (ai.ts, uml.ts, actions.ts)

You are rewriting three TypeScript modules of a working Excalidraw-style whiteboard app.
Preserve every contract below exactly. Improve structure, naming, robustness and clarity —
do NOT change behavior, do NOT remove features, do NOT rename exported symbols.

---

## 1. Project context

- Vite + React + TypeScript (strict mode), Zustand stores, rough.js rendering.
- The canvas draws "elements" (see `src/core/types.ts`): shapes (rectangle, ellipse,
  diamond, line, arrow, freedraw), `text`, and `class` (a UML class box with
  `title`, `attributes` (newline-joined string), `methods` (newline-joined string),
  optional `stereotype` like `"interface"` / `"abstract"`).
- Every element has: `id`, `type`, `x`, `y` (**top-left corner**), `width`, `height`,
  `angle`, `strokeColor`, `backgroundColor`, `strokeWidth`, `strokeStyle`
  ('solid' | 'dashed' | 'dotted'), `roughness`, `opacity`, `seed`, `version`,
  `isDeleted`, `updated`.
- Rendering: rough.js drawables are cached by `${id}:${version}` — bumping `version`
  invalidates the cached drawable. Any mutation of an element MUST bump `version`
  and set `updated: Date.now()`.
- Deletions are SOFT: set `isDeleted: true` (never splice elements out).
- All scene mutations go through `useSceneStore` (`setElements`, `updateElement`,
  `pushHistory`) so undo/redo and autosave keep working. The UI wraps every
  mutation batch in `pushHistory()`.
- Coordinate system: element coords are "scene" coords. The renderer applies
  `translate(scrollX, scrollY) → scale(zoom)`.
- Persistence: the whole scene is serialized to localStorage; elements restored
  from storage may be legacy/malformed — be defensive with parsed model output.

---

## 2. The three modules

### `src/lib/ai.ts` — Groq client + response normalization

- Calls `https://api.groq.com/openai/v1/chat/completions` with a fallback chain of
  models (`openai/gpt-oss-120b` → `openai/gpt-oss-20b` → `qwen/qwen3.8-27b`).
  Only fall through to the next model on model-availability errors (404 /
  model_not_found / decommissioned); surface other errors immediately.
- Uses `response_format: { type: 'json_object' }` and `temperature: 0.2`.
- Messages sent per request (in order):
  1. system: SYSTEM_PROMPT (the drawing protocol, see §3)
  2. system: `Current canvas state:\n${canvasSummary}` (only when non-empty)
  3. up to last 8 history turns ({role, content})
  4. the user's new message
- Exports:
  - `generateDiagram(prompt, history?, canvasSummary?) => Promise<AiResult>`
  - types `SketchShape`, `AiAction`, `AiResult`
- `normalizeSpec(JSON.parse(content))` must be total: it NEVER throws on unexpected
  shapes and must coerce common model mistakes:
  - markdown fences / stray text around JSON → strip before parse (parse step may
    throw a friendly "The model returned invalid JSON")
  - alias keys: `fields|properties` → attributes, `operations|functions` → methods,
    `source|target|parent|child` → from/to, `kind` → type
  - attribute/method entries as objects `{name, type, visibility}` → UML strings
    (`+ name: type` / `+ name()`)
  - `<<interface>>` written inside a class name → moved to `stereotype`
  - colors validated against `/^#[0-9a-fA-F]{3,8}$/`; strokeWidth clamped to 1|2|4
  - relation `type` synonyms normalized downstream (see uml.ts), so keep raw here
- Kind dispatch: `question` (has `question`, no classes/shapes/actions) →
  `action` (has `actions`/`action`/`delete`) → `uml` (has `classes`) →
  `sketch` (has `shapes`; a legacy `classes` payload must be converted to shapes —
  see `classesToShapes` in uml.ts section).

### `src/lib/uml.ts` — AI result → canvas elements

- `buildAiResult(result: AiResult, originX, originY, scale?) => ExcalidrawDataElement[]`
  dispatches by kind; returns `[]` for question/action kinds.
- **UML mode** (`buildDiagramElements`): lays class boxes out in a centered grid
  (max 3 columns, per-column width, per-row height), one box per class
  (deduplicated case-insensitively by name), each box auto-sized to its widest
  line (name, `<<stereotype>>`, attributes, methods) + padding, using
  `createClass(name, attributes, methods, x, y, style, stereotype?)` from
  `core/elements`.
  - Relations become arrow elements between the two boxes, clipped at the box
    edges (`clipToBoxEdge`), with UML arrowheads from `styleFor(type)`:
    - inheritance/generalization/extends/is-a → hollow triangle at the TARGET
    - realization/implements → hollow triangle, dashed, at the TARGET
    - composition/part-of → filled diamond at the SOURCE (the "whole")
    - aggregation/has-a → hollow diamond at the SOURCE
    - dependency/uses → no head, dashed
    - (source = `from` box; when `headAtSource`, swap src/dst so the arrow is
      drawn from whole → part and the head lands on the owning side)
  - Self-relations (`a === b`) and unknown names are skipped silently.
- **Sketch mode** (`buildSketchElements`): shapes arrive in a 1000×700 design
  space; map with `origin + coord * scale` (scale default 1). Normalize negative
  widths/heights for closed shapes (rectangle/ellipse/diamond), allow negative
  for line/arrow (they're point-to-point). `text` shapes become text elements
  sized via `measureTextBox`.

### `src/lib/actions.ts` — AI actions → scene mutations

- `executeAiActions(actions: AiAction[], elements) => { next, deleted, updated }`
  is PURE (no store access; the caller applies `next`).
- Action types and semantics:
  - `{ type: 'delete', scope: 'all' }` — soft-delete every alive element.
  - `{ type: 'delete', name }` — soft-delete elements whose class `title` or text
    `content` contains the name (case-insensitive, quotes stripped).
  - `{ type: 'delete', elementType }` — soft-delete by element type.
  - `{ type: 'add', name, attributes?/methods?/text? }` — APPEND lines to the named
    class's compartments (union with existing lines, preserving order, deduped);
    or append a line to a matched text element.
  - `{ type: 'update', name, title?, attributes?, methods?, stereotype?, text? }` —
    REPLACE the given compartments with the provided lists (full final lists);
    `title` renames the class; only provided fields change.
  - `{ type: 'remove', name, attributes?/methods? }` — remove those exact lines
    from the named class's compartments.
- Target resolution order: exact element `id` (case-insensitive) → exact class
  `title` → title/text substring → (for text) exact then substring.
- Class compartment changes must recompute the box height via
  `classLayout(attributes, methods, stereotype)` (keep `max(current, contentH)`).
- Return counts of actually-changed elements; if nothing matched, `deleted` and
  `updated` are 0 and the UI reports failure honestly.

---

## 3. The drawing protocol (SYSTEM_PROMPT contract)

The system prompt instructs the model to reply with ONE JSON object, exactly one
`kind`:

1. `{"kind":"uml", "classes":[{name, stereotype?, attributes[], methods[],
   strokeColor?, backgroundColor?, strokeWidth?}], "relations":[{from, to, type}],
   "viewBackgroundColor"?}` — used when the user mentions classes, UML, entities,
   tables/schemas, ER diagrams, OOP design, or relationships (has-a, is-a,
   one-to-many...). Never allow class structures in any other kind.
2. `{"kind":"sketch", "shapes":[{type: rectangle|ellipse|diamond|line|arrow|text,
   x, y, width, height, text?, strokeColor?, backgroundColor?, strokeWidth?}],
   "viewBackgroundColor"?}` — 1000×700 design space, origin top-left; used for
   pictures/objects (house, car, ...) and any free-form drawing. Colors are
   REQUIRED for sketches (suggest the palette: #a5d8ff, #b2f2bb, #ffec99,
   #ffc9c9, #e03131, #1971c2, #f08c00, #2f9e44, #1e1e1e).
3. `{"kind":"question", "question", "options": ["...", "Cancel"]}` — MANDATORY
   before any destructive or ambiguous decision (delete/clear/remove without
   specifics), and whenever the user refers to items vaguely ("the new one",
   "that interface"). Options are short and always include "Cancel".
4. `{"kind":"action", "actions":[...], "summary"?}` — only for EXISTING items and
   only after the user confirmed (or the request is specific and unambiguous).

---

## 4. Hard invariants (do not break these)

1. Pure functions in lib files — no store imports, no DOM access except
   `document` for text measurement (guarded for non-browser envs).
2. Soft deletes + version bumps only; never splice the elements array.
3. Never fabricate success: the UI verifies `deleted`/`updated` counts and shows
   its own failure message when nothing matched. `summary` is only cosmetic.
4. Targeting must be exact: element id or exact/substring class title or text.
   Vague user references must go through `question` first.
5. Destructive actions ALWAYS require a prior `question` turn (chips in the chat
   UI let the user pick; "Cancel" is always offered and changes nothing).
6. Everything the AI creates/changes must be undoable (the UI calls
   `pushHistory()` around applying `next`) and autosaved.
7. Parsed model output is untrusted: validate every field, coerce numbers,
   validate hex colors, clamp strokeWidth to 1|2|4, cap option lists at 6.
8. TypeScript strict: no `any` (rough.js drawables may be `any`), no unused
   exports/imports, files small and focused, no comments unless truly needed.
9. Keep all current export names and signatures so the React components
   (`AiPanel`, `Canvas`, `PropertiesPanel`) keep compiling unchanged:
   - ai.ts: `generateDiagram`, `SketchShape`, `AiAction`, `AiResult`
   - uml.ts: `buildAiResult`, `buildDiagramElements`, `buildSketchElements`
   - actions.ts: `executeAiActions`, `ActionResult`
10. Error messages shown to users must be short and actionable ("The model
    returned invalid JSON", "I could not find anything matching that…").

---

## 5. Known edge cases your rewrite must keep handling

- Model wraps JSON in ```json fences or adds prose → strip/extract.
- Model returns `classes` with 1 element and empty attributes → still a valid uml.
- Model returns both `shapes` and `classes` → prefer `shapes`.
- Legacy persisted class payloads with absolute `points`, zero sizes, missing
  colors → sanitize (that logic lives in the store, but do not crash on it).
- Relation names differing only by case/spacing → match case-insensitively.
- Duplicate class names in one response → dedupe, keep the first.
- `viewBackgroundColor` at top level of any kind → applied by the UI when valid.
- Empty result sets → lib throws a friendly error ("The model returned no
  classes / no shapes") which the chat displays.

---

## 6. Deliverable

Return the complete contents of the three files, ready to paste:
`src/lib/ai.ts`, `src/lib/uml.ts`, `src/lib/actions.ts`. Do not modify any other
file. Do not add dependencies. After your rewrite, the app must behave exactly
as documented above — same features, same prompts contract, same invariants —
just with cleaner, better-organized, more defensive code.
