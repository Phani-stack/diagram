"""Core AI logic: prompts, mode detection, normalization, validation and generation.

This is a faithful port of the frontend's ``src/lib/ai.ts`` so the backend owns
all model interaction and returns the same normalized ``AiResult`` shape.
"""
from __future__ import annotations

import json
import re
from typing import Any

from .providers import ProviderError, call_provider

# ------------------------------------------------------------------ prompts

UML_PROMPT = """Create a UML class diagram. Reply with ONLY one JSON object — no markdown fences. Output valid JSON.
{"kind":"uml","classes":[{"name":"Book","attributes":["+ title: string","+ isbn: string"],"methods":["+ borrow(): void"]}],"relations":[{"from":"Member","to":"Book","type":"association"}]}
Rules:
- "type": association | inheritance | composition | aggregation | dependency | realization. "from" is the child for inheritance and the whole for composition. from/to must exactly match class names.
- Optional per-relation "routing": "straight" | "elbow" | "curved" (default "straight"). Use "elbow" for clean orthogonal class-diagram connectors.
- UML notation: + public, - private, # protected. Attributes "+ id: string". Methods "+ save(): void". Max 6 attributes and 5 methods per class; every attribute needs a ": type", every method needs "()".
- 2-6 classes covering the request. Set "stereotype":"interface" only for interfaces; "abstract" for abstract classes.
- Optionally color-code classes: "strokeColor", "backgroundColor" (#a5d8ff interfaces, #b2f2bb services, #ffec99 utilities), "strokeWidth" 1|2|4. Optional top-level "viewBackgroundColor".
- Connect related classes — do not leave isolated classes when a relationship is implied by the request."""

SKETCH_PROMPT = """Draw the requested object on a whiteboard. Reply with ONLY one JSON object. Output valid JSON.
{"kind":"sketch","viewBackgroundColor":"#a5d8ff","plan":"sky: 0,0,1000,450; grass: 0,450,1000,250; ...","shapes":[{"type":"rectangle","x":350,"y":400,"width":300,"height":200,"strokeColor":"#1e1e1e","backgroundColor":"#ffec99","strokeWidth":2}]}
SKETCH RULES
- Canvas is 1000x700. Center the drawing around (500,350); use at least 60% of the width.
- Draw back to front: background shapes first, details last (later shapes paint on top).
- Build objects from 8-25 shapes. Give every part a distinct fill color. Never leave backgroundColor empty on closed shapes.
- Align parts deliberately: a roof's width should exceed the wall's width, windows sit inside the wall's bounds, etc.
- Label major parts with "text" shapes (fontsize ~16) placed beside or below, never overlapping other shapes.
- Before the shapes, write a short "plan" field: list each part with its x,y,width,height. Then output "shapes" matching the plan.
- Shape "type": rectangle | ellipse | diamond | line | arrow | text. "line" and "arrow" go from (x,y) to (x+width, y+height); negative width/height is allowed for them. "text" requires a "text" field.
- ALWAYS use colors: fills and strokes from the palette (#a5d8ff sky, #b2f2bb grass, #ffec99 sun/wood, #ffc9c9, #e03131 red, #1971c2 blue, #f08c00 orange, #2f9e44 green, #1e1e1e outlines). "strokeWidth" is 1, 2 or 4.
- You may set the page background with the top-level "viewBackgroundColor"."""

