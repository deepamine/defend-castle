extends RefCounted
## Drawing helpers for the hand-drawn look.

const BG := Color("28302a")
const PANEL := Color("34402f")
const PANEL2 := Color("3c4a3a")
const INK := Color("d9d3bd")
const DIM := Color("8a8f86")
const ACC := Color("e2c46a")
const DARK := Color("1c241e")
const RED := Color("d8604a")

static func jit(seed_v: int, n: int, amt: float) -> PackedFloat32Array:
	var r := RandomNumberGenerator.new()
	r.seed = seed_v
	var a := PackedFloat32Array()
	for i in n:
		a.append(r.randf_range(-amt, amt))
	return a

static func crooked(rect: Rect2, seed_v: int, amt := 3.0) -> PackedVector2Array:
	var j := jit(seed_v, 8, amt)
	return PackedVector2Array([
		rect.position + Vector2(j[0], j[1]),
		Vector2(rect.end.x, rect.position.y) + Vector2(j[2], j[3]),
		rect.end + Vector2(j[4], j[5]),
		Vector2(rect.position.x, rect.end.y) + Vector2(j[6], j[7]),
	])

static func ink_box(ci: CanvasItem, rect: Rect2, seed_v: int, fill: Color, line: Color, w := 1.5) -> void:
	var p := crooked(rect, seed_v)
	ci.draw_colored_polygon(p, fill)
	var q := p.duplicate()
	q.append(p[0])
	ci.draw_polyline(q, line, w)
	# a second, shorter stroke on two sides: the hand went over it twice
	var p2 := crooked(rect.grow(-2), seed_v + 7, 2.0)
	ci.draw_line(p2[0], p2[1].lerp(p2[0], 0.25), Color(line, 0.45), 1.0)
	ci.draw_line(p2[2], p2[3].lerp(p2[2], 0.35), Color(line, 0.45), 1.0)




## A pointing hand: flat fill, thin ink line, fingertip at pos.
static func draw_finger(ci: CanvasItem, pos: Vector2, s: float, fill: Color, line: Color) -> void:
	var p := PackedVector2Array([
		pos + Vector2(-5, 0) * s, pos + Vector2(5, 0) * s, pos + Vector2(6, 22) * s, pos + Vector2(16, 20) * s,
		pos + Vector2(20, 26) * s, pos + Vector2(19, 48) * s, pos + Vector2(10, 58) * s, pos + Vector2(-8, 58) * s,
		pos + Vector2(-16, 40) * s, pos + Vector2(-14, 30) * s, pos + Vector2(-6, 30) * s])
	ci.draw_colored_polygon(p, fill)
	var q := p.duplicate()
	q.append(p[0])
	ci.draw_polyline(q, line, 2.0)
	ci.draw_line(pos + Vector2(-5, 8) * s, pos + Vector2(5, 8) * s, Color(line, 0.6), 1.5)
