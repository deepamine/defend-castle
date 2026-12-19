extends RefCounted
## Hand-drawn look: flat fills, slightly crooked corners, thin ink lines. No rounded corners, no shadows.

const Ink := preload("res://scripts/ink.gd")
const BG := Color("28302a")
const PANEL := Color("34402f")
const PANEL2 := Color("3c4a3a")
const INK := Color("d9d3bd")
const DIM := Color("8a8f86")
const ACC := Color("e2c46a")
const DARK := Color("1c241e")
const RED := Color("d8604a")

static func draw_finger(ci: CanvasItem, pos: Vector2, s: float, fill: Color, line: Color) -> void:
	Ink.draw_finger(ci, pos, s, fill, line)

static func ink_box(ci: CanvasItem, rect: Rect2, seed_v: int, fill: Color, line: Color, w := 1.5) -> void:
	Ink.ink_box(ci, rect, seed_v, fill, line, w)


class InkPanel extends Control:
	var fill := Ink.PANEL
	var line := Ink.INK
	var seed_v := 1
	func _ready() -> void:
		seed_v = hash(name) % 997 + get_index()
		mouse_filter = Control.MOUSE_FILTER_STOP
	func _draw() -> void:
		Ink.ink_box(self, Rect2(Vector2(2, 2), size - Vector2(4, 4)), seed_v, fill, line)


class InkStyle extends StyleBox:
	## Crooked flat box drawn through the RenderingServer so the button text stays on top.
	var fill := Color.WHITE
	var line := Color.BLACK
	var w := 1.5
	var seed_v := 3
	var off := Vector2.ZERO
	func _draw(ci: RID, rect: Rect2) -> void:
		var r := Rect2(rect.position + Vector2(3, 3) + off, rect.size - Vector2(6, 6))
		var p := Ink.crooked(r, seed_v)
		RenderingServer.canvas_item_add_polygon(ci, p, PackedColorArray([fill]))
		var q := p.duplicate()
		q.append(p[0])
		RenderingServer.canvas_item_add_polyline(ci, q, PackedColorArray([line]), w)
		var p2 := Ink.crooked(r.grow(-2), seed_v + 7, 2.0)
		RenderingServer.canvas_item_add_line(ci, p2[0], p2[1].lerp(p2[0], 0.25), Color(line, 0.45), 1.0)
		RenderingServer.canvas_item_add_line(ci, p2[2], p2[3].lerp(p2[2], 0.35), Color(line, 0.45), 1.0)


class InkButton extends Button:
	var primary := false
	func _init(txt := "", pri := false) -> void:
		text = txt
		primary = pri
		focus_mode = Control.FOCUS_NONE
		custom_minimum_size = Vector2(0, 64)
		add_theme_font_size_override("font_size", 26)
		var col := DARK if pri else INK
		for k in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color", "font_hover_pressed_color"]:
			add_theme_color_override(k, col)
		add_theme_color_override("font_disabled_color", DIM)
		autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		var sd := hash(txt) % 991
		var fill := ACC if pri else PANEL2
		var line := DARK if pri else INK
		var wd := 2.0 if pri else 1.5
		var n := _style(fill, line, wd, sd, Vector2.ZERO)
		add_theme_stylebox_override("normal", n)
		add_theme_stylebox_override("hover", n)
		add_theme_stylebox_override("focus", StyleBoxEmpty.new())
		add_theme_stylebox_override("pressed", _style(fill.darkened(0.12), line, wd, sd, Vector2(0, 2)))
		add_theme_stylebox_override("hover_pressed", _style(fill.darkened(0.12), line, wd, sd, Vector2(0, 2)))
		add_theme_stylebox_override("disabled", _style(Color(PANEL2, 0.45), Color(DIM, 0.7), 1.0, sd, Vector2.ZERO))
		pressed.connect(func(): Sfx.play("click"))
	func _style(f: Color, l: Color, wd: float, sd: int, o: Vector2) -> StyleBox:
		var s := InkStyle.new()
		s.fill = f
		s.line = l
		s.w = wd
		s.seed_v = sd
		s.off = o
		s.content_margin_left = 12
		s.content_margin_right = 12
		s.content_margin_top = 8
		s.content_margin_bottom = 8
		return s