EDIT_PROMPT = """You are an autonomous agent that fully controls an Excalidraw-style whiteboard. You can do EVERYTHING the user can do: create, move, resize, rotate, restyle, relabel, duplicate, reorder, lock, group, select and delete any element, and change canvas settings. The current canvas state (every element with id, type, position, size, style and text) plus the visible viewport is given in a system message. Reply with ONLY one JSON object. Output valid JSON.

Return {"kind":"action","actions":[...],"summary":"short confirmation"} to make changes, or {"kind":"question","question":"...","options":[...]} when the request is ambiguous or destructive and needs confirmation.

TARGETING (which elements an action applies to):
- "id":"<exact id>" — one element by id (most precise; prefer this).
- "ids":["<id>","<id>"] — several elements by id.
- "name":"<text>" — elements whose class title or text contains this (case-insensitive).
- "elementType":"rectangle|ellipse|diamond|line|arrow|freedraw|text|class" — every element of that type.
- "scope":"all" — every element on the page.
- If none is given, the action applies to the current selection.

ACTIONS (chain as many as needed; they apply in order):
1. CREATE — add new elements. Coordinates are scene coordinates. ALWAYS place new elements inside the viewport bounds given in the canvas state. The x/y values in the examples below are placeholders — compute real values from the viewport.
   {"type":"create","element":{"type":"rectangle","x":100,"y":100,"width":200,"height":120,"backgroundColor":"#a5d8ff","strokeColor":"#1e1e1e","strokeWidth":2}}
   {"type":"create","element":{"type":"ellipse","x":100,"y":100,"width":160,"height":100,"backgroundColor":"#b2f2bb"}}
   {"type":"create","element":{"type":"diamond","x":100,"y":100,"width":160,"height":100}}
   {"type":"create","element":{"type":"text","x":100,"y":100,"text":"Hello","fontSize":20,"strokeColor":"#1e1e1e"}}
   {"type":"create","element":{"type":"line","x":100,"y":100,"points":[{"x":0,"y":0},{"x":200,"y":100}],"strokeColor":"#1e1e1e"}}
   {"type":"create","element":{"type":"arrow","x":100,"y":100,"points":[{"x":0,"y":0},{"x":200,"y":0}],"arrowHead":"solid-triangle","routing":"elbow"}}
   {"type":"create","element":{"type":"class","x":100,"y":100,"title":"User","attributes":["+ id: string"],"methods":["+ save(): void"],"stereotype":"interface"}}
   Use "elements":[...] to create several at once.
2. DELETE — {"type":"delete","id":"..."} / {"type":"delete","name":"..."} / {"type":"delete","elementType":"ellipse"} / {"type":"delete","scope":"all"}.
3. MOVE — {"type":"move","id":"...","dx":40,"dy":0} (relative) or {"type":"move","id":"...","x":300,"y":200} (absolute).
4. RESIZE — {"type":"resize","id":"...","width":300,"height":200} (absolute) or "dw"/"dh" (relative).
5. ROTATE — {"type":"rotate","id":"...","angle":45} (degrees).
6. STYLE — {"type":"style","id":"...","strokeColor":"#e03131","backgroundColor":"#ffec99","fillStyle":"solid|hachure|cross-hatch","strokeWidth":1|2|4,"strokeStyle":"solid|dashed|dotted","roughness":0|1|2,"opacity":0-100,"fontSize":16|20|28|36,"textAlign":"left|center|right","arrowHead":"none|solid-triangle|hollow-triangle|solid-diamond|hollow-diamond","routing":"straight|elbow|curved"}.
7. TEXT — {"type":"text","id":"...","text":"new content"} replaces a text element's content.
8. CLASS — {"type":"update","name":"User","title":"Person"} rename; {"type":"update","name":"User","attributes":[...],"methods":[...]} replace compartments; {"type":"add","name":"User","attributes":["+ age: number"]} append lines; {"type":"remove","name":"User","attributes":["+ age: number"]} remove lines.
9. DUPLICATE — {"type":"duplicate","id":"..."}.
10. LAYER — {"type":"layer","id":"...","position":"front|back|forward|backward"}.
11. LOCK / UNLOCK — {"type":"lock","id":"..."} / {"type":"unlock","id":"..."}.
12. SELECT — {"type":"select","id":"..."} or {"type":"select","scope":"all"}.
13. GROUP / UNGROUP — {"type":"group","ids":["a","b"]} / {"type":"ungroup","id":"..."}.
14. CANVAS — {"type":"canvas","canvas":{"viewBackgroundColor":"#ffffff","gridEnabled":true,"zoom":1,"scrollX":0,"scrollY":0}}.

RULES:
- Prefer targeting by exact "id" from the canvas state. Never invent ids or names.
- For destructive or ambiguous requests (delete, clear, "the new one", "that shape"), return KIND "question" with 2-4 short options plus "Cancel" instead of guessing.
- Compute coordinates from the viewport and existing element positions so new elements land where the user expects.
- Colors must be hex (#rrggbb). Palette: #1e1e1e, #e03131, #2f9e44, #1971c2, #f08c00, #a5d8ff, #b2f2bb, #ffec99, #ffc9c9, #ffffff.
- Be precise and literal: follow the user's command exactly, and only change what was asked."""

CHAT_PROMPT = """You are a helpful assistant embedded in a diagram editor. Answer the user's question clearly and concisely in plain text. Do not return JSON or code fences. If the user asks for code or a program, return the code as plain text. If the user asks you to draw or edit a diagram, briefly say you can do that and ask them to describe what they want."""

PROMPTS = {"uml": UML_PROMPT, "sketch": SKETCH_PROMPT, "edit": EDIT_PROMPT}

EXAMPLES: dict[str, list[dict[str, str]]] = {
    "uml": [
        {"role": "user", "content": "UML for a library with books and members"},
        {
            "role": "assistant",
            "content": '{"kind":"uml","classes":[{"name":"Book","attributes":["+ title: string","+ isbn: string"],"methods":["+ borrow(): void"]},{"name":"Member","attributes":["+ name: string","+ joined: date"],"methods":["+ renew(): void"]}],"relations":[{"from":"Member","to":"Book","type":"association"}]}',
        },
    ],
    "sketch": [
        {"role": "user", "content": "draw a house"},
        {
            "role": "assistant",
            "content": '{"kind":"sketch","plan":"walls: 350,400,300,200; roof: 330,400,340,-120; door: 460,500,80,100","shapes":[{"type":"rectangle","x":350,"y":400,"width":300,"height":200,"strokeColor":"#1e1e1e","backgroundColor":"#ffec99","strokeWidth":2},{"type":"line","x":330,"y":400,"width":170,"height":-120,"strokeColor":"#e03131","strokeWidth":4},{"type":"line","x":500,"y":280,"width":170,"height":120,"strokeColor":"#e03131","strokeWidth":4},{"type":"rectangle","x":460,"y":500,"width":80,"height":100,"strokeColor":"#1e1e1e","backgroundColor":"#f08c00","strokeWidth":2},{"type":"text","x":470,"y":620,"width":100,"height":20,"text":"My house","strokeColor":"#1e1e1e"}]}',
        },
    ],
    "edit": [
        {"role": "user", "content": "delete the circles"},
        {
            "role": "assistant",
            "content": '{"kind":"question","question":"I found 2 ellipses. What should I delete?","options":["Delete the ellipses","Delete everything","Cancel"]}',
        },
        {"role": "user", "content": 'add a blue rectangle at the center and label it "Login"'},
        {
            "role": "assistant",
            "content": '{"kind":"action","actions":[{"type":"create","element":{"type":"rectangle","x":420,"y":300,"width":200,"height":120,"backgroundColor":"#a5d8ff","strokeColor":"#1e1e1e","strokeWidth":2}},{"type":"create","element":{"type":"text","x":470,"y":350,"text":"Login","fontSize":20,"strokeColor":"#1e1e1e"}}],"summary":"Added a blue rectangle labeled Login"}',
        },
    ],
}

# ------------------------------------------------------------------ helpers

_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{3,8}$")


def _color_ok(v: Any) -> bool:
    return isinstance(v, str) and bool(_COLOR_RE.match(v))


def _num(v: Any) -> float | None:
    if v is None or v == "":
        return None
    try:
        n = float(v)
    except (TypeError, ValueError):
        return None
    return n


def _str(v: Any) -> str | None:
    if isinstance(v, str) and v.strip():
        return v.strip()
    return None


def _to_text_lines(value: Any) -> list[str]:
    if isinstance(value, list):
        out: list[str] = []
        for item in value:
            if isinstance(item, str):
                if item.strip():
                    out.append(item.strip())
            elif isinstance(item, dict):
                vis = item.get("visibility") if isinstance(item.get("visibility"), str) else "+"
                name = item.get("name") or item.get("key") or item.get("method") or item.get("attribute") or "member"
                typ = item.get("type") or item.get("returnType") or item.get("dataType")
                out.append(f"{vis} {name}{': ' + str(typ) if typ else '()'}")
            else:
                out.append(str(item))
        return out
    if isinstance(value, str):
        return [s.strip() for s in value.split("\n") if s.strip()]
    if isinstance(value, dict):
        return [f"{k}: {v}" for k, v in value.items()]
    return []


def _loose_key(s: str) -> str:
    return re.sub(r"<<\s*\w+\s*>>", "", s.lower()).strip()


def _singular(s: str) -> str:
    return re.sub(r"(ies)$", "y", re.sub(r"(es|s)$", "", s))


def _names_match(a: str, b: str) -> bool:
    x, y = _loose_key(a), _loose_key(b)
    if x == y:
        return True
    xs, ys = _singular(x), _singular(y)
    if xs == ys:
        return True
    return xs.startswith(ys) or ys.startswith(xs)


# ------------------------------------------------------------------ mode detection

def detect_mode(prompt: str, has_canvas: bool) -> str:
    p = prompt.lower()
    is_diagram = bool(re.search(r"\b(uml|diagram|schema|er diagram|class diagram|entity relationship)\b", p))
    is_plural_classes = bool(re.search(r"\bclasses\b", p))
    is_draw = bool(re.search(r"\b(draw|sketch|paint|illustrate)\b", p))
    is_uml = bool(
        re.search(
            r"\b(class|classes|uml|entity|entities|schema|table|tables|er diagram|interface|inherit|inheritance|relationship|relationships|association|composition|aggregation)\b",
            p,
        )
    )
    is_question = bool(
        re.search(
            r"\b(what|who|when|where|why|how|define|defin\w*|explain|describe|tell me|summari[sz]e|meaning of|difference between)\b",
            p,
        )
    ) or p.strip().endswith("?")
    is_canvas_question = bool(
        re.search(
            r"\b(this page|canvas|selected|selection|element|elements|shape|shapes|diagram|drawing)\b",
            p,
        )
    )
    is_code_request = bool(
        re.search(
            r"\b(program|code|script|function|algorithm|snippet|implementation|source code)\b",
            p,
        )
    )
    if is_diagram or is_plural_classes:
        return "uml"
    if is_draw:
        return "sketch"
    # General knowledge / code questions get a plain-text answer instead of JSON.
    if (is_question or is_code_request) and not is_canvas_question and not is_diagram and not is_draw:
        return "chat"
    if has_canvas:
        return "edit"
    if is_uml:
        return "edit"
    return "sketch"


# ------------------------------------------------------------------ normalization

def _normalize_element_spec(raw: Any) -> dict[str, Any] | None:
    if not isinstance(raw, dict):
        return None
    spec: dict[str, Any] = {"type": str(raw.get("type") or raw.get("elementType") or "rectangle").lower().strip()}
    for key, aliases in (
        ("x", ("x",)),
        ("y", ("y",)),
        ("width", ("width", "w")),
        ("height", ("height", "h")),
        ("angle", ("angle", "rotation")),
        ("strokeWidth", ("strokeWidth",)),
        ("roughness", ("roughness",)),
        ("opacity", ("opacity",)),
        ("fontSize", ("fontSize",)),
    ):
        for alias in aliases:
            n = _num(raw.get(alias))
            if n is not None:
                spec[key] = n
                break
    for key, aliases in (
        ("text", ("text",)),
        ("title", ("title", "name")),
        ("stereotype", ("stereotype",)),
        ("fillStyle", ("fillStyle",)),
        ("strokeStyle", ("strokeStyle",)),
        ("textAlign", ("textAlign",)),
        ("arrowHead", ("arrowHead", "arrowhead")),
        ("routing", ("routing", "arrowType", "lineType")),
    ):
        for alias in aliases:
            s = _str(raw.get(alias))
            if s is not None:
                spec[key] = s
                break
    attrs = _to_text_lines(raw.get("attributes") or raw.get("fields") or raw.get("properties"))
    if attrs:
        spec["attributes"] = attrs
    meths = _to_text_lines(raw.get("methods") or raw.get("operations") or raw.get("functions"))
    if meths:
        spec["methods"] = meths
    if isinstance(raw.get("points"), list):
        spec["points"] = [
            {"x": _num(p.get("x")) or 0, "y": _num(p.get("y")) or 0}
            for p in raw["points"]
            if isinstance(p, dict)
        ]
    if _color_ok(raw.get("strokeColor")):
        spec["strokeColor"] = raw["strokeColor"]
    if _color_ok(raw.get("backgroundColor")):
        spec["backgroundColor"] = raw["backgroundColor"]
    return spec


def _normalize_action(a: dict[str, Any]) -> dict[str, Any]:
    raw_type = str(a.get("type") or a.get("action") or a.get("kind") or "delete").lower().strip()
    has_element = bool(a.get("element") or a.get("elements"))
    has_lines = isinstance(a.get("attributes"), list) or isinstance(a.get("methods"), list)

    if has_element or re.match(r"^(create|draw|make|new)", raw_type):
        typ = "create"
    elif re.match(r"^unlock", raw_type):
        typ = "unlock"
    elif re.match(r"^lock", raw_type):
        typ = "lock"
    elif re.match(r"^ungroup", raw_type):
        typ = "ungroup"
    elif re.match(r"^group", raw_type):
        typ = "group"
    elif re.match(r"^(move|translate|shift)", raw_type):
        typ = "move"
    elif re.match(r"^(resize|scale|grow|shrink)", raw_type):
        typ = "resize"
    elif re.match(r"^(rotate|turn)", raw_type):
        typ = "rotate"
    elif re.match(r"^(duplicate|copy|clone)", raw_type):
        typ = "duplicate"
    elif re.match(r"^(layer|order|z-?index|bring|send|front|back)", raw_type):
        typ = "layer"
    elif re.match(r"^(select|highlight)", raw_type):
        typ = "select"
    elif re.match(r"^(canvas|background|grid|zoom|scroll|viewport)", raw_type):
        typ = "canvas"
    elif re.match(r"^(text|label|relabel|set-text)", raw_type):
        typ = "text"
    elif re.match(r"^(style|restyle|colou?r|recolou?r|paint|format)", raw_type):
        typ = "style"
    elif re.match(r"^(remove-|delete-attribute|delete-method|delete-line)", raw_type):
        typ = "remove"
    elif re.match(r"^(clear|delete-all|remove-all|wipe)", raw_type):
        return {"type": "delete", "scope": "all"}
    elif re.match(r"^(delete|destroy|erase)", raw_type):
        typ = "delete"
    elif re.match(r"^remove", raw_type):
        typ = "remove" if has_lines else "delete"
    elif re.match(r"^(add|append|insert)", raw_type):
        typ = "add" if has_lines else "create"
    elif re.match(r"^(update|modify|edit|change|set|rename)", raw_type):
        typ = "update"
    else:
        typ = "delete"

    action: dict[str, Any] = {"type": typ}
    for key, aliases in (
        ("id", ("id", "elementId")),
        ("name", ("name", "target")),
        ("scope", ("scope",)),
        ("fillStyle", ("fillStyle",)),
        ("strokeStyle", ("strokeStyle",)),
        ("textAlign", ("textAlign",)),
        ("arrowHead", ("arrowHead", "arrowhead")),
        ("routing", ("routing", "arrowType", "lineType")),
        ("title", ("title", "newTitle")),
        ("stereotype", ("stereotype",)),
        ("text", ("text", "newText")),
        ("position", ("position", "layer")),
    ):
        for alias in aliases:
            s = _str(a.get(alias))
            if s is not None:
                action[key] = s
                break
    if isinstance(a.get("ids"), list):
        action["ids"] = [str(v) for v in a["ids"]]
    element_type = _str(a.get("elementType")) or (_str(a.get("element")) if isinstance(a.get("element"), str) else None)
    if element_type:
        action["elementType"] = element_type
    if a.get("element"):
        spec = _normalize_element_spec(a["element"])
        if spec:
            action["element"] = spec
    if isinstance(a.get("elements"), list):
        specs = [_normalize_element_spec(e) for e in a["elements"]]
        action["elements"] = [s for s in specs if s]
    for key, aliases in (
        ("dx", ("dx",)),
        ("dy", ("dy",)),
        ("dw", ("dw",)),
        ("dh", ("dh",)),
        ("x", ("x",)),
        ("y", ("y",)),
        ("width", ("width", "w")),
        ("height", ("height", "h")),
        ("angle", ("angle", "rotation")),
        ("strokeWidth", ("strokeWidth",)),
        ("roughness", ("roughness",)),
        ("opacity", ("opacity",)),
        ("fontSize", ("fontSize",)),
    ):
        for alias in aliases:
            n = _num(a.get(alias))
            if n is not None:
                action[key] = n
                break
    if _color_ok(a.get("strokeColor")):
        action["strokeColor"] = a["strokeColor"]
    if _color_ok(a.get("backgroundColor")):
        action["backgroundColor"] = a["backgroundColor"]
    attrs = _to_text_lines(a.get("attributes") or a.get("fields"))
    if attrs:
        action["attributes"] = attrs
    meths = _to_text_lines(a.get("methods") or a.get("operations"))
    if meths:
        action["methods"] = meths
    if isinstance(a.get("merge"), bool):
        action["merge"] = a["merge"]
    if isinstance(a.get("canvas"), dict):
        c = a["canvas"]
        canvas: dict[str, Any] = {}
        if _color_ok(c.get("viewBackgroundColor")):
            canvas["viewBackgroundColor"] = c["viewBackgroundColor"]
        if isinstance(c.get("gridEnabled"), bool):
            canvas["gridEnabled"] = c["gridEnabled"]
        for key in ("zoom", "scrollX", "scrollY"):
            n = _num(c.get(key))
            if n is not None:
                canvas[key] = n
        action["canvas"] = canvas
    return action


def normalize_spec(raw: Any) -> dict[str, Any]:
    r = raw if isinstance(raw, dict) else {}
    kind = str(r.get("kind") or "").lower()

    if kind == "question" or (
        isinstance(r.get("question"), str) and not r.get("classes") and not r.get("shapes") and not r.get("actions")
    ):
        return {
            "kind": "question",
            "question": str(r.get("question") or "What would you like to do?"),
            "options": [str(o) for o in r.get("options", [])][:6] if isinstance(r.get("options"), list) else [],
        }

    looks_like_action = (
        kind == "action"
        or isinstance(r.get("actions"), list)
        or isinstance(r.get("action"), str)
        or isinstance(r.get("delete"), str)
        or r.get("delete") is True
        or bool(r.get("element"))
        or isinstance(r.get("elements"), list)
        or (
            isinstance(r.get("type"), str)
            and re.match(
                r"^(create|delete|update|add|remove|style|move|resize|rotate|duplicate|layer|lock|unlock|text|canvas|select|group|ungroup)$",
                r["type"].lower().strip(),
            )
        )
    )
    if looks_like_action:
        if isinstance(r.get("actions"), list):
            raw_actions = r["actions"]
        elif r.get("action") is not None or r.get("delete") is not None:
            raw_actions = [r.get("action") if r.get("action") is not None else r.get("delete")]
        else:
            raw_actions = [r]
        actions: list[dict[str, Any]] = []
        for a in raw_actions:
            if isinstance(a, str):
                actions.append(_normalize_action({"type": "delete", "name": a}))
            elif isinstance(a, dict):
                actions.append(_normalize_action(a))
        return {
            "kind": "action",
            "actions": [a for a in actions if a.get("type")],
            "summary": r.get("summary") if isinstance(r.get("summary"), str) else None,
        }

    raw_classes = r.get("classes") if isinstance(r.get("classes"), list) else []
    if kind == "uml" or (raw_classes and not isinstance(r.get("shapes"), list)):
        classes = []
        for i, c in enumerate(raw_classes):
            o = c if isinstance(c, dict) else {}
            name = _str(o.get("name")) or f"Class{i + 1}"
            stereotype = str(o.get("stereotype") or "").lower()
            m = re.search(r"<<\s*(\w+)\s*>>", name)
            if m:
                stereotype = m.group(1).lower()
                name = re.sub(r"<<\s*\w+\s*>>", "", name).strip()
            classes.append(
                {
                    "name": name,
                    "stereotype": stereotype or None,
                    "attributes": _to_text_lines(o.get("attributes") or o.get("fields") or o.get("properties"))[:6],
                    "methods": _to_text_lines(o.get("methods") or o.get("operations") or o.get("functions"))[:5],
                    "strokeColor": o.get("strokeColor") if _color_ok(o.get("strokeColor")) else None,
                    "backgroundColor": o.get("backgroundColor") if _color_ok(o.get("backgroundColor")) else None,
                    "strokeWidth": int(o["strokeWidth"]) if _num(o.get("strokeWidth")) in (1, 2, 4) else None,
                }
            )
        raw_rels = r.get("relations") if isinstance(r.get("relations"), list) else (
            r.get("relationships") if isinstance(r.get("relationships"), list) else []
        )
        relations = []
        for rel in raw_rels:
            o = rel if isinstance(rel, dict) else {}
            frm = str(o.get("from") or o.get("source") or o.get("parent") or "").strip()
            to = str(o.get("to") or o.get("target") or o.get("child") or "").strip()
            if frm and to:
                relations.append(
                    {
                        "from": frm,
                        "to": to,
                        "type": str(o.get("type") or o.get("kind") or "association"),
                        "routing": o.get("routing") if isinstance(o.get("routing"), str) else None,
                    }
                )
        return {
            "kind": "uml",
            "classes": classes,
            "relations": relations,
            "viewBackgroundColor": r.get("viewBackgroundColor") if _color_ok(r.get("viewBackgroundColor")) else None,
        }

    raw_shapes = r.get("shapes") if isinstance(r.get("shapes"), list) else []
    shapes = []
    for s in raw_shapes:
        o = s if isinstance(s, dict) else {}
        stype = str(o.get("type") or "rectangle").lower()
        if stype not in ("rectangle", "ellipse", "diamond", "line", "arrow", "text"):
            stype = "rectangle"
        shapes.append(
            {
                "type": stype,
                "x": _num(o.get("x")) or 0,
                "y": _num(o.get("y")) or 0,
                "width": _num(o.get("width")) or 0,
                "height": _num(o.get("height")) or 0,
                "text": o.get("text") if isinstance(o.get("text"), str) else None,
                "strokeColor": o.get("strokeColor") if _color_ok(o.get("strokeColor")) else None,
                "backgroundColor": o.get("backgroundColor") if _color_ok(o.get("backgroundColor")) else None,
                "strokeWidth": int(o["strokeWidth"]) if _num(o.get("strokeWidth")) in (1, 2, 4) else 2,
            }
        )
    return {
        "kind": "sketch",
        "shapes": [s for s in shapes if s["width"] > 0 or s["height"] > 0 or s["text"]],
        "viewBackgroundColor": r.get("viewBackgroundColor") if _color_ok(r.get("viewBackgroundColor")) else None,
    }


# ------------------------------------------------------------------ validation

def validate(spec: dict[str, Any]) -> list[str]:
    errs: list[str] = []
    if spec.get("kind") == "uml":
        classes = spec.get("classes", [])
        for rel in spec.get("relations", []):
            from_ok = any(_names_match(c["name"], rel["from"]) for c in classes)
            to_ok = any(_names_match(c["name"], rel["to"]) for c in classes)
            if not from_ok or not to_ok:
                errs.append(f"Relation {rel['from']}->{rel['to']} references a class that does not exist")
        if len(classes) > 1 and not spec.get("relations"):
            errs.append("No relations between classes; connect related ones")
    if spec.get("kind") == "sketch":
        shapes = spec.get("shapes", [])
        if len(shapes) < 6:
            errs.append("Too few shapes; use 8-25 with distinct colors")
        out = [
            s
            for s in shapes
            if s["x"] < 0 or s["y"] < 0 or s["x"] + s["width"] > 1000 or s["y"] + s["height"] > 700
        ]
        if out:
            errs.append(f"{len(out)} shapes fall outside the 1000x700 canvas")
    return errs


# ------------------------------------------------------------------ generation

def _build_messages(mode: str, prompt: str, history: list[dict], canvas_summary: str) -> list[dict]:
    messages: list[dict] = [{"role": "system", "content": PROMPTS[mode]}]
    messages.extend(EXAMPLES.get(mode, []))
    if canvas_summary:
        messages.append({"role": "system", "content": f"Current canvas state:\n{canvas_summary}"})
    recent = [m for m in history if m.get("content", "").strip()][-8:]
    messages.extend({"role": m["role"], "content": m["content"]} for m in recent)
    messages.append({"role": "user", "content": prompt})
    return messages


def _clean_answer(text: str) -> str:
    """If the model wrapped its answer in element JSON, extract the text."""
    stripped = text.strip()
    if not (stripped.startswith("[") or stripped.startswith("{")):
        return text
    try:
        data = json.loads(stripped)
    except json.JSONDecodeError:
        return text
    items = data if isinstance(data, list) else [data]
    texts: list[str] = []
    for item in items:
        if not isinstance(item, dict):
            continue
        if isinstance(item.get("text"), str):
            texts.append(item["text"])
        elif isinstance(item.get("element"), dict) and isinstance(item["element"].get("text"), str):
            texts.append(item["element"]["text"])
    return "\n".join(texts) if texts else text


def _wrap_words(text: str, per_line: int = 15) -> str:
    """Wrap long lines at ``per_line`` words while preserving existing breaks."""
    out: list[str] = []
    for line in text.split("\n"):
        words = line.split()
        if len(words) <= per_line:
            out.append(line)
            continue
        for i in range(0, len(words), per_line):
            out.append(" ".join(words[i : i + per_line]))
    return "\n".join(out)


async def _chat_answer(
    prompt: str,
    history: list[dict],
    provider: str,
    api_key: str,
    model: str,
) -> dict[str, Any]:
    messages: list[dict] = [{"role": "system", "content": CHAT_PROMPT}]
    recent = [m for m in history if m.get("content", "").strip()][-8:]
    messages.extend({"role": m["role"], "content": m["content"]} for m in recent)
    messages.append({"role": "user", "content": prompt})
    content = await call_provider(provider, api_key, model, messages, 0.7, json_mode=False)
    text = _wrap_words(_clean_answer(content.strip()))
    # Answers go on the board by default; only stay in chat when asked.
    on_board = not bool(re.search(r"\b(chat|in chat|chat only|chat panel)\b", prompt.lower()))
    return {"kind": "answer", "text": text, "onBoard": on_board}


async def generate(
    prompt: str,
    history: list[dict],
    canvas_summary: str,
    provider: str,
    api_key: str,
    model: str,
) -> dict[str, Any]:
    has_canvas = bool(canvas_summary.strip()) and "page is empty" not in canvas_summary.lower()
    mode = detect_mode(prompt, has_canvas)

    if mode == "chat":
        return await _chat_answer(prompt, history, provider, api_key, model)

    temperature = 0.6 if mode == "sketch" else 0.2
    messages = _build_messages(mode, prompt, history, canvas_summary)

    try:
        content = await call_provider(provider, api_key, model, messages, temperature)
        spec = normalize_spec(json.loads(content))
    except json.JSONDecodeError:
        # The model answered in prose instead of diagram JSON — return it as text.
        return await _chat_answer(prompt, history, provider, api_key, model)
    except ProviderError as exc:
        msg = exc.message.lower()
        if "json" in msg or "failed_generation" in msg:
            return await _chat_answer(prompt, history, provider, api_key, model)
        raise

    if mode == "edit":
        if spec.get("kind") not in ("action", "question"):
            raise ProviderError(502, "Edit mode must return action or question")
        if spec.get("kind") == "action" and not spec.get("actions"):
            raise ProviderError(502, "The model returned no actions")
    elif spec.get("kind") == "sketch" and not spec.get("shapes"):
        raise ProviderError(502, "The model returned no shapes")
    elif spec.get("kind") == "uml" and not spec.get("classes"):
        raise ProviderError(502, "The model returned no classes")

    errs = validate(spec)
    if errs:
        repair_prompt = (
            f"{prompt}\n\nYour previous answer had problems:\n- "
            + "\n- ".join(errs)
            + "\nReturn a corrected full JSON object."
        )
        repair_messages = _build_messages(mode, repair_prompt, history, canvas_summary)
        content = await call_provider(provider, api_key, model, repair_messages, temperature)
        try:
            spec = normalize_spec(json.loads(content))
        except json.JSONDecodeError:
            pass

    return spec
