extends Node2D
## One stage of play: simulation and drawing. UI lives in main.gd.

signal ended(win: bool, info: Dictionary)
signal want_slot(times: int)
signal toast(text: String)

const AW := 760.0
const AH := 1200.0
const STEP := 1.0 / 60.0

class En:
	var x := 0.0
	var y := 0.0
	var kx := 0.0
	var ky := 0.0
	var r := 10.0
	var hp := 1.0
	var mhp := 1.0
	var sp := 40.0
	var dmg := 5.0
	var xp := 1
	var kind := "walker"
	var b := "walk"
	var sh := 0
	var fly := false
	var elite := false
	var boss := false
	var slow := 0.0
	var stun := 0.0
	var flash := 0.0
	var t := 0.0
	var st := 0           # behaviour state
	var st_t := 0.0
	var ax := 0.0         # aux (dash dir / line dir)
	var ay := 0.0
	var dead := false
	var face := 1.0
	var mark := 0.0
	var hitcd := {}       # weapon key -> cooldown for contact weapons
	var bid := -1         # boss index
	var atk_i := 0
	var land := 0.0
	var buff := 0.0
	var guard_near := false

class Pr:
	var x := 0.0
	var y := 0.0
	var vx := 0.0
	var vy := 0.0
	var r := 5.0
	var dmg := 1.0
	var life := 1.0
	var k := ""
	var pierce := 1
	var knock := 0.0
	var hit := {}
	var home: En = null
	var bounce := 0
	var lv := 1
	var t := 0.0
	var ox := 0.0
	var oy := 0.0
	var enemy := false

class Pk:
	var x := 0.0
	var y := 0.0
	var v := 1
	var k := 0   # 0 xp, 1 heal, 2 scrap, 3 chest, 4 magnet
	var pull := false
	var t := 0.0

class Part:
	var x := 0.0
	var y := 0.0
	var vx := 0.0
	var vy := 0.0
	var life := 0.0
	var mx := 1.0
	var r := 2.0
	var c := Color.WHITE
	var k := 0   # 0 dot, 1 square, 2 streak

class Tw:
	var k := ""
	var x := 0.0
	var y := 0.0
	var ax := 0.0
	var ay := 0.0
	var hp := 100.0
	var mhp := 100.0
	var cd := 0.0
	var len := 80.0
	var dead := false

var si := 0
var S: Dictionary
var isle: Dictionary
var ch: Dictionary
var M: Dictionary          # character modifiers
var U: Dictionary
var bot := false
var t := 0.0
var over := false
var paused := false
var rng := RandomNumberGenerator.new()

# player
var px := 0.0
var py := 120.0
var pr := 12.0
var php := 130.0
var pmax := 130.0
var pinv := 0.0
var plv := 1
var pxp := 0
var pneed := 10
var pdirx := 0.0
var pdiry := 1.0
var pmoving := false
var pslow := 0.0
var rev := 0
var pull_t := 0.0
var pull_x := 0.0
var pull_y := 0.0
var regen_t := 0.0
var moved_t := 0.0
var still_t := 0.0

var wp := {}       # key -> level
var cd := {}
var en: Array[En] = []
var pr_list: Array[Pr] = []
var pk: Array[Pk] = []
var parts: Array[Part] = []
var rings: Array = []     # [x,y,r0,r1,life,max,color,width]
var texts: Array = []     # [x,y,str,color,life,size]
var warns: Array = []     # telegraphs: {k, x,y, r, t, mx, dmg, ...}
var mines: Array = []     # [x,y,arm,dmg]
var walls: Array = []     # Rect2 rocks
var water: Array = []     # [x,y,rx,ry]
var tws: Array[Tw] = []
var arcs: Array = []      # lightning [points, life]
var saw_a := 0.0
var flame_on := 0.0
var flock_n := 3
var kills := 0
var scrap := 12
var spawn_acc := 0.0
var boss: En = null
var boss_at := 1e9
var boss_dead := false
var elite_t := 10.0
var chest_t := 0.0
var lvl_got := 0
var pend := 0
var slots := 0
var jack := 0
var reroll := 1
var shake := 0.0
var hitstop := 0.0
var slowmo := 0.0
var flash := 0.0
var flash_c := Color.WHITE
var call_text := ""
var call_t := 0.0
var wall_hits := 0
var dmg_by := {}
var minhp := 1.0
var grid := {}
var tip_shown := {}
var joy_on := false
var joy_o := Vector2.ZERO
var joy_v := Vector2.ZERO
var throw_cd := 0.0
var bot_throw := 0.0
var font: Font
var cam: Camera2D
var dmg_mul := 1.0
var perf_mode := false
var wave_t := 0.0
var prof := {}
var sep_flip := 0
var far_flip := 0
var skip_en_draw := false
var movie_bot := false
var dbg_notext := false
var dbg_noparts := false
# big-moment effects
var rays: Array = []      # [x, y, n, r0, r1, life, max, color, width, rot]
var decals: Array = []    # [x, y, rx, ry, life, max, color, kind]
var frame_glow := 0.0
var frame_c := Color.WHITE
var banner := ""
var banner_sub := ""
var banner_t := 0.0
var banner_c := Color.WHITE
var dark := 0.0
var dying: Array = []
var acid: Array = []      # puddles {x, y, r, life, mx, dmg, lv}
var ground
var cage_walls: Array = []
var water0: Array = []
var pops: Array = []      # [x, y, r, sh, face, life]
var lines: Array = []     # [a, b, life, max, color, width]     # boss death sequences {x, y, r, sh, face, t, next}
# hero ultimate
var ult := 0.15
var ult_kind := "quake"
var ult_t := 0.0
var ult_x := 0.0
var ult_y := 0.0
var elayer
var over_node

const SHAPES := {
	0: [Vector2(-1, 0.2), Vector2(-0.8, -0.7), Vector2(0, -1.05), Vector2(0.8, -0.7), Vector2(1, 0.2), Vector2(0.7, 0.9), Vector2(-0.7, 0.9)],
	1: [Vector2(-1.3, -0.5), Vector2(-0.3, 0.1), Vector2(0, -0.4), Vector2(0.3, 0.1), Vector2(1.3, -0.5), Vector2(0.4, 0.7), Vector2(0, 0.45), Vector2(-0.4, 0.7)],
	2: [Vector2(-1.35, -0.6), Vector2(-0.9, -0.1), Vector2(-0.7, -0.6), Vector2(0.7, -0.6), Vector2(0.9, -0.1), Vector2(1.35, -0.6), Vector2(1.1, 0.4), Vector2(0.6, 0.8), Vector2(-0.6, 0.8), Vector2(-1.1, 0.4)],
	3: [Vector2(-0.6, -1.2), Vector2(0.6, -1.2), Vector2(0.7, -0.8), Vector2(1.15, -0.6), Vector2(1.0, 0.5), Vector2(0.6, 0.6), Vector2(0.6, 1.0), Vector2(-0.6, 1.0), Vector2(-0.6, 0.6), Vector2(-1.0, 0.5), Vector2(-1.15, -0.6), Vector2(-0.7, -0.8)],
	9: [Vector2(-1.1, -0.3), Vector2(-0.7, -0.95), Vector2(0, -1.15), Vector2(0.7, -0.95), Vector2(1.1, -0.3), Vector2(1.2, 0.5), Vector2(0.8, 0.95), Vector2(0.3, 0.7), Vector2(-0.3, 0.7), Vector2(-0.8, 0.95), Vector2(-1.2, 0.5)],
	# boss silhouettes, one per island boss (10 + boss index)
	10: [Vector2(-1.3, 0.2), Vector2(-1.1, -0.3), Vector2(-0.4, -0.35), Vector2(-0.3, -0.8), Vector2(0.3, -0.8), Vector2(0.35, -0.4), Vector2(1.45, -0.55), Vector2(1.45, -0.4), Vector2(1.1, -0.2), Vector2(1.3, 0.2), Vector2(1.0, 0.9), Vector2(-1.0, 0.9)],
	11: [Vector2(-0.55, -1.2), Vector2(0.55, -1.2), Vector2(0.6, -0.7), Vector2(1.2, -0.5), Vector2(1.15, 0.4), Vector2(0.75, 0.45), Vector2(0.7, 1.1), Vector2(0.15, 1.1), Vector2(0, 0.6), Vector2(-0.15, 1.1), Vector2(-0.7, 1.1), Vector2(-0.75, 0.45), Vector2(-1.15, 0.4), Vector2(-1.2, -0.5), Vector2(-0.6, -0.7)],
	12: [Vector2(-1.2, 1.0), Vector2(-1.2, -0.6), Vector2(-0.9, -0.6), Vector2(-0.9, -0.9), Vector2(-0.5, -0.9), Vector2(-0.5, -0.6), Vector2(-0.2, -0.6), Vector2(-0.2, -1.2), Vector2(0.2, -1.2), Vector2(0.2, -0.6), Vector2(0.5, -0.6), Vector2(0.5, -0.9), Vector2(0.9, -0.9), Vector2(0.9, -0.6), Vector2(1.2, -0.6), Vector2(1.2, 1.0)],
	13: [Vector2(-0.4, -1.25), Vector2(0.4, -1.25), Vector2(0.5, -0.9), Vector2(1.3, -0.8), Vector2(1.4, 0.1), Vector2(0.9, 0.2), Vector2(0.8, 1.1), Vector2(-0.8, 1.1), Vector2(-0.9, 0.2), Vector2(-1.4, 0.1), Vector2(-1.3, -0.8), Vector2(-0.5, -0.9)],
	14: [Vector2(0, -1.25), Vector2(0.5, -0.9), Vector2(1.2, -0.95), Vector2(1.0, -0.2), Vector2(1.3, 0.5), Vector2(0.6, 0.7), Vector2(0, 1.2), Vector2(-0.6, 0.7), Vector2(-1.3, 0.5), Vector2(-1.0, -0.2), Vector2(-1.2, -0.95), Vector2(-0.5, -0.9)],
	15: [Vector2(-1.3, -1.0), Vector2(-0.7, -0.5), Vector2(0, -0.6), Vector2(0.7, -0.5), Vector2(1.3, -1.0), Vector2(1.1, -0.1), Vector2(1.3, 0.6), Vector2(0.6, 0.9), Vector2(-0.6, 0.9), Vector2(-1.3, 0.6), Vector2(-1.1, -0.1)],
	16: [Vector2(0, -1.2), Vector2(1.05, -0.6), Vector2(1.05, 0.6), Vector2(0, 1.2), Vector2(-1.05, 0.6), Vector2(-1.05, -0.6)],
	17: [Vector2(-1.1, 1.0), Vector2(-1.2, -0.3), Vector2(-1.0, -1.2), Vector2(-0.6, -0.5), Vector2(-0.3, -1.25), Vector2(0, -0.55), Vector2(0.3, -1.25), Vector2(0.6, -0.5), Vector2(1.0, -1.2), Vector2(1.2, -0.3), Vector2(1.1, 1.0)],
	18: [Vector2(-1.5, -0.7), Vector2(-0.6, -0.3), Vector2(-0.35, -1.0), Vector2(0, -1.2), Vector2(0.35, -1.0), Vector2(0.6, -0.3), Vector2(1.5, -0.7), Vector2(1.1, 0.3), Vector2(0.5, 0.5), Vector2(0.3, 1.1), Vector2(-0.3, 1.1), Vector2(-0.5, 0.5), Vector2(-1.1, 0.3)],
}
var shape_cache := {}

func setup(stage: int, hero: String, is_bot := false, seed_v := -1) -> void:
	si = stage
	S = Data.STAGES[si]
	isle = Data.ISLES[S.i]
	ch = Data.char_by_id(hero)
	M = ch.m
	U = Data.unlocked(si)
	bot = is_bot
	if seed_v >= 0:
		rng.seed = seed_v
	else:
		rng.randomize()
	font = load("res://fonts/ui.otf")
	var hpb := 130.0 + 10.0 * Store.upl("hp")
	pmax = hpb * float(M.get("hp", 1.0))
	php = pmax
	if M.has("big"):
		pr = 20.0
	rev = Store.upl("rev")
	reroll = 1 + Store.upl("rr")
	var w0: String = ch.w
	wp[w0] = 2
	if U.tw.has("tgun") and not M.has("throw_only"):
		wp["tgun"] = 1
	if U.tw.has("twall"):
		wp["twall"] = 1
	if Store.upl("start") > 0 and si > 0 and not M.has("one_weapon") and not M.has("throw_only"):
		var cands := []
		for k in U.w:
			if k != w0 and Data.WP.has(k):
				cands.append(k)
		if cands.size() > 0:
			wp[cands[rng.randi() % cands.size()]] = 1
	if M.has("turrets"):
		wp["tgun"] = 2
		wp["tpost"] = 1
	pneed = _need()
	# later stages start with a few level-ups waiting (as in the HTML edition)
	for i in mini(4, si / 4):
		plv += 1
		pend += 1
	pneed = _need()
	boss_at = S.len * 0.4 if S.t == "b" else 1e9
	chest_t = float(M.get("chest_every", 0.0))
	_terrain()
	_build_wall_cells()
	for k in SHAPES:
		shape_cache[k] = PackedVector2Array(SHAPES[k])
	dmg_mul = (1.0 + 0.06 * Store.upl("dmg")) * float(M.get("dmg", 1.0))
	cam = Camera2D.new()
	cam.zoom = Vector2(1.3, 1.3)
	cam.limit_left = int(-AW / 2 - 60)
	cam.limit_right = int(AW / 2 + 60)
	cam.limit_top = int(-AH / 2 - 60)
	cam.limit_bottom = int(AH / 2 + 60)
	cam.position_smoothing_enabled = false
	add_child(cam)
	cam.make_current()
	var g := Ground.new()
	ground = g
	g.game = self
	g.z_index = -10
	add_child(g)
	elayer = EnemyLayer.new()
	elayer.game = self
	elayer.z_index = 1
	add_child(elayer)
	elayer.setup(shape_cache_src(), Color(isle.line))
	elayer.setup_orbs()
	over_node = Over.new()
	over_node.game = self
	over_node.z_index = 2
	add_child(over_node)
	if M.has("turrets"):
		_build_tw("tgun", px - 60, py - 40, true)
		_build_tw("tpost", px + 60, py - 40, true)

func shape_cache_src() -> Dictionary:
	var d := {}
	for k in SHAPES:
		d[k] = PackedVector2Array(SHAPES[k])
	return d

func _need() -> int:
	var base := 10.0 + plv * 9.0 + plv * plv * 1.5
	return int(round(base * Data.xp_mul(si) * (3.0 if lvl_got >= 4 else 1.0)))

# ---------- terrain ----------
func _terrain() -> void:
	# arena border is a wall; extra walls by terrain
	var ter: String = S.ter
	if ter == "water":
		for i in 9:
			water.append([rng.randf_range(-320, 320), rng.randf_range(-540, 540), rng.randf_range(50, 110), rng.randf_range(30, 60)])
	elif ter == "ruins":
		for i in 9:
			var x := rng.randf_range(-330, 300)
			var y := rng.randf_range(-560, 540)
			if absf(x - px) < 90 and absf(y - py) < 90:
				continue
			walls.append(Rect2(x, y, rng.randf_range(30, 90), rng.randf_range(20, 40)))
	elif ter == "narrow":
		walls.append(Rect2(-AW / 2, -AH / 2, AW / 2 - 170, AH))
		walls.append(Rect2(170, -AH / 2, AW / 2 - 170, AH))
	elif ter == "mines":
		for i in 22:
			var x := rng.randf_range(-350, 350)
			var y := rng.randf_range(-560, 560)
			if Vector2(x - px, y - py).length() < 120:
				continue
			mines.append([x, y, 1.0, 12.0 + S.i * 1.5])
	# a few low stones on every island give something to knock enemies into; two sit near the start
	if ter != "narrow":
		walls.append(Rect2(px - 150, py - 110, 52, 28))
		walls.append(Rect2(px + 100, py - 110, 52, 28))
		for i in 11:
			var x := rng.randf_range(-330, 300)
			var y := rng.randf_range(-560, 540)
			if Vector2(x - px, y - py).length() > 140:
				walls.append(Rect2(x, y, rng.randf_range(34, 60), rng.randf_range(22, 34)))

var _arena := Rect2()
var _arena_ok := false

func arena_rect() -> Rect2:
	if not _arena_ok:
		_arena = Rect2(-170, -AH / 2, 340, AH) if S.ter == "narrow" else Rect2(-AW / 2, -AH / 2, AW, AH)
		_arena_ok = true
	return _arena

# ---------- input ----------
func joy_begin(p: Vector2) -> void:
	joy_on = true
	joy_o = p
	joy_v = Vector2.ZERO

func joy_move(p: Vector2) -> void:
	if not joy_on:
		return
	var d := p - joy_o
	if d.length() > 70:
		joy_o = p - d.normalized() * 70
		d = p - joy_o
	joy_v = d / 70.0

func joy_end() -> void:
	if joy_on and wp.has("throw"):
		_throw()
	joy_on = false
	joy_v = Vector2.ZERO

# ---------- main loop ----------
var low_q := false
var slow_acc := 0.0

func _process(delta: float) -> void:
	if paused or over or bot:
		return
	# slow device: after ~2 s of frames over 22 ms, cut particles, numbers and enemy details
	if not low_q and (not perf_mode or "--autoq" in OS.get_cmdline_user_args()):
		slow_acc = maxf(0.0, slow_acc + (delta - 0.022))
		if slow_acc > 0.5:
			low_q = true
	# one simulation step per frame (variable dt, capped) so a slow frame never triggers extra work
	step(minf(delta, 1.0 / 30.0))
	snap_t += delta
	if snap_t > 4.0:
		snap_t = 0.0
		snapshot()
	_cam_update(delta)
	redraw()

func redraw() -> void:
	queue_redraw()
	if over_node:
		over_node.queue_redraw()
	if elayer and not skip_en_draw:
		var td := Time.get_ticks_usec()
		elayer.refresh()
		elayer.refresh_orbs()
		if perf_mode:
			prof["mm"] = prof.get("mm", 0) + Time.get_ticks_usec() - td

func _cam_update(delta: float) -> void:
	shake = maxf(0.0, shake - delta * 2.2)
	var s := shake * shake * 14.0
	cam.offset = Vector2(randf_range(-s, s), randf_range(-s, s))
	# during a boss arrival or death the camera leans toward the boss
	var focus := Vector2(px, py)
	if not dying.is_empty():
		focus = focus.lerp(Vector2(dying[0].x, dying[0].y), 0.6)
	elif boss != null and boss.land > 0:
		focus = focus.lerp(Vector2(boss.x, boss.y), 0.5)
	cam_focus = cam_focus.lerp(focus, minf(1.0, delta * 5.0)) if cam_focus != Vector2.INF else focus
	cam.position = cam_focus
	zoom_kick = maxf(0.0, zoom_kick - delta * 1.6)
	var zk := 1.0 + 0.12 * zoom_kick * zoom_kick
	cam.zoom = Vector2(1.3, 1.3) * zk

func step(dt: float) -> void:
	if over:
		return
	if hitstop > 0:
		hitstop -= dt
		return
	if slowmo > 0:
		slowmo -= dt
		dt *= 0.35
	t += dt
	flash = maxf(0.0, flash - dt * 2.5)
	call_t = maxf(0.0, call_t - dt)
	if perf_mode:
		var t0 := Time.get_ticks_usec()
		_player(dt); _spawn(dt)
		var t1 := Time.get_ticks_usec()
		_enemies(dt)
		var t2 := Time.get_ticks_usec()
		_weapons(dt)
		var t3 := Time.get_ticks_usec()
		_projectiles(dt); _turrets(dt)
		var t4 := Time.get_ticks_usec()
		_pickups(dt); _warns(dt); _fx(dt); _ult_tick(dt)
		var t5 := Time.get_ticks_usec()
		prof["player"] = prof.get("player", 0) + t1 - t0
		prof["enemies"] = prof.get("enemies", 0) + t2 - t1
		prof["weapons"] = prof.get("weapons", 0) + t3 - t2
		prof["proj"] = prof.get("proj", 0) + t4 - t3
		prof["pick_fx"] = prof.get("pick_fx", 0) + t5 - t4
		prof["n"] = prof.get("n", 0) + 1
	else:
		_player(dt)
		_spawn(dt)
		_enemies(dt)
		_weapons(dt)
		_projectiles(dt)
		_turrets(dt)
		_pickups(dt)
		_warns(dt)
		_fx(dt)
		_ult_tick(dt)
	if php <= 0:
		if rev > 0:
			rev -= 1
			php = pmax * 0.25
			pinv = 2.0
			_ring(px, py, 10, 300, 0.7, Color(1, 1, 1, 0.8), 6)
			_knock_all(260, 600)
			callout(tr("T_REVIVE"))
		else:
			_end(false)
			return
	minhp = minf(minhp, php / pmax)
	# the last ten seconds: banner, red frame, the surge
	if S.len - t <= 10.0 and not tip_shown.has("last10") and not over:
		tip_shown["last10"] = true
		show_banner(tr("T_LAST10"), Data.label(si), Color(0.85, 0.3, 0.25), 1.4)
		frame_glow = 1.0
		frame_c = Color(0.85, 0.3, 0.25)
		Sfx.play("warn", 1.3, -4.0)
	if si <= 1 and wall_hits == 0 and t > 10.0 and not tip_shown.has("wall_hint"):
		tip_shown["wall_hint"] = true
		callout(tr("T_WALL_HINT"), 3.2)
	if S.t == "b" and boss_dead and dying.is_empty() and t > boss_at + 2.0:
		boss_end_wait += dt
		if boss_end_wait > 1.6:
			_end(true)
	elif t >= S.len:
		_end(true)

# ---------- mid-stage snapshot (resume after a force-quit) ----------
const RUN_PATH := "user://run.cfg"
var snap_t := 0.0

func snapshot() -> void:
	if over or bot or perf_mode:
		return
	var c := ConfigFile.new()
	c.set_value("r", "si", si)
	c.set_value("r", "hero", ch.id)
	for k in ["t", "php", "pmax", "plv", "pxp", "pneed", "scrap", "reroll", "ult", "kills", "wall_hits", "jack", "lvl_got", "px", "py", "rev", "elite_t", "wave_t", "chest_t", "ev_kind", "ev_at", "ev_t", "boss_at", "boss_dead"]:
		c.set_value("r", k, get(k))
	c.set_value("r", "wp", wp)
	var E := []
	for e in en:
		if e.dead or e.boss:
			continue
		E.append([e.kind, e.x, e.y, e.hp, e.mhp, e.elite])
	c.set_value("r", "en", E)
	if boss != null and not boss.dead:
		c.set_value("r", "boss_hp", boss.hp)
		c.set_value("r", "boss_xy", [boss.x, boss.y])
	var T := []
	for tw in tws:
		if not tw.dead:
			T.append([tw.k, tw.x, tw.y, tw.hp, tw.ax, tw.ay])
	c.set_value("r", "tw", T)
	c.set_value("z", "end", "ok")
	if c.save(RUN_PATH + ".tmp") == OK:
		var d := DirAccess.open("user://")
		if d:
			d.rename(RUN_PATH + ".tmp", RUN_PATH)

static func clear_snapshot() -> void:
	if FileAccess.file_exists(RUN_PATH):
		DirAccess.remove_absolute(RUN_PATH)

static func read_snapshot() -> ConfigFile:
	var c := ConfigFile.new()
	if not FileAccess.file_exists(RUN_PATH) or c.load(RUN_PATH) != OK or c.get_value("z", "end", "") != "ok":
		return null
	var si0 = c.get_value("r", "si", -1)
	if not (si0 is int) or si0 < 0 or si0 >= Data.stage_count():
		return null
	return c

## Call right after setup() with the same stage and hero.
func restore(c: ConfigFile) -> void:
	for k in ["t", "php", "pmax", "plv", "pxp", "pneed", "scrap", "reroll", "ult", "kills", "wall_hits", "jack", "lvl_got", "px", "py", "rev", "elite_t", "wave_t", "chest_t", "ev_kind", "ev_at", "ev_t", "boss_at", "boss_dead"]:
		if c.has_section_key("r", k):
			set(k, c.get_value("r", k))
	var w = c.get_value("r", "wp", {})
	if w is Dictionary and not w.is_empty():
		wp = w
	pend = 0
	tip_shown["move_fire"] = true
	for row in c.get_value("r", "en", []):
		if row is Array and row.size() >= 6 and Data.EN.has(row[0]):
			var e := _spawn_at(row[0], row[1], row[2])
			if row[5]:
				_make_elite(e)
			e.hp = row[3]
			e.mhp = row[4]
	for row in c.get_value("r", "tw", []):
		if row is Array and row.size() >= 6:
			pdirx = row[5]
			pdiry = -row[4]
			_build_tw(row[0], row[1], row[2], true)
			tws[-1].hp = row[3]
	if c.has_section_key("r", "boss_hp") and not boss_dead:
		_spawn_boss()
		var xy = c.get_value("r", "boss_xy", [boss.x, boss.y])
		boss.x = xy[0]
		boss.y = xy[1]
		boss.land = 0.0
		boss.hp = c.get_value("r", "boss_hp", boss.mhp)
		warns = warns.filter(func(x): return x.k != "land")
		dark = 0.0
		banner_t = 0.0
	elif t >= boss_at:
		boss_dead = true
	callout(tr("T_RESUMED"))

func _end(win: bool) -> void:
	clear_snapshot()
	if over:
		return
	over = true
	var info := {win = win, boss = boss_dead, t = t, kills = kills, lv = plv, wall = wall_hits, si = si, minhp = minhp, jack = jack, dmg = dmg_by}
	ended.emit(win, info)

func callout(s: String, dur := 1.4) -> void:
	call_text = s
	call_t = dur

# ---------- player ----------
func _player(dt: float) -> void:
	var v := joy_v
	if not bot and not joy_on:
		v = Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
	if bot or movie_bot:
		v = _bot_dir()
	var spd := 128.0 * (1.0 + 0.05 * Store.upl("spd")) * (1.0 + 0.09 * lv("boots")) * float(M.get("spd", 1.0))
	for w in water:
		if _in_ell(px, py, w):
			spd *= 0.6
			break
	if pslow > 0:
		pslow -= dt
		spd *= 0.6
	pmoving = v.length() > 0.15
	_hero_trail(dt)
	if pmoving:
		pdirx = v.normalized().x
		pdiry = v.normalized().y
		moved_t += dt
		still_t = 0.0
	else:
		still_t += dt
	var nx := px + v.x * spd * dt
	var ny := py + v.y * spd * dt
	if pull_t > 0:
		pull_t -= dt
		var d := Vector2(pull_x - px, pull_y - py)
		if d.length() > 30:
			var pv := d.normalized() * 95.0 * dt
			nx += pv.x
			ny += pv.y
	var p := _collide_circle(nx, ny, pr)
	px = p.x
	py = p.y
	pinv = maxf(0.0, pinv - dt)
	if lv("repair") > 0 and not M.has("noheal"):
		regen_t += dt
		if regen_t > 1.0:
			regen_t = 0.0
			heal(0.6 * lv("repair"))
	for m in mines:
		if m[2] <= 0 and Vector2(m[0] - px, m[1] - py).length() < 26:
			hurt(m[3])
			_boom(m[0], m[1], 40, 0, Color(isle.acc))
			m[2] = 99.0
	for m in mines:
		if m[2] > 0 and m[2] < 50:
			m[2] -= dt
	mines = mines.filter(func(m): return m[2] < 50)
	if throw_cd > 0:
		throw_cd -= dt
	if wp.has("throw") and bot:
		bot_throw -= dt
		if bot_throw <= 0:
			bot_throw = 0.55
			var e := _nearest(px, py, 400)
			if e:
				var d := Vector2(e.x - px, e.y - py).normalized()
				pdirx = d.x
				pdiry = d.y
			_throw()
	if chest_t > 0:
		chest_t -= dt
		if chest_t <= 0:
			chest_t = float(M.chest_every)
			var a := rng.randf() * TAU
			_drop(px + cos(a) * 90, py + sin(a) * 90, 3, 1)

## Each hero leaves its own mark while moving, so fifteen heroes read apart at a glance.
func _hero_trail(dt: float) -> void:
	trail_t -= dt
	if ch.id == "rin":
		if trail_t <= 0 and pmoving:
			ghost.append(Vector2(px, py))
			if ghost.size() > 3:
				ghost.pop_front()
		elif not pmoving and ghost.size() > 0 and trail_t <= 0:
			ghost.pop_front()
	if trail_t > 0 or not pmoving or low_q:
		return
	trail_t = 0.09
	var c: Color = ch.col
	var back := Vector2(px - pdirx * pr, py - pdiry * pr + pr * 0.8)
	match ch.id:
		"romi", "tae", "mujin":
			_part(back.x, back.y, -pdirx * 20, -10, 0.4, 3, Color(isle.mk2), 1)
			if ch.id == "tae":
				_decal(back.x, back.y, 6, 3, 1.5, Color(isle.ink), 0)
		"aida":
			_part(back.x, back.y, 0, 10, 0.5, 2.5, Color(0.85, 0.3, 0.27), 0)
		"finn":
			_part(back.x, back.y, 0, 0, 0.8, 2.5, Color(0.75, 0.88, 1.0), 0)
		"sun", "juno":
			_line(Vector2(px - pdirx * 8, py - pdiry * 8), Vector2(px - pdirx * 30, py - pdiry * 30), 0.2, Color(c, 0.7), 1.5)
		"bora":
			_part(back.x, back.y, -pdirx * 30, 10, 0.4, 2.5, Color(isle.mk2).lightened(0.2), 1)
		"kit":
			_part(back.x, back.y, 0, -30, 0.5, 2.5, Color(0.94, 0.82, 0.44), 1)
		"hana":
			_part(back.x, back.y - 10, 0, -50, 0.5, 2.5, Color(1.0, 0.55, 0.25), 0)
		"ollie":
			_part(back.x, back.y, -pdirx * 20, -20, 0.6, 2.5, Color(0.18, 0.48, 1.0), 1)
		"mira":
			_ring(px, py, pr + 18, pr + 4, 0.3, Color(c, 0.5), 1.5)
		"dodam":
			_part(back.x, back.y, 0, -20, 0.4, 2.0, Color(1.0, 0.54, 0.29), 0)
		"seo":
			pass

func _in_ell(x: float, y: float, w: Array) -> bool:
	var dx: float = (x - w[0]) / w[2]
	var dy: float = (y - w[1]) / w[3]
	return dx * dx + dy * dy < 1.0

func _collide_circle(x: float, y: float, r: float) -> Vector2:
	var A := arena_rect()
	x = clampf(x, A.position.x + r, A.end.x - r)
	y = clampf(y, A.position.y + r, A.end.y - r)
	for w in walls:
		var R: Rect2 = w
		if S.ter == "narrow" and (R.size.y >= AH):
			continue
		var cx := clampf(x, R.position.x, R.end.x)
		var cy := clampf(y, R.position.y, R.end.y)
		var d := Vector2(x - cx, y - cy)
		var l := d.length()
		if l < r:
			if l < 0.01:
				d = Vector2(0, -1)
				l = 0.0
			var n := d.normalized()
			x = cx + n.x * r
			y = cy + n.y * r
	for tw in tws:
		if tw.k == "twall" and not tw.dead:
			var a := Vector2(tw.x - tw.ax * tw.len / 2, tw.y - tw.ay * tw.len / 2)
			var b := Vector2(tw.x + tw.ax * tw.len / 2, tw.y + tw.ay * tw.len / 2)
			var q := Geometry2D.get_closest_point_to_segment(Vector2(x, y), a, b)
			var d := Vector2(x, y) - q
			if d.length() < r + 5 and d.length() > 0.01:
				var p := q + d.normalized() * (r + 5)
				x = p.x
				y = p.y
	return Vector2(x, y)

func hurt(d: float) -> void:
	if pinv > 0 or over or perf_mode:
		return
	if M.has("dodge") and rng.randf() < float(M.dodge):
		_text(px, py - 30, tr("T_DODGE"), Color(isle.line), 14)
		pinv = 0.3
		return
	d *= 1.0 - 0.04 * lv("armor")
	php -= d
	pinv = 0.5
	flash = 0.35
	flash_c = Color(0.85, 0.25, 0.2)
	shake = minf(1.0, shake + 0.25)
	Sfx.play("hurt")
	Store.buzz(40)
	_burst(px, py, 6, 120, Color(isle.line), 0.4, 2.5, 1)

func heal(a: float) -> void:
	if M.has("noheal"):
		return
	php = minf(pmax, php + a)

func lv(k: String) -> int:
	return int(wp.get(k, 0))

# ---------- spawning ----------
func _horde() -> float:
	return float(M.get("horde", 1.0))

func _spawn(dt: float) -> void:
	if perf_mode:
		return
	wave_t += dt
	# 30 s wave: build (0-14), surge (14-22), breather (22-30)
	var ph := fmod(wave_t, 30.0)
	var wave_m := 1.0 if ph < 14 else (1.7 if ph < 22 else 0.45)
	if si < 2:
		wave_m = 1.0
	var r := Data.rate(si) * (1.0 + t / maxf(30.0, S.len) * 1.2) * wave_m * _horde()
	if boss != null and not boss_dead:
		r *= 0.8
	spawn_acc += r * dt * 3.2
	var capn := int(Data.cap(si) * _horde())
	while spawn_acc >= 1.0:
		spawn_acc -= 1.0
		if en.size() >= capn:
			break
		var k := _pick_kind()
		if k == "line" and rng.randf() < 0.5:
			_spawn_line()
		elif k == "ringer" and rng.randf() < 0.3 and t > 15:
			_spawn_ring()
		else:
			var p := _edge_pos()
			_spawn_at(k, p.x, p.y)
	if S.t == "e" and t > elite_t:
		elite_t = t + 12.0
		var p := _edge_pos()
		var e := _spawn_at(_pick_kind(), p.x, p.y)
		_make_elite(e)
	if t >= boss_at and boss == null:
		_spawn_boss()
	_events(dt)

var ev_kind := ""
var ev_at := -1.0
var ev_t := 0.0
var strike_acc := 0.0
var tide_done := false
var boss_end_wait := 0.0
var cam_focus := Vector2.INF
var zoom_kick := 0.0
var wall_bot := false
var wall_combo := 0
var wall_last := -9.0
var ghost: Array = []
var trail_t := 0.0
var fog := 0.0
var bounty: En = null

func _events(dt: float) -> void:
	if ev_at < 0:
		var ks: Array = U.ev.keys()
		if ks.is_empty() or S.t == "b":
			ev_at = 1e9
			return
		ev_kind = ks[rng.randi() % ks.size()]
		ev_at = S.len * rng.randf_range(0.3, 0.6)
		for a in OS.get_cmdline_user_args():
			if a.begins_with("--ev="):
				ev_kind = a.substr(5)
				ev_at = 2.0
	if ev_t == 0.0 and t >= ev_at:
		ev_t = 0.001
		callout(tr("EV_" + ev_kind))
		Sfx.play("warn", 1.4, -6.0)
		match ev_kind:
			"supply":
				var a := rng.randf() * TAU
				var x := clampf(px + cos(a) * 140, arena_rect().position.x + 40, arena_rect().end.x - 40)
				var y := clampf(py + sin(a) * 140, arena_rect().position.y + 40, arena_rect().end.y - 40)
				warns.append({k = "supply", x = x, y = y, r = 34.0, t = 2.0, mx = 2.0, dmg = 0.0})
			"fog":
				fog = 0.01
			"tide":
				water0 = water.duplicate(true)
				if water.is_empty():
					for i in 5:
						var a := rng.randf() * TAU
						water.append([px + cos(a) * 160, py + sin(a) * 200, 60.0, 34.0])
				for w in water:
					w[2] *= 1.6
					w[3] *= 1.6
				ground.queue_redraw()
			"strike":
				pass
			"cage":
				var gap := rng.randi() % 18
				var A := arena_rect().grow(-30)
				for i in 18:
					if i == gap or i == (gap + 1) % 18:
						continue
					var a := TAU * i / 18.0
					var cx := clampf(px + cos(a) * 200, A.position.x, A.end.x)
					var cy := clampf(py + sin(a) * 200, A.position.y, A.end.y)
					var R := Rect2(cx - 22, cy - 14, 44, 28)
					walls.append(R)
					cage_walls.append(R)
					_ring(cx, cy, 4, 30, 0.3, Color(isle.mk2), 3)
				_text(px + cos(TAU * (gap + 0.5) / 18.0) * 200, py + sin(TAU * (gap + 0.5) / 18.0) * 200, tr("T_GAP"), Color(isle.acc), 16)
				_build_wall_cells()
				ground.queue_redraw()
				shake = 0.5
				Sfx.play("wall", 0.6)
			"bounty":
				var p := _edge_pos()
				bounty = _spawn_at("giant" if U.e.has("giant") else "shield", p.x, p.y)
				_make_elite(bounty)
				bounty.hp *= 1.5
				bounty.mhp = bounty.hp
	if ev_t > 0:
		ev_t += dt
		if ev_kind == "fog":
			fog = clampf(minf(ev_t / 2.0, (16.0 - ev_t) / 2.0), 0.0, 1.0)
		if ev_kind == "strike" and ev_t < 6.0:
			strike_acc -= dt
			if strike_acc <= 0:
				strike_acc = 0.8
				warns.append({k = "strike", x = px + rng.randf_range(-90, 90), y = py + rng.randf_range(-90, 90), r = 58.0, t = 1.1, mx = 1.1, dmg = 6.0 + si * 0.3})
		if ev_kind == "tide" and ev_t > 16.0 and not tide_done:
			tide_done = true
			water = water0.duplicate(true)
			ground.queue_redraw()
		if ev_kind == "cage" and ev_t > 14.0 and not cage_walls.is_empty():
			for R in cage_walls:
				_burst(R.get_center().x, R.get_center().y, 6, 140, Color(isle.mk2), 0.5, 3, 1)
			walls = walls.filter(func(w): return not cage_walls.has(w))
			cage_walls = []
			_build_wall_cells()
			ground.queue_redraw()
		if ev_kind == "bounty" and bounty != null and bounty.dead:
			bounty = null
			scrap += 20
			for i in 6:
				_drop(px + rng.randf_range(-40, 40), py + rng.randf_range(-40, 40), 0, 4)
			callout(tr("EV_bounty_done"))

func _pick_kind() -> String:
	var mix: Array = Data.MIX[S.i]
	var tot := 0.0
	var opts := []
	for m in mix:
		if U.e.has(m[0]) and t >= m[1] * (0.5 if Data.STAGES[si].t != "n" else 1.0):
			opts.append(m)
			tot += m[2]
	if opts.is_empty():
		return "walker"
	var x := rng.randf() * tot
	for m in opts:
		x -= m[2]
		if x <= 0:
			return m[0]
	return opts[0][0]

func _edge_pos() -> Vector2:
	# just outside the visible area around the player, inside the arena
	var A := arena_rect()
	for i in 8:
		var a := rng.randf() * TAU
		var d := rng.randf_range(330, 430)
		var x := px + cos(a) * d * 0.75
		var y := py + sin(a) * d
		if A.grow(-20).has_point(Vector2(x, y)):
			return Vector2(x, y)
	return Vector2(clampf(px + rng.randf_range(-300, 300), A.position.x + 20, A.end.x - 20), A.position.y + 20 if py > 0 else A.end.y - 20)

func _spawn_at(k: String, x: float, y: float) -> En:
	var d: Dictionary = Data.EN[k]
	var e := En.new()
	e.kind = k
	e.x = x
	e.y = y
	e.r = d.r
	var sc := Data.scale(si)
	e.hp = d.hp * sc
	e.mhp = e.hp
	e.sp = d.sp * (1.0 + 0.04 * minf(sc, 4.0)) * rng.randf_range(0.9, 1.1)
	e.dmg = d.dmg * (0.85 + 0.15 * sc) * Data._dm * Data.ISLE_DMG[S.i]
	e.xp = d.xp
	e.b = d.b
	e.sh = d.sh
	e.fly = d.has("fly")
	e.st_t = rng.randf_range(1.0, 3.0)
	en.append(e)
	return e

func _make_elite(e: En) -> void:
	e.elite = true
	e.hp *= 6.0
	e.mhp = e.hp
	e.r *= 1.35
	e.dmg *= 1.3
	e.xp *= 4

func _spawn_line() -> void:
	var A := arena_rect()
	var horiz := rng.randf() < 0.5
	var dir := 1.0 if rng.randf() < 0.5 else -1.0
	for i in 6:
		var e: En
		if horiz:
			e = _spawn_at("line", px - dir * 360, py - 75 + i * 30)
			e.ax = dir
			e.ay = 0
		else:
			e = _spawn_at("line", px - 75 + i * 30, py - dir * 420)
			e.ax = 0
			e.ay = dir
		e.x = clampf(e.x, A.position.x + 10, A.end.x - 10)
		e.y = clampf(e.y, A.position.y + 10, A.end.y - 10)

func _spawn_ring() -> void:
	var gap := rng.randf() * TAU
	var n := 16
	for i in n:
		var a := gap + 0.5 + (TAU - 1.0) * i / float(n - 1)
		_spawn_at("ringer", px + cos(a) * 260, py + sin(a) * 260)
	_text(px + cos(gap) * 120, py + sin(gap) * 120, tr("T_GAP"), Color(isle.acc), 14)

func _spawn_boss() -> void:
	var bi: int = isle.boss
	var B: Dictionary = Data.BOSSES[bi]
	var e := En.new()
	e.kind = "boss"
	e.boss = true
	e.bid = bi
	e.r = B.r
	var bm := 1.6 if si > 3 else 1.2
	e.hp = B.hp * bm
	e.mhp = e.hp
	e.sp = B.sp
	e.dmg = B.dmg * bm
	e.xp = 60 + bi * 10
	e.b = "boss"
	e.sh = 10 + bi
	var A := arena_rect().grow(-140)
	e.x = clampf(px + rng.randf_range(-120, 120), A.position.x, A.end.x)
	e.y = clampf(py - 180, A.position.y, A.end.y)
	e.land = 1.6
	e.st_t = 3.0
	boss = e
	en.append(e)
	warns.append({k = "land", x = e.x, y = e.y, r = e.r * 2.2, t = 1.6, mx = 1.6, dmg = e.dmg})
	Sfx.play("warn")
	dark = 0.7
	frame_glow = 1.0
	frame_c = Color(0.85, 0.3, 0.25)
	show_banner(tr("BOSS_" + B.id), tr("ISLE_" + isle.id), Color(isle.acc), 2.2)
	Store.buzz(80)

# ---------- enemies ----------
func _grid_build() -> void:
	grid.clear()
	for e in en:
		e.guard_near = false
		var k := int(floor(e.x / 48.0)) * 4099 + int(floor(e.y / 48.0))
		if grid.has(k):
			grid[k].append(e)
		else:
			grid[k] = [e]

func near(x: float, y: float, rad: float) -> Array:
	var out := []
	var c0 := int(floor((x - rad) / 48.0))
	var c1 := int(floor((x + rad) / 48.0))
	var r0 := int(floor((y - rad) / 48.0))
	var r1 := int(floor((y + rad) / 48.0))
	for cx in range(c0, c1 + 1):
		for cy in range(r0, r1 + 1):
			var k := cx * 4099 + cy
			if grid.has(k):
				out.append_array(grid[k])
	return out

func _enemies(dt: float) -> void:
	var q0 := Time.get_ticks_usec()
	_grid_build()
	if perf_mode:
		prof["e_grid"] = prof.get("e_grid", 0) + Time.get_ticks_usec() - q0
	var A := arena_rect()
	var wall_m := float(M.get("wall", 1.0))
	var chill_m := 1.0 - float(M.get("chill", 0.0))
	var dt0 := dt
	var idx := 0
	far_flip = 1 - far_flip
	var flip := far_flip
	for e in en:
		idx += 1
		if e.dead:
			continue
		# enemies far off screen think every other frame at double step
		dt = dt0
		if not e.boss:
			var fx0 := absf(px - e.x)
			var fy0 := absf(py - e.y)
			if fx0 > 300.0 or fy0 > 480.0:
				if (idx & 1) == flip:
					continue
				dt = dt0 * 2.0
		e.t += dt
		e.flash = maxf(0.0, e.flash - dt * 6.0)
		if e.land > 0:
			e.land -= dt
			# the ground rumbles harder as it falls
			shake = maxf(shake, 0.25 + 0.35 * (1.0 - e.land / 1.6))
			if int(e.land * 10) != int((e.land + dt) * 10):
				_ring(e.x, e.y, e.r * 2.4, e.r * 0.6, 0.3, Color(0.85, 0.3, 0.25, 0.6), 2)
			if e.land <= 0:
				_boss_land(e)
			continue
		var spd := e.sp
		if e.slow > 0:
			e.slow -= dt
			spd *= 0.5
		spd *= chill_m
		if e.buff > 0:
			e.buff -= dt
			spd *= 1.3
		for w in water:
			if not e.fly and _in_ell(e.x, e.y, w):
				spd *= 0.6
				break
		if e.mark > 0:
			e.mark -= dt
			if e.mark <= 0:
				_mark_boom(e)
		var dx := px - e.x
		var dy := py - e.y
		var dist := sqrt(dx * dx + dy * dy) + 0.001
		var mx := dx / dist
		var my := dy / dist
		e.face = signf(dx) if absf(dx) > 2 else e.face
		if e.stun > 0:
			e.stun -= dt
			spd = 0.0
		elif e.b != "walk":
			match e.b:
				"swarm":
					var tg := 0.9 if dist > 120 else 0.4
					var sx := mx * (1.0 - tg) - my * tg
					var sy := my * (1.0 - tg) + mx * tg
					mx = sx
					my = sy
				"bomb":
					if e.st == 0 and dist < 46:
						e.st = 1
						e.st_t = 0.8
					if e.st == 1:
						spd = 0.0
						e.st_t -= dt
						if e.st_t <= 0:
							_bomb_blast(e)
							continue
				"shoot":
					if dist < 210:
						spd = 0.0
						e.st_t -= dt
						if e.st_t <= 0:
							e.st_t = 2.4
							_enemy_shot(e.x, e.y, mx, my, e.dmg)
				"dash":
					e.st_t -= dt
					if e.st == 0 and e.st_t <= 0 and dist < 340:
						e.st = 1
						e.st_t = 0.8
						e.ax = mx
						e.ay = my
						warns.append({k = "line", x = e.x, y = e.y, ax = mx, ay = my, l = 300.0, w = e.r * 1.6, t = 0.8, mx = 0.8, dmg = 0.0, owner = e})
					elif e.st == 1:
						spd = 0.0
						if e.st_t <= 0:
							e.st = 2
							e.st_t = 0.5
					elif e.st == 2:
						mx = e.ax
						my = e.ay
						spd = 430.0
						if e.st_t <= 0:
							e.st = 0
							e.st_t = rng.randf_range(3.0, 4.5)
				"eng":
					var tw := _nearest_tw(e.x, e.y)
					if tw:
						var d := Vector2(tw.x - e.x, tw.y - e.y)
						if d.length() < e.r + 14:
							spd = 0.0
							tw.hp -= e.dmg * dt * 2.0
						else:
							mx = d.normalized().x
							my = d.normalized().y
				"line":
					mx = e.ax
					my = e.ay
					if not A.grow(30).has_point(Vector2(e.x, e.y)):
						e.dead = true
						continue
				"ringer":
					spd *= 0.75
				"cmd":
					if dist < 170:
						mx = -mx * 0.5
						my = -my * 0.5
					for o in near(e.x, e.y, 110):
						if o != e:
							o.buff = 0.3
				"guard":
					for o in near(e.x, e.y, 70):
						if o != e:
							o.guard_near = true
				"trap":
					e.st_t -= dt
					if e.st_t <= 0:
						e.st_t = 5.0
						mines.append([e.x, e.y, 1.0, e.dmg])
				"blink":
					e.st_t -= dt
					if e.st == 0 and e.st_t <= 0:
						e.st = 1
						e.st_t = 0.6
					elif e.st == 1:
						spd = 0.0
						if e.st_t <= 0:
							var a := rng.randf() * TAU
							_burst(e.x, e.y, 5, 80, Color(isle.line), 0.3, 2, 0)
							e.x = px + cos(a) * rng.randf_range(70, 100)
							e.y = py + sin(a) * rng.randf_range(70, 100)
							e.st = 0
							e.st_t = rng.randf_range(3.0, 4.5)
				"refl":
					e.st_t -= dt
					if e.st_t <= 0:
						e.st = 1 - e.st
						e.st_t = 2.0
				"boss":
					_boss_ai(e, dt, dist, mx, my)
					if e.st == 3:
						mx = e.ax
						my = e.ay
						spd = 380.0
					elif e.st != 0:
						spd *= 0.3
		# knockback and wall hits (the heart of the push playstyle)
		var ks := sqrt(e.kx * e.kx + e.ky * e.ky)
		var nx := e.x + mx * spd * dt + e.kx * dt
		var ny := e.y + my * spd * dt + e.ky * dt
		if ks > 1.0:
			var dec := exp(-3.5 * dt)
			e.kx *= dec
			e.ky *= dec
		var hit_wall := false
		if (not e.fly or ks > 150) and (ks > 1.0 or _near_wall(nx, ny, e.r)):
			var p := _collide_circle(nx, ny, e.r)
			if absf(p.x - nx) > 0.5 or absf(p.y - ny) > 0.5:
				hit_wall = true
			nx = p.x
			ny = p.y
		else:
			nx = clampf(nx, A.position.x, A.end.x)
			ny = clampf(ny, A.position.y, A.end.y)
		if hit_wall and ks > 110.0:
			_wall_hit(e, nx, ny, ks, wall_m)
		# bowling: fast flying enemies hit others
		if ks > 220.0:
			for o in near(nx, ny, e.r + 16):
				if o != e and not o.dead and not o.boss:
					var od := Vector2(o.x - nx, o.y - ny)
					if od.length() < e.r + o.r:
						o.kx += e.kx * 0.55
						o.ky += e.ky * 0.55
						damage(o, (3.0 + ks * 0.015) * wall_m * dmg_mul, "wall", 0.0, 0.0)
						e.kx *= 0.6
						e.ky *= 0.6
		e.x = nx
		e.y = ny
		# contact with player
		if dist < e.r + pr and e.land <= 0:
			hurt(e.dmg * (1.3 if e.buff > 0 else 1.0))
			if M.has("big"):
				# the giant shoves what touches him
				e.kx -= mx * 260.0
				e.ky -= my * 260.0
				damage(e, 4.0 * dmg_mul, "body", 0.0, 0.0)
	var q1 := Time.get_ticks_usec()
	if perf_mode:
		prof["e_main"] = prof.get("e_main", 0) + q1 - q0
	# separation: neighbours from the grid cells directly, half the crowd per frame
	sep_flip = (sep_flip + 1) % 3
	var sidx := 0
	for e in en:
		sidx += 1
		if e.dead or e.boss or (sidx % 3) != sep_flip:
			continue
		var cx0 := int(floor(e.x / 48.0))
		var cy0 := int(floor(e.y / 48.0))
		for cx in range(cx0 - 1, cx0 + 2):
			for cy in range(cy0 - 1, cy0 + 2):
				var cell = grid.get(cx * 4099 + cy)
				if cell == null:
					continue
				for o in cell:
					if o == e:
						continue
					var dx: float = e.x - o.x
					var dy: float = e.y - o.y
					var rr: float = e.r + o.r
					var d2 := dx * dx + dy * dy
					if d2 < rr * rr and d2 > 0.01:
						var d := sqrt(d2)
						var push := (rr - d) * 0.6 / d
						e.x += dx * push
						e.y += dy * push
	if perf_mode:
		prof["e_sep"] = prof.get("e_sep", 0) + Time.get_ticks_usec() - q1
	en = en.filter(func(e): return not e.dead)

var wall_cells := {}

func _build_wall_cells() -> void:
	wall_cells.clear()
	var A := arena_rect()
	for w in walls:
		var R: Rect2 = w
		if R.size.y >= AH:
			continue
		_mark_cells(R.grow(28))
	for tw in tws:
		if tw.k == "twall" and not tw.dead:
			_mark_cells(Rect2(tw.x - tw.len / 2 - 28, tw.y - tw.len / 2 - 28, tw.len + 56, tw.len + 56))

func _mark_cells(R: Rect2) -> void:
	for cx in range(int(floor(R.position.x / 48.0)), int(floor(R.end.x / 48.0)) + 1):
		for cy in range(int(floor(R.position.y / 48.0)), int(floor(R.end.y / 48.0)) + 1):
			wall_cells[cx * 4099 + cy] = true

func _near_wall(x: float, y: float, r: float) -> bool:
	var A := arena_rect()
	if x - r < A.position.x + 2 or x + r > A.end.x - 2 or y - r < A.position.y + 2 or y + r > A.end.y - 2:
		return true
	return wall_cells.has(int(floor(x / 48.0)) * 4099 + int(floor(y / 48.0)))

## A bot slamming into stone: the core hit of the game. Scales with the stage so it stays worth it late,
## takes a share of the bot's health, shakes its neighbours, feeds the ultimate and chains into a combo.
func _wall_hit(e: En, x: float, y: float, ks: float, wall_m: float) -> void:
	var sc := 0.6 + 0.4 * Data.scale(si)
	var wd := (8.0 + ks * 0.05) * sc * wall_m * dmg_mul
	if e.boss:
		wd *= 2.0
	else:
		wd += e.mhp * 0.12 * wall_m
	damage(e, wd, "wall", 0.0, 0.0)
	wall_hits += 1
	wall_combo = wall_combo + 1 if t - wall_last < 1.5 else 1
	wall_last = t
	ult = minf(1.0, ult + 0.012)
	e.kx *= -0.3
	e.ky *= -0.3
	e.stun = maxf(e.stun, 0.6)
	# shock: neighbours of the impact get hurt and stagger
	for o in near(x, y, 40):
		if o != e and not o.dead and Vector2(o.x - x, o.y - y).length() < 40 + o.r:
			damage(o, wd * 0.45, "wall", 0.0, 0.0)
			o.stun = maxf(o.stun, 0.3)
	var big := ks > 300.0
	_ring(x, y, 4, 30 + ks * 0.06, 0.32, Color(isle.acc), 4 if big else 3)
	_rays(x, y, 8, e.r * 0.6, e.r + 30 + ks * 0.04, 0.25, Color(1, 1, 1, 0.95), 5 if big else 3)
	_burst(x, y, 8, 180, Color(isle.mk2), 0.45, 3, 1)
	_decal(x, y, 16 + ks * 0.02, 8, 5.0, Color(isle.ink), 1)
	# the knock rises a little with each hit in a combo
	Sfx.play("wall", 0.92 + minf(0.35, wall_combo * 0.05) + randf() * 0.06, 0.0 if big else -3.0)
	shake = minf(1.0, shake + (0.16 if big else 0.08))
	if big:
		hitstop = maxf(hitstop, 0.03)
		Store.buzz(12)
	if wall_hits == 1:
		if call_text == tr("T_WALL_HINT"):
			call_t = 0.0
		if not Store.seen_tips.has("first_wall") and not bot:
			Store.seen_tips["first_wall"] = true
			big_moment(x, y, Color(isle.acc), 0.55)
			show_banner(tr("T_WALL_SHORT"), tr("T_WALLHIT_SUB"), Color(isle.acc), 1.6)
		else:
			callout(tr("T_WALLHIT"))
	_text(x, y - 16, str(int(wd)) + "!", Color(isle.acc), 18 if big else 15)
	if wall_combo >= 3:
		_text(px, py - 46, "x%d" % wall_combo, Color(isle.acc), 16 + mini(12, wall_combo))
	if rng.randf() < 0.3:
		_drop(x, y, 0, 2)

func _nearest_tw(x: float, y: float) -> Tw:
	var best: Tw = null
	var bd := 1e9
	for tw in tws:
		if tw.dead:
			continue
		var d := Vector2(tw.x - x, tw.y - y).length_squared()
		if d < bd:
			bd = d
			best = tw
	return best

func _bomb_blast(e: En) -> void:
	e.dead = true
	_boom(e.x, e.y, 55, 0, Color(isle.acc))
	if Vector2(px - e.x, py - e.y).length() < 55 + pr:
		hurt(e.dmg)
	for o in near(e.x, e.y, 60):
		if o != e and not o.dead:
			damage(o, 10, "bomb", 0, 0)

func _enemy_shot(x: float, y: float, dx: float, dy: float, dmg: float) -> void:
	var p := Pr.new()
	p.x = x
	p.y = y
	p.vx = dx * 150
	p.vy = dy * 150
	p.r = 6
	p.dmg = dmg
	p.life = 3.0
	p.enemy = true
	p.k = "eshot"
	pr_list.append(p)

func _boss_ai(e: En, dt: float, dist: float, mx: float, my: float) -> void:
	var B: Dictionary = Data.BOSSES[e.bid]
	e.st_t -= dt
	if e.st == 3 and e.st_t <= 0:
		e.st = 0
		e.st_t = 2.6
	if e.st == 1 and e.st_t <= 0:
		e.st = 0
		e.st_t = 2.8
	if e.st == 0 and e.st_t <= 0:
		var atks: Array = B.atk
		var a: String = atks[e.atk_i % atks.size()]
		e.atk_i += 1
		e.st = 1
		e.st_t = 1.2
		var n0 := warns.size()
		_text(e.x, e.y - e.r - 20, tr("ATK_" + a), Color(0.95, 0.4, 0.3), 18)
		match a:
			"stomp":
				warns.append({k = "circle", x = px, y = py, r = 80.0, t = 0.95, mx = 0.95, dmg = e.dmg})
			"roots":
				for i in 5:
					var an := TAU * i / 5.0 + rng.randf()
					warns.append({k = "circle", x = px + cos(an) * 55, y = py + sin(an) * 55, r = 34.0, t = 0.85, mx = 0.85, dmg = e.dmg * 0.8})
				warns.append({k = "circle", x = px, y = py, r = 30.0, t = 1.0, mx = 1.0, dmg = e.dmg * 0.8})
			"pull":
				pull_t = 1.4
				pull_x = e.x
				pull_y = e.y
				warns.append({k = "hook", x = e.x, y = e.y, t = 1.4, mx = 1.4, dmg = 0.0})
			"scythe":
				warns.append({k = "line", x = e.x, y = e.y, ax = mx, ay = my, l = 640.0, w = 44.0, t = 0.9, mx = 0.9, dmg = e.dmg})
			"charge":
				e.ax = mx
				e.ay = my
				warns.append({k = "line", x = e.x, y = e.y, ax = mx, ay = my, l = 420.0, w = e.r * 1.5, t = 0.9, mx = 0.9, dmg = 0.0, then_charge = e})
			"summon":
				for i in 6:
					var an := TAU * i / 6.0
					_spawn_at("walker", e.x + cos(an) * (e.r + 30), e.y + sin(an) * (e.r + 30))
					_ring(e.x + cos(an) * (e.r + 30), e.y + sin(an) * (e.r + 30), 30, 4, 0.4, Color(0.85, 0.3, 0.25), 2)
		# later islands: a slightly longer, more readable warning with rotating marks
		if e.bid >= 4:
			for i in range(n0, warns.size()):
				warns[i]["late"] = true
				warns[i].t += 0.15
				warns[i].mx += 0.15
			_ring(e.x, e.y, e.r * 3.0, e.r, 0.5, Color(0.85, 0.3, 0.25, 0.8), 3)

func _boss_land(e: En) -> void:
	big_moment(e.x, e.y, Color(isle.acc), 0.7)
	for i in 14:
		var a := TAU * i / 14.0
		_decal(e.x + cos(a) * e.r * 1.4, e.y + sin(a) * e.r * 1.4, 18, 7, 6.0, Color(isle.ink), 1)
	_decal(e.x, e.y, e.r * 1.8, e.r * 0.9, 8.0, Color(isle.ink), 0)
	_ring(e.x, e.y, 10, 220, 0.6, Color(isle.acc), 8)
	_ring(e.x, e.y, 10, 140, 0.45, Color(1, 1, 1, 0.7), 4)
	_burst(e.x, e.y, 24, 260, Color(isle.mk2), 0.7, 3.5, 1)
	shake = 0.9
	Sfx.play("boom")
	Store.buzz(120)
	if Vector2(px - e.x, py - e.y).length() < e.r * 2.2:
		hurt(e.dmg)
	_knock_all(200, 500, e.x, e.y)

func _knock_all(rad: float, force: float, x := INF, y := INF) -> void:
	if x == INF:
		x = px
		y = py
	for o in near(x, y, rad):
		if o.boss:
			continue
		var d := Vector2(o.x - x, o.y - y)
		if d.length() < rad:
			var n := d.normalized()
			o.kx += n.x * force
			o.ky += n.y * force

# ---------- damage ----------
func damage(e: En, d: float, src: String, hx: float, hy: float) -> void:
	if e.dead or e.land > 0:
		return
	if e.b == "shield" and (hx != 0.0 or hy != 0.0):
		# shield faces the player: hits travelling against its facing are blocked
		var fx := px - e.x
		var fy := py - e.y
		if fx * hx + fy * hy < 0:
			d *= 0.3
	if e.guard_near:
		d *= 0.5
	if rng.randf() < 0.08 + 0.07 * lv("scope"):
		d *= 2.0
		_text(e.x, e.y - e.r - 12, str(int(d)), Color(isle.acc), 17)
	elif d >= 6 and texts.size() < 50:
		_text(e.x + rng.randf_range(-6, 6), e.y - e.r - 6, str(int(d)), Color(isle.line).lightened(0.3), 12)
	e.hp -= d
	e.flash = 1.0
	dmg_by[src] = float(dmg_by.get(src, 0.0)) + d
	if M.has("lifesteal") and src == ch.w:
		heal(d * float(M.lifesteal))
	if e.hp <= 0:
		_kill(e, src)
	else:
		Sfx.play("hit", 1.0, -6.0)

func _kill(e: En, src: String) -> void:
	e.dead = true
	if not low_q and pops.size() < 40 and not e.boss:
		pops.append([e.x, e.y, e.r, e.sh, e.face, 0.16])
	kills += 1
	ult = minf(1.0, ult + (0.0025 * e.xp if not e.boss else 0.4))
	_kill_fx(e, src)
	var c := Color(isle.mk2)
	_burst(e.x, e.y, 6 if not e.boss else 40, 150, c, 0.45, 2.5, 1)
	_burst(e.x, e.y, 3, 90, Color(isle.line), 0.3, 2, 0)
	Sfx.play("kill", 0.9 + randf() * 0.3, -4.0)
	if wp.has("flock"):
		flock_n = mini(28, 3 + kills / 6)
	if e.kind == "split" and not e.boss:
		for i in 2:
			var m := _spawn_at("walker", e.x + (i * 2 - 1) * 8, e.y)
			m.r = 7
			m.hp = m.hp * 0.6
			m.xp = 1
	if e.boss:
		boss_dead = true
		# 1.4 s: the shell flickers white and bursts in many places, then one huge blast
		dying.append({x = e.x, y = e.y, r = e.r, sh = e.sh, face = e.face, t = 1.4, next = 0.0})
		slowmo = 1.6
		hitstop = 0.15
		dark = 0.4
		shake = 0.6
		Sfx.play("boom", 0.8)
		Store.buzz(200)
		for i in 12:
			var a := TAU * i / 12.0
			_drop(e.x + cos(a) * 40, e.y + sin(a) * 40, 0, 8)
		_drop(e.x, e.y, 3, 1)
		for o in en:
			if not o.boss:
				o.kx += (o.x - e.x) * 2.0
				o.ky += (o.y - e.y) * 2.0
		return
	if e.elite:
		hitstop = 0.06
		_ring(e.x, e.y, 6, 70, 0.4, Color(isle.acc), 5)
		_drop(e.x, e.y, 3, 1)
	if M.has("no_level"):
		if rng.randf() < 0.25:
			_drop(e.x, e.y, 2, 1)
	else:
		_drop(e.x, e.y, 0, e.xp)
	if rng.randf() < 0.12 and (U.tw.size() > 0):
		_drop(e.x + 6, e.y, 2, 1)
	if rng.randf() < 0.008:
		_drop(e.x, e.y, 1, 1)
	if rng.randf() < 0.003:
		_drop(e.x, e.y, 4, 1)

func _drop(x: float, y: float, k: int, v: int) -> void:
	if pk.size() > 400 and k == 0:
		# merge into the nearest orb so the floor stays readable
		pk[rng.randi() % pk.size()].v += v
		return
	var p := Pk.new()
	p.x = x
	p.y = y
	p.k = k
	p.v = v
	pk.append(p)

func _mark_boom(e: En) -> void:
	var l := lv("mark")
	var R := 50.0 * (1.3 if l >= 3 else 1.0) * _area()
	var d := 20.0 * (1.4 if l >= 4 else 1.0) * dmg_mul * _amp()
	_boom(e.x, e.y, R, 0, Color(Data.WP.mark.col))
	for o in near(e.x, e.y, R):
		if Vector2(o.x - e.x, o.y - e.y).length() < R + o.r:
			damage(o, d, "mark", 0, 0)
			if l >= 6 and o != e and not o.dead and o.mark <= 0:
				o.mark = 0.8

# ---------- weapons ----------
func _cdm() -> float:
	return 1.0 - 0.09 * lv("engine")

func _area() -> float:
	return 1.0 + 0.12 * lv("lens")

func _amp() -> float:
	var a := 1.0 + 0.08 * lv("amp")
	if M.has("still"):
		a *= float(M.still) if still_t > 0.4 else float(M.moving)
	return a

func _pspd() -> float:
	return 1.0 + 0.12 * lv("wing")

func _nearest(x: float, y: float, rad: float) -> En:
	var best: En = null
	var bd := rad * rad
	for e in near(x, y, rad):
		if e.dead or e.land > 0:
			continue
		var d = (e.x - x) * (e.x - x) + (e.y - y) * (e.y - y)
		if d < bd:
			bd = d
			best = e
	if best == null and boss != null and not boss.dead and boss.land <= 0:
		var d := Vector2(boss.x - x, boss.y - y).length()
		if d < rad:
			return boss
	return best

func _weapons(dt: float) -> void:
	if M.has("move_fire") and not pmoving:
		_text_once("move_fire", tr("T_MOVE_FIRE"))
		return
	var dm := dmg_mul * _amp()
	var fired := 0
	for a in acid:
		a.life -= dt
		for o in near(a.x, a.y, a.r + 16):
			var v := Vector2(a.x - o.x, a.y - o.y)
			if v.length() < a.r + o.r * 0.5:
				o.slow = maxf(o.slow, 0.4)
				if a.lv >= 6 and not o.boss:
					o.x += v.x * dt * 1.2
					o.y += v.y * dt * 1.2
				var c: float = o.hitcd.get("acid", 0.0)
				if t > c:
					o.hitcd["acid"] = t + 0.4
					damage(o, a.dmg, "acid", 0, 0)
	acid = acid.filter(func(a): return a.life > 0)
	for k in wp:
		var W: Dictionary = Data.WP[k]
		if not W.w:
			continue
		var l: int = wp[k]
		# continuous weapons
		if k == "saw":
			_saw(dt, l, dm)
			continue
		if k == "flock":
			_flock(dt, l, dm)
			continue
		if k == "throw":
			continue
		cd[k] = float(cd.get(k, 0.5)) - dt
		if k == "flame":
			_flame(dt, l, dm)
			continue
		if cd[k] > 0:
			continue
		if fired > 2:
			continue
		fired += 1
		match k:
			"fist":
				cd[k] = 0.85 * _cdm() * (0.8 if l >= 4 else 1.0)
				var e := _nearest(px, py, 170)
				if e == null:
					cd[k] = 0.15
					continue
				var n := 1 + int(l >= 3) + int(l >= 5)
				var base := atan2(e.y - py, e.x - px)
				var dirs := []
				if l >= 6:
					for i in 8:
						dirs.append(TAU * i / 8.0)
				else:
					for i in n:
						dirs.append(base + (i - (n - 1) / 2.0) * 0.4)
				for a in dirs:
					_shoot("fist", a, 430 * _pspd(), 13.0 * (1 + 0.1 * l), 10.0 * (1.3 if l >= 2 else 1.0) * dm, 0.3, 3, 400.0 + 30.0 * l, l)
			"drain":
				cd[k] = 1.0 * _cdm() * (0.75 if l >= 4 else 1.0)
				var n := 1 + int(l >= 3) + int(l >= 5)
				for i in n:
					var e := _nearest(px, py, 320)
					var p := _shoot("drain", rng.randf() * TAU, 260 * _pspd(), 7, 7.0 * (1.3 if l >= 2 else 1.0) * dm, 2.0, 1, 40, l)
					p.home = e
			"ice":
				cd[k] = 0.8 * _cdm()
				var e := _nearest(px, py, 360)
				if e == null:
					cd[k] = 0.15
					continue
				var n := 1 + int(l >= 3) + int(l >= 5)
				var base := atan2(e.y - py, e.x - px)
				for i in n:
					_shoot("ice", base + (i - (n - 1) / 2.0) * 0.18, 520 * _pspd(), 6, 9.0 * (1.3 if l >= 2 else 1.0) * dm, 0.9, 3, 60, l)
			"chain":
				cd[k] = 1.3 * _cdm() * (0.72 if l >= 4 else 1.0)
				var jumps := 3 + (2 if l >= 2 else 0) + (2 if l >= 5 else 0)
				for b in (2 if l >= 6 else 1):
					_chain(jumps, 8.0 * (1.35 if l >= 3 else 1.0) * dm, l >= 6)
			"meteor":
				cd[k] = 2.2 * _cdm()
				var n := 1 + int(l >= 2) + int(l >= 5) + (3 if l >= 6 else 0)
				for i in n:
					var e := _nearest(px + rng.randf_range(-120, 120), py + rng.randf_range(-160, 160), 260)
					var x: float = e.x if e else px + rng.randf_range(-150, 150)
					var y: float = e.y if e else py + rng.randf_range(-200, 200)
					warns.append({k = "meteor", x = x, y = y, r = 60.0 * (1.25 if l >= 3 else 1.0) * _area(), t = 0.6 + i * 0.08, mx = 0.6, dmg = 22.0 * (1.4 if l >= 4 else 1.0) * dm, lv = l})
			"frost":
				cd[k] = (2.6 if l < 2 else 2.0) * _cdm()
				var R := 130.0 * (1.3 if l >= 3 else 1.0) * _area()
				_frost_ring(R, 5.0 * (1.6 if l >= 4 else 1.0) * dm, l)
				if l >= 5:
					warns.append({k = "frost2", x = px, y = py, t = 0.35, mx = 0.35, dmg = 5.0 * dm, r = R, lv = l})
			"bird":
				cd[k] = 1.4 * _cdm()
				var n = [1, 2, 2, 3, 4, 8][l - 1]
				for i in n:
					var p := _shoot("bird", rng.randf() * TAU, 300 * _pspd() * (1.2 if l >= 5 else 1.0), 7, 7.0 * (1.4 if l >= 3 else 1.0) * dm, 2.4, (3 if l >= 6 else 1), 60, l)
					p.home = _nearest(px, py, 380)
			"lance":
				cd[k] = 1.6 * _cdm() * (0.75 if l >= 4 else 1.0)
				var e := _nearest(px, py, 420)
				var base := atan2(e.y - py, e.x - px) if e else atan2(pdiry, pdirx)
				var n := 1 + int(l >= 3) + int(l >= 6)
				for i in n:
					var p := _shoot("lance", base + (i - (n - 1) / 2.0) * 0.12, 600 * _pspd() * (1.2 if l >= 5 else 1.0), 6, 14.0 * (1.35 if l >= 2 else 1.0) * dm, 0.9, 99, 120, l)
					p.r = 7
			"disc":
				cd[k] = 1.5 * _cdm()
				var n := 1 + int(l >= 4)
				for i in n:
					var e := _nearest(px, py, 300)
					var a := atan2(e.y - py, e.x - px) if e else rng.randf() * TAU
					var p := _shoot("disc", a, 380 * _pspd(), 8, 9.0 * (1.35 if l >= 3 else 1.0) * dm, 3.0, 1, 80, l)
					p.bounce = 3 + (2 if l >= 2 else 0) + (3 if l >= 5 else 0)
			"boomer":
				cd[k] = 1.7 * _cdm()
				var e := _nearest(px, py, 360)
				var base := atan2(e.y - py, e.x - px) if e else atan2(pdiry, pdirx)
				var dirs := []
				if l >= 6:
					for i in 4:
						dirs.append(base + TAU * i / 4.0)
				else:
					for i in (1 + int(l >= 4)):
						dirs.append(base + i * PI)
				for a in dirs:
					var p := _shoot("boomer", a, 360 * _pspd() * (1.15 if l >= 3 else 1.0), 10 * (1.2 if l >= 5 else 1.0), 10.0 * (1.35 if l >= 2 else 1.0) * dm, 1.4, 99, 100, l)
					p.ox = px
					p.oy = py
			"gust":
				cd[k] = (2.4 if l < 3 else 1.8) * _cdm()
				var R := 95.0 * (1.22 if l >= 2 else 1.0) * _area()
				var f := 430.0 * (1.3 if l >= 5 else 1.0)
				var d := 4.0 * (1.6 if l >= 4 else 1.0) * (2.0 if l >= 6 else 1.0) * dm
				_ring(px, py, pr, R, 0.35, Color(Data.WP.gust.col), 4)
				for o in near(px, py, R):
					var v := Vector2(o.x - px, o.y - py)
					if v.length() < R + o.r:
						var n2 := v.normalized()
						var fm := 0.35 if o.boss else 1.0
						o.kx += n2.x * f * fm
						o.ky += n2.y * f * fm
						damage(o, d, "gust", n2.x, n2.y)
						if l >= 6:
							o.stun = maxf(o.stun, 0.5)
			"acid":
				cd[k] = 2.4 * _cdm()
				for i in (1 + int(l >= 4)):
					var cands := near(px, py, 260)
					var tx := px + rng.randf_range(-120, 120)
					var ty := py + rng.randf_range(-160, 160)
					if not cands.is_empty():
						var e0 = cands[rng.randi() % cands.size()]
						tx = e0.x
						ty = e0.y
					var R := 52.0 * (1.25 if l >= 2 else 1.0) * _area() * (1.5 if l >= 6 else 1.0)
					var life := 3.0 if l < 5 else 4.5
					acid.append({x = tx, y = ty, r = R, life = life, mx = life, dmg = 5.0 * (1.4 if l >= 3 else 1.0) * dm, lv = l})
					_ring(tx, ty, 4, R, 0.3, Color(Data.WP.acid.col), 3)
			"mark":
				cd[k] = 2.0 * _cdm()
				var n := 1 + (2 if l >= 2 else 0) + (2 if l >= 5 else 0)
				var cands := near(px, py, 300)
				cands.shuffle()
				for o in cands:
					if n <= 0:
						break
					if o.mark <= 0 and not o.dead:
						o.mark = 1.0
						n -= 1

func _text_once(key: String, s: String) -> void:
	if not tip_shown.has(key):
		tip_shown[key] = true
		callout(s)

func _shoot(k: String, a: float, spd: float, r: float, dmg: float, life: float, pierce: int, knock: float, l: int) -> Pr:
	var p := Pr.new()
	p.k = k
	p.x = px
	p.y = py
	p.vx = cos(a) * spd
	p.vy = sin(a) * spd
	p.r = r
	p.dmg = dmg
	p.life = life
	p.pierce = pierce
	p.knock = knock
	p.lv = l
	pr_list.append(p)
	# muzzle flash, bigger at higher levels
	if not low_q and Data.WP.has(k) and parts.size() < 420:
		var mc: Color = ch.col if k == ch.w else Color(Data.WP[k].col)
		_part(px + cos(a) * (pr + 4), py + sin(a) * (pr + 4), cos(a) * 60, sin(a) * 60, 0.12, (5.0 if k == ch.w else 4.0) + l * 0.8, mc.lightened(0.3), 0)
	if pr_list.size() > 260:
		pr_list.pop_front()
	return p

func _throw() -> void:
	if throw_cd > 0:
		return
	var l := lv("throw")
	throw_cd = 0.38 * _cdm()
	var a := atan2(pdiry, pdirx)
	var n := 1 + int(l >= 3) + int(l >= 5)
	var dm := dmg_mul * _amp()
	for i in n:
		var p := _shoot("throw", a + (i - (n - 1) / 2.0) * 0.22, 540 * _pspd(), 14 + l, 30.0 * (1.0 + 0.35 * (l - 1)) * dm, 0.7, 2 + int(l >= 4), 560, l)
	Sfx.play("shot", 0.7)

func _chain(jumps: int, d: float, evo: bool) -> void:
	var cur := _nearest(px, py, 300)
	if cur == null:
		return
	var pts := [Vector2(px, py)]
	var hit := {}
	for j in jumps:
		pts.append(Vector2(cur.x, cur.y))
		hit[cur] = true
		damage(cur, d, "chain", 0, 0)
		if evo:
			cur.stun = maxf(cur.stun, 0.3)
		var nxt: En = null
		var bd := 150.0 * 150.0
		for o in near(cur.x, cur.y, 150):
			if hit.has(o) or o.dead:
				continue
			var dd = (o.x - cur.x) * (o.x - cur.x) + (o.y - cur.y) * (o.y - cur.y)
			if dd < bd:
				bd = dd
				nxt = o
		if nxt == null:
			break
		cur = nxt
	arcs.append([pts, 0.18, evo])

func _frost_ring(R: float, d: float, l: int) -> void:
	_ring(px, py, pr, R, 0.45, Color(Data.WP.frost.col), 3)
	for o in near(px, py, R):
		if Vector2(o.x - px, o.y - py).length() < R + o.r:
			damage(o, d, "frost", 0, 0)
			o.slow = 1.5
			if l >= 6 and not o.boss:
				o.stun = maxf(o.stun, 0.8)

func _saw(dt: float, l: int, dm: float) -> void:
	var n = [2, 3, 3, 4, 4, 6][l - 1]
	var R := (70.0 if l < 5 else 92.0) * _area() * (1.25 if l >= 6 else 1.0)
	saw_a += dt * (3.0 if l < 4 else 4.2)
	var d := 6.0 * (1.4 if l >= 3 else 1.0) * dm
	for i in n:
		var a = saw_a + TAU * i / n
		var x := px + cos(a) * R
		var y := py + sin(a) * R
		for o in near(x, y, 24):
			if Vector2(o.x - x, o.y - y).length() < o.r + 11:
				var c: float = o.hitcd.get("saw", 0.0)
				if t > c:
					o.hitcd["saw"] = t + 0.35
					damage(o, d, "saw", 0, 0)
					o.kx += cos(a + PI / 2) * 60
					o.ky += sin(a + PI / 2) * 60

func _flock(dt: float, l: int, dm: float) -> void:
	saw_a += dt * 2.0
	var d := 8.5 * (1.0 + 0.3 * (l - 1)) * dm
	var n := flock_n
	for i in n:
		var a := saw_a * (1.0 + (i % 3) * 0.2) + TAU * i / n
		var R := 50.0 + (i % 4) * 22.0
		var x := px + cos(a) * R
		var y := py + sin(a) * R
		for o in near(x, y, 20):
			if Vector2(o.x - x, o.y - y).length() < o.r + 8:
				var c: float = o.hitcd.get("flock", 0.0)
				if t > c:
					o.hitcd["flock"] = t + 0.5
					damage(o, d, "flock", 0, 0)

func _flame(dt: float, l: int, dm: float) -> void:
	# burns for 1.2 s, rests 1 s
	var on_t := 1.2 * (1.4 if l >= 4 else 1.0)
	if cd["flame"] <= 0:
		cd["flame"] = (on_t + 1.0) * _cdm()
		flame_on = on_t
	if flame_on <= 0:
		return
	flame_on -= dt
	var R := 110.0 * (1.25 if l >= 2 else 1.0) * _area()
	var wide := 0.5 if l < 5 else 0.75
	var e := _nearest(px, py, R)
	var a := atan2(e.y - py, e.x - px) if e else atan2(pdiry, pdirx)
	var d := 3.0 * (1.4 if l >= 3 else 1.0) * dm
	var dirs := [a] if l < 6 else [a, a + PI]
	for da in dirs:
		if rng.randf() < 0.7:
			var s := rng.randf_range(-wide, wide)
			_part(px, py, cos(da + s) * R * 2.2, sin(da + s) * R * 2.2, 0.4, 4, Color(Data.WP.flame.col), 0)
		for o in near(px, py, R):
			var v := Vector2(o.x - px, o.y - py)
			if v.length() < R + o.r and absf(angle_difference(v.angle(), da)) < wide:
				var c: float = o.hitcd.get("flame", 0.0)
				if t > c:
					o.hitcd["flame"] = t + 0.15
					damage(o, d, "flame", v.normalized().x, v.normalized().y)

func _projectiles(dt: float) -> void:
	for p in pr_list:
		p.t += dt
		p.life -= dt
		if p.enemy:
			p.x += p.vx * dt
			p.y += p.vy * dt
			if Vector2(px - p.x, py - p.y).length() < pr + p.r:
				hurt(p.dmg)
				p.life = 0
			continue
		if p.home != null:
			if p.home.dead:
				p.home = _nearest(p.x, p.y, 300)
			if p.home != null:
				var d := Vector2(p.home.x - p.x, p.home.y - p.y).normalized()
				var spd := Vector2(p.vx, p.vy).length()
				var v := Vector2(p.vx, p.vy).lerp(d * spd, minf(1.0, dt * 6.0)).normalized() * spd
				p.vx = v.x
				p.vy = v.y
		if p.k == "boomer":
			if p.t > p.life * 0.0 + 0.55:
				var d := Vector2(px - p.x, py - p.y)
				var spd := Vector2(p.vx, p.vy).length()
				var v := Vector2(p.vx, p.vy).lerp(d.normalized() * spd, minf(1.0, dt * 5.0))
				p.vx = v.x
				p.vy = v.y
				if d.length() < 20 and p.t > 0.8:
					p.life = 0
		p.x += p.vx * dt
		p.y += p.vy * dt
		var hn := Vector2(p.vx, p.vy).normalized()
		for e in near(p.x, p.y, p.r + 26):
			if e.dead or p.hit.has(e) or e.land > 0:
				continue
			var rr = e.r + p.r
			if (e.x - p.x) * (e.x - p.x) + (e.y - p.y) * (e.y - p.y) > rr * rr:
				continue
			if e.b == "refl" and e.st == 1 and p.k != "throw":
				p.enemy = true
				p.vx = -p.vx * 0.6
				p.vy = -p.vy * 0.6
				p.life = 1.5
				p.dmg = 6
				break
			p.hit[e] = true
			damage(e, p.dmg, p.k, hn.x, hn.y)
			var km := 0.3 if e.boss else 1.0
			e.kx += hn.x * p.knock * km
			e.ky += hn.y * p.knock * km
			_hit_fx(p, e)
			if p.k == "drain" and not M.has("noheal"):
				heal(0.6 + (0.6 if p.lv >= 5 else 0.0))
			if p.k == "ice":
				e.slow = 1.2
				if p.lv >= 4 and rng.randf() < 0.15:
					e.stun = 0.8
				if p.lv >= 6:
					_boom(e.x, e.y, 40, p.dmg * 0.6, Color(Data.WP.ice.col))
			if p.k == "lance" and p.lv >= 6:
				arcs.append([[Vector2(e.x, e.y - 30), Vector2(e.x, e.y)], 0.12, true])
				for o in near(e.x, e.y, 40):
					if o != e:
						damage(o, p.dmg * 0.4, "lance", 0, 0)
			if p.k == "throw" and p.lv >= 6:
				_boom(e.x, e.y, 50, p.dmg * 0.5, Color(Data.WP.throw.col))
			if p.k == "drain" and p.lv >= 6 and p.bounce == 0:
				for i in 3:
					var q := _shoot("drain", rng.randf() * TAU, 240, 5, p.dmg * 0.5, 1.0, 1, 20, 1)
					q.x = e.x
					q.y = e.y
					q.bounce = 1
			if p.bounce > 0 and p.k == "disc":
				p.bounce -= 1
				var nx := _nearest_except(e.x, e.y, 220, p.hit)
				if nx:
					var d := Vector2(nx.x - p.x, nx.y - p.y).normalized() * Vector2(p.vx, p.vy).length()
					p.vx = d.x
					p.vy = d.y
					p.life = maxf(p.life, 0.8)
					if p.lv >= 6 and pr_list.size() < 200:
						var q := _shoot("disc", d.angle() + 0.6, d.length(), p.r * 0.8, p.dmg * 0.7, 0.8, 1, 60, 1)
						q.x = p.x
						q.y = p.y
				continue
			p.pierce -= 1
			if p.pierce <= 0:
				p.life = 0
				break
		if p.life <= 0 and p.lv >= 3 and p.k in ["fist", "ice", "lance"]:
			_part(p.x, p.y, 0, -20, 0.3, 3, Color(isle.line), 0)
	pr_list = pr_list.filter(func(p): return p.life > 0)

func _nearest_except(x: float, y: float, rad: float, ex: Dictionary) -> En:
	var best: En = null
	var bd := rad * rad
	for e in near(x, y, rad):
		if e.dead or ex.has(e):
			continue
		var d = (e.x - x) * (e.x - x) + (e.y - y) * (e.y - y)
		if d < bd:
			bd = d
			best = e
	return best

func _hit_fx(p: Pr, e: En) -> void:
	var c: Color = Data.WP[p.k].col if Data.WP.has(p.k) else Color.WHITE
	var n := 2 + p.lv / 2
	_burst(e.x, e.y, n, 110, c, 0.25, 1.8 + p.lv * 0.2, 0)
	if p.lv >= 6:
		_ring(e.x, e.y, 3, 22, 0.2, c, 2)

# ---------- turrets ----------
func tw_count() -> int:
	var n := 0
	for tw in tws:
		if not tw.dead:
			n += 1
	return n

func tw_cost(k: String) -> int:
	return int(round(Data.WP[k].cost * (1.0 - 0.1 * Store.upl("twc"))))

func build(k: String) -> bool:
	if not wp.has(k):
		return false
	if scrap < tw_cost(k) or tw_count() >= 6 + int(M.get("twcap", 0)):
		return false
	scrap -= tw_cost(k)
	if k == "twall":
		_build_tw(k, px + pdirx * 46, py + pdiry * 46, false)
	else:
		_build_tw(k, px, py + 4, false)
	return true

func _build_tw(k: String, x: float, y: float, free: bool) -> void:
	var tw := Tw.new()
	tw.k = k
	tw.x = x
	tw.y = y
	var l := maxi(1, lv(k))
	match k:
		"tgun":
			tw.mhp = 70 + 22 * l
		"twall":
			tw.mhp = 100 + 45 * l
			tw.len = 78 + 8 * l
			tw.ax = -pdiry
			tw.ay = pdirx
		"tpost":
			tw.mhp = 95 + 28 * l
	tw.hp = tw.mhp
	tws.append(tw)
	_build_wall_cells()
	_ring(x, y, 4, 40, 0.3, Color(isle.line), 3)
	Sfx.play("wall", 1.4)

func _turrets(dt: float) -> void:
	for tw in tws:
		if tw.dead:
			continue
		if tw.hp <= 0:
			tw.dead = true
			_burst(tw.x, tw.y, 10, 120, Color(isle.mk2), 0.5, 3, 1)
			continue
		var l := maxi(1, lv(tw.k))
		tw.cd -= dt
		match tw.k:
			"tgun":
				if tw.cd <= 0:
					var e := _nearest(tw.x, tw.y, 190 + 15 * l)
					if e:
						tw.cd = 0.46 - 0.045 * l
						var a := atan2(e.y - tw.y, e.x - tw.x)
						for i in (2 if l >= 4 else 1):
							var p := _shoot("tgun", a + i * 0.08, 480, 4, (5 + 2.4 * l) * dmg_mul, 0.6, 3 if l >= 5 else 1, 40, l)
							p.x = tw.x
							p.y = tw.y
			"tpost":
				if tw.cd <= 0:
					var R := 82.0 + 11.0 * l
					var e := _nearest(tw.x, tw.y, R)
					if e:
						tw.cd = 1.9 - 0.15 * l
						_ring(tw.x, tw.y, 6, R, 0.3, Color(Data.WP.tpost.col), 4)
						for o in near(tw.x, tw.y, R):
							var v := Vector2(o.x - tw.x, o.y - tw.y)
							if v.length() < R + o.r:
								damage(o, (17 + 8 * l) * dmg_mul, "tpost", 0, 0)
								var n := v.normalized()
								o.kx += n.x * 320
								o.ky += n.y * 320
								if l >= 3:
									o.stun = 0.35
			"twall":
				if l >= 2:
					for o in near(tw.x, tw.y, tw.len / 2 + 20):
						var a := Vector2(tw.x - tw.ax * tw.len / 2, tw.y - tw.ay * tw.len / 2)
						var b := Vector2(tw.x + tw.ax * tw.len / 2, tw.y + tw.ay * tw.len / 2)
						var q := Geometry2D.get_closest_point_to_segment(Vector2(o.x, o.y), a, b)
						if q.distance_to(Vector2(o.x, o.y)) < o.r + 7:
							var c: float = o.hitcd.get("twall", 0.0)
							if t > c:
								o.hitcd["twall"] = t + 0.5
								damage(o, (2 + 3 * l) * dmg_mul * 0.5, "twall", 0, 0)
								tw.hp -= o.dmg * 0.3
				else:
					for o in near(tw.x, tw.y, tw.len / 2 + 20):
						var a := Vector2(tw.x - tw.ax * tw.len / 2, tw.y - tw.ay * tw.len / 2)
						var b := Vector2(tw.x + tw.ax * tw.len / 2, tw.y + tw.ay * tw.len / 2)
						var q := Geometry2D.get_closest_point_to_segment(Vector2(o.x, o.y), a, b)
						if q.distance_to(Vector2(o.x, o.y)) < o.r + 7:
							var c: float = o.hitcd.get("twall", 0.0)
							if t > c:
								o.hitcd["twall"] = t + 0.5
								tw.hp -= o.dmg * 0.3
	var nt := tws.size()
	tws = tws.filter(func(tw): return not tw.dead)
	if tws.size() != nt:
		_build_wall_cells()

# ---------- pickups ----------
func _mag() -> float:
	return 100.0 * (1.0 + 0.15 * Store.upl("mag")) * (1.0 + 0.35 * lv("coil")) * float(M.get("mag", 1.0))

func _pickups(dt: float) -> void:
	var mg := _mag()
	var mg2 := mg * mg
	for p in pk:
		p.t += dt
		var dx := px - p.x
		var dy := py - p.y
		var d2 := dx * dx + dy * dy
		if p.k != 3 and (p.pull or d2 < mg2):
			p.pull = true
			var d := sqrt(d2) + 0.01
			var s := 380.0 + p.t * 40.0
			p.x += dx / d * s * dt
			p.y += dy / d * s * dt
		if d2 < (pr + 10) * (pr + 10):
			p.t = -999
			match p.k:
				0:
					pxp += p.v
					Sfx.play("xp", 1.0 + minf(0.5, p.v * 0.02))
				1:
					heal(30)
					_text(px, py - 30, "+30", Color(0.6, 0.9, 0.6), 15)
				2:
					scrap += p.v * 2
				3:
					Sfx.play("level")
					want_slot.emit(2 if M.has("no_level") else 1)
				4:
					for q in pk:
						if q.k == 0:
							q.pull = true
	pk = pk.filter(func(p): return p.t > -900)
	if not M.has("no_level") and pxp >= pneed:
		pxp -= pneed
		plv += 1
		lvl_got += 1
		pneed = _need()
		Sfx.play("level")
		_ring(px, py, pr, 90, 0.4, Color(isle.acc), 4)
		_rays(px, py, 12, pr, 110, 0.4, Color(isle.acc), 4)
		if plv == 2 and si <= 3 and not bot:
			big_moment(px, py, Color(isle.acc), 0.35)
			show_banner(tr("T_LEVELUP"), tr("L_PULL"), Color(isle.acc), 1.0)
		want_slot.emit(1)

# ---------- telegraphs (boss attacks, meteors, dash lines) ----------
func _warns(dt: float) -> void:
	for w in warns:
		w.t -= dt
		if w.k == "line" and w.has("owner"):
			var o: En = w.owner
			w.x = o.x
			w.y = o.y
		if w.t > 0:
			continue
		match w.k:
			"circle":
				_boom(w.x, w.y, w.r, 0, Color(0.85, 0.3, 0.25))
				if Vector2(px - w.x, py - w.y).length() < w.r + pr * 0.5:
					hurt(w.dmg)
			"meteor":
				_boom(w.x, w.y, w.r, w.dmg, Color(Data.WP.meteor.col))
				Sfx.play("boom", 1.3, -8.0)
			"line":
				if w.dmg > 0:
					var a := Vector2(w.x, w.y)
					var b = a + Vector2(w.ax, w.ay) * w.l
					var q := Geometry2D.get_closest_point_to_segment(Vector2(px, py), a, b)
					if q.distance_to(Vector2(px, py)) < w.w / 2 + pr * 0.5:
						hurt(w.dmg)
					arcs.append([[a, b], 0.2, false])
				if w.has("then_charge"):
					var e: En = w.then_charge
					e.st = 3
					e.st_t = 1.0
			"frost2":
				_frost_ring(w.r, w.dmg, w.lv)
			"strike":
				_boom(w.x, w.y, w.r, w.dmg * 2.0, Color(0.85, 0.3, 0.25))
				_decal(w.x, w.y, w.r * 0.8, w.r * 0.45, 4.0, Color(isle.ink), 0)
				Sfx.play("boom", 1.2, -6.0)
				if Vector2(px - w.x, py - w.y).length() < w.r + pr * 0.5:
					hurt(w.dmg)
			"supply":
				_ring(w.x, w.y, 4, 60, 0.4, Color(isle.acc), 5)
				_burst(w.x, w.y, 12, 160, Color(isle.mk2), 0.5, 3, 1)
				Sfx.play("wall", 0.8)
				_drop(w.x, w.y, 3, 1)
			"land":
				pass
	warns = warns.filter(func(w): return w.t > 0)

func _boom(x: float, y: float, R: float, d: float, c: Color) -> void:
	_ring(x, y, 4, R, 0.35, c, 5)
	_burst(x, y, 10, R * 2.5, c, 0.4, 3, 0)
	_burst(x, y, 6, R * 2.0, Color(isle.mk2), 0.5, 2.5, 1)
	shake = minf(1.0, shake + 0.12)
	if d > 0:
		for o in near(x, y, R + 20):
			if Vector2(o.x - x, o.y - y).length() < R + o.r:
				damage(o, d, "meteor", 0, 0)

# ---------- particles ----------
func _part(x: float, y: float, vx: float, vy: float, life: float, r: float, c: Color, k: int) -> void:
	if parts.size() >= (160 if low_q else 500):
		return
	var p := Part.new()
	p.x = x
	p.y = y
	p.vx = vx
	p.vy = vy
	p.life = life
	p.mx = life
	p.r = r
	p.c = c
	p.k = k
	parts.append(p)

func _burst(x: float, y: float, n: int, sp: float, c: Color, life: float, r: float, k: int) -> void:
	if parts.size() > 400:
		n = mini(n, 2)
	for i in n:
		var a := rng.randf() * TAU
		var s := sp * rng.randf_range(0.35, 1.0)
		_part(x, y, cos(a) * s, sin(a) * s, life * rng.randf_range(0.6, 1.2), r * rng.randf_range(0.6, 1.3), c, k)

func _ring(x: float, y: float, r0: float, r1: float, life: float, c: Color, w: float) -> void:
	if rings.size() < (24 if low_q else 60):
		rings.append([x, y, r0, r1, life, life, c, w])

func _text(x: float, y: float, s: String, c: Color, size: int) -> void:
	if texts.size() < (20 if low_q else 60):
		texts.append([x, y, s, c, 0.8, size])

func _fx(dt: float) -> void:
	for p in parts:
		p.life -= dt
		p.x += p.vx * dt
		p.y += p.vy * dt
		var f := exp(-4.0 * dt)
		p.vx *= f
		p.vy *= f
	parts = parts.filter(func(p): return p.life > 0)
	for r in rings:
		r[4] -= dt
	rings = rings.filter(func(r): return r[4] > 0)
	for tx in texts:
		tx[4] -= dt
		tx[1] -= 30 * dt
	texts = texts.filter(func(tx): return tx[4] > 0)
	for a in arcs:
		a[1] -= dt
	arcs = arcs.filter(func(a): return a[1] > 0)
	for r in rays:
		r[5] -= dt
	rays = rays.filter(func(r): return r[5] > 0)
	for d in decals:
		d[4] -= dt
	decals = decals.filter(func(d): return d[4] > 0)
	for q in pops:
		q[5] -= dt
	pops = pops.filter(func(q): return q[5] > 0)
	for l in lines:
		l[2] -= dt
	lines = lines.filter(func(l): return l[2] > 0)
	frame_glow = maxf(0.0, frame_glow - dt * 1.2)
	sig_cd -= dt
	banner_t = maxf(0.0, banner_t - dt)
	dark = maxf(0.0, dark - dt * 0.8)
	for d in dying:
		d.t -= dt
		d.next -= dt
		if d.next <= 0 and d.t > 0:
			d.next = 0.1
			var a := rng.randf() * TAU
			var rr: float = rng.randf() * d.r
			var q := Vector2(d.x + cos(a) * rr, d.y + sin(a) * rr)
			_ring(q.x, q.y, 3, 34, 0.3, Color(isle.acc), 4)
			_burst(q.x, q.y, 6, 200, Color(isle.acc), 0.4, 3, 0)
			_burst(q.x, q.y, 3, 160, Color(isle.mk2), 0.5, 3, 1)
			shake = minf(1.0, shake + 0.12)
			Sfx.play("hit", 0.6)
		if d.t <= 0 and d.next > -99:
			d.next = -100
			big_moment(d.x, d.y, Color(isle.acc), 1.0)
			_ring(d.x, d.y, 10, 1100, 1.4, Color(isle.acc), 12)
			_rays(d.x, d.y, 30, d.r, 900, 1.3, Color(1, 1, 1, 0.9), 6)
			_boss_death_sig(d)
			_decal(d.x, d.y, d.r * 2.2, d.r * 1.1, 20.0, Color(isle.ink), 0)
			show_banner(tr("T_BOSS_DOWN"), tr("BOSS_" + Data.BOSSES[isle.boss].id), Color(isle.acc), 2.0)
			Sfx.play("boom")
			Sfx.play("clear")
			Store.buzz(220)
	dying = dying.filter(func(d): return d.t > -0.5)

# ---------- big moments ----------
func _rays(x: float, y: float, n: int, r0: float, r1: float, life: float, c: Color, w: float) -> void:
	if rays.size() < (4 if low_q else 12):
		rays.append([x, y, n, r0, r1, life, life, c, w, rng.randf() * TAU])

func _decal(x: float, y: float, rx: float, ry: float, life: float, c: Color, kind: int) -> void:
	if decals.size() >= (40 if low_q else 90):
		decals.pop_front()
	decals.append([x, y, rx, ry, life, life, c, kind])

func show_banner(s: String, sub: String, c: Color, secs := 1.6) -> void:
	banner = s
	banner_sub = sub
	banner_c = c
	banner_t = secs

## The shared shape of every big moment: stop, slow, flash, rings, rays, a glowing frame.
func big_moment(x: float, y: float, c: Color, power: float) -> void:
	zoom_kick = maxf(zoom_kick, 0.6 + 0.4 * power)
	hitstop = maxf(hitstop, 0.08 + 0.06 * power)
	slowmo = maxf(slowmo, 0.6 + 0.5 * power)
	flash = maxf(flash, 0.4 + 0.4 * power)
	flash_c = Color(1, 0.95, 0.85).lerp(c, 0.25)
	frame_glow = 1.0
	frame_c = c
	shake = minf(1.0, 0.4 + 0.5 * power)
	_ring(x, y, 8, 220 + 500 * power, 0.7 + 0.4 * power, c, 10)
	_ring(x, y, 4, 150 + 260 * power, 0.5 + 0.3 * power, Color(1, 1, 1, 0.9), 5)
	_ring(x, y, 20, 90 + 160 * power, 0.9 + 0.3 * power, Color(c, 0.7), 3)
	_rays(x, y, 10 + int(14 * power), 30, 260 + 420 * power, 0.6 + 0.4 * power, c, 7 + 6 * power)
	_burst(x, y, int(16 + 20 * power), 380 * (0.6 + power), c, 0.8, 3.5, 2)
	_burst(x, y, int(10 + 10 * power), 260, Color(1, 1, 1), 0.5, 2.5, 0)

## Each later boss breaks apart in its own way (shards, drones, crown pieces, feathers).
func _boss_death_sig(d: Dictionary) -> void:
	var bid: int = isle.boss
	var acc := Color(isle.acc)
	for i in 3 + bid / 2:
		_ring(d.x, d.y, 10, 300 + i * 160, 0.9 + i * 0.25, acc if i % 2 == 0 else Color(1, 1, 1, 0.8), 6)
	for i in 16 + bid * 4:
		var a := rng.randf() * TAU
		var sp := rng.randf_range(200, 620)
		_part(d.x, d.y, cos(a) * sp, sin(a) * sp, rng.randf_range(0.7, 1.4), rng.randf_range(5, 10), Color(isle.mk2).lightened(0.2), 1)
	match bid:
		4:
			for i in 4:
				_ring(d.x, d.y, 20, 500, 0.8 + i * 0.2, [acc, Color(0.85, 0.3, 0.25), Color(1, 1, 1), Color(isle.line)][i], 5)
		5:
			for i in 10:
				var a := TAU * i / 10.0
				_line(Vector2(d.x, d.y), Vector2(d.x, d.y) + Vector2(cos(a), sin(a)) * 420, 0.6, acc, 5.0)
		6:
			for i in 30:
				var a := rng.randf() * TAU
				_part(d.x, d.y, cos(a) * 380, sin(a) * 380, 1.2, 4, Color(isle.line), 1)
		7:
			for i in 20:
				var a := rng.randf() * TAU
				_part(d.x, d.y, cos(a) * 300, sin(a) * 300 - 200, 1.6, 7, acc, 1)
		8:
			for i in 40:
				var a := rng.randf() * TAU
				_part(d.x, d.y, cos(a) * 240, sin(a) * 240, 2.0, 4, Color(1, 1, 1, 0.95), 0)
			_rays(d.x, d.y, 48, d.r, 1400, 1.8, acc, 8)

func _line(a: Vector2, b: Vector2, life: float, c: Color, w: float) -> void:
	if lines.size() < (30 if low_q else 80):
		lines.append([a, b, life, life, c, w])

## Each weapon finishes a bot in its own way.
func _kill_fx(e: En, src: String) -> void:
	if low_q and not e.elite and not e.boss:
		return
	var p := Vector2(e.x, e.y)
	var away := (p - Vector2(px, py)).normalized()
	match src:
		"ice", "frost":
			var c := Color(Data.WP.ice.col)
			for i in 6:
				var a := TAU * i / 6.0 + rng.randf() * 0.4
				_line(p, p + Vector2(cos(a), sin(a)) * (e.r + 10), 0.35, c, 2.0)
			_burst(e.x, e.y, 5, 170, c, 0.5, 3, 1)
			_decal(e.x, e.y, e.r * 1.2, e.r * 0.6, 2.0, Color(c, 0.35), 2)
		"flame", "meteor":
			_decal(e.x, e.y, e.r * 1.5, e.r * 0.8, 3.5, Color(isle.ink), 0)
			for i in 5:
				_part(e.x + rng.randf_range(-6, 6), e.y, rng.randf_range(-30, 30), rng.randf_range(-140, -60), rng.randf_range(0.4, 0.8), 2.5, Color(Data.WP.flame.col), 0)
		"saw":
			var a := rng.randf() * TAU
			var d := Vector2(cos(a), sin(a)) * (e.r + 14)
			_line(p - d, p + d, 0.25, Color(1, 1, 1, 0.9), 2.5)
			_line(p - d * 0.6 + Vector2(3, 3), p + d * 0.6 + Vector2(3, 3), 0.25, Color(Data.WP.saw.col), 1.5)
		"gust":
			for i in 3:
				var o := Vector2(-away.y, away.x) * (i - 1) * 7.0
				_line(p + o, p + o + away * 40, 0.3, Color(Data.WP.gust.col, 0.8), 1.5)
		"acid":
			_ring(e.x, e.y, 3, e.r + 12, 0.35, Color(Data.WP.acid.col), 3)
			for i in 4:
				_part(e.x + rng.randf_range(-8, 8), e.y + rng.randf_range(-4, 4), 0, rng.randf_range(-60, -30), 0.6, 2.5, Color(Data.WP.acid.col), 0)
		"chain":
			for i in 3:
				var a := rng.randf() * TAU
				_line(p, p + Vector2(cos(a), sin(a)) * rng.randf_range(14, 26), 0.15, Color(1, 1, 1), 1.5)
		"tgun":
			_part(e.x, e.y, rng.randf_range(-60, 60), -120, 0.5, 2.5, Color(isle.acc), 1)
			_ring(e.x, e.y, 2, 16, 0.2, Color(isle.acc), 2)
		"tpost":
			_ring(e.x, e.y, 4, 30, 0.3, Color(Data.WP.tpost.col), 3)
			_burst(e.x, e.y, 5, 120, Color(isle.mk2), 0.5, 3, 1)
		"fist", "throw", "wall", "ult":
			var c2: Color = ch.col if src == "ult" else Color(1, 1, 1, 0.9)
			_ring(e.x, e.y, 4, e.r + 18, 0.25, c2, 3)
			_burst(e.x, e.y, 4, 200, Color(isle.mk2), 0.4, 3, 1)
		"mark":
			_ring(e.x, e.y, 4, e.r + 16, 0.3, Color(Data.WP.mark.col), 3)
		"bird", "flock":
			for i in 4:
				var a := rng.randf() * TAU
				_part(e.x, e.y, cos(a) * 90, sin(a) * 90 - 40, 0.6, 2.5, Color(Data.WP.bird.col), 1)
		_:
			pass
	if e.elite:
		_rays(e.x, e.y, 10, e.r, e.r + 90, 0.45, Color(isle.acc), 5)
	if (src == ch.w or src == "ult") and sig_cd <= 0.0:
		sig_cd = 0.06
		_hero_sig(e)

var sig_cd := 0.0

## A small mark of the hero on each defeat by the hero's own weapon.
func _hero_sig(e: En) -> void:
	var c: Color = ch.col
	var p := Vector2(e.x, e.y)
	match ch.id:
		"romi", "tae", "mujin":
			_ring(e.x, e.y, 2, e.r + 12, 0.22, c, 4)
		"aida":
			for i in 3:
				_part(e.x, e.y, rng.randf_range(-40, 40), rng.randf_range(-90, -40), 0.6, 3, Color(0.85, 0.3, 0.27), 0)
		"finn", "rin":
			for i in 4:
				var a := TAU * i / 4.0 + 0.4
				_line(p, p + Vector2(cos(a), sin(a)) * (e.r + 8), 0.25, Color(0.85, 0.94, 1.0), 2.0)
		"sun", "juno":
			_line(p - Vector2(e.r + 6, 0), p + Vector2(e.r + 6, 0), 0.2, Color(c, 0.9), 2.0)
		"bora", "dodam":
			_burst(e.x, e.y, 4, 160, Color(isle.mk2).lightened(0.3), 0.5, 3.5, 1)
		"kit":
			_part(e.x, e.y, 0, -70, 0.6, 3.5, Color(0.94, 0.82, 0.44), 1)
		"seo":
			_line(p, p + Vector2(0, -40), 0.3, Color(c, 0.8), 3.0)
		"hana":
			_part(e.x, e.y - 4, 0, -80, 0.5, 4, Color(1.0, 0.55, 0.25), 0)
		"ollie":
			_part(e.x, e.y, rng.randf_range(-60, 60), -60, 0.6, 3, Color(0.18, 0.48, 1.0), 1)
		"mira":
			_ring(e.x, e.y, e.r + 14, 2, 0.25, Color(0.85, 0.3, 0.27), 2)

# ---------- hero ultimate ----------
const ULT_OF := {romi = "quake", sun = "quake", tae = "quake", mujin = "quake", bora = "quake", dodam = "quake", aida = "vortex", mira = "vortex", ollie = "vortex", kit = "vortex", juno = "vortex", finn = "freeze", seo = "freeze", rin = "freeze", hana = "freeze"}

func ult_ready() -> bool:
	return ult >= 1.0 and ult_t <= 0.0 and not over

func use_ult() -> void:
	if not ult_ready():
		return
	ult = 0.0
	ult_kind = ULT_OF.get(ch.id, "quake")
	var c: Color = ch.col
	big_moment(px, py, c, 1.0)
	dark = 0.55
	show_banner(tr("ULT_" + ult_kind), tr("CH_" + ch.id), c, 1.3)
	Sfx.play("jack", 0.7)
	Sfx.play("boom", 0.8)
	Store.buzz(120)
	pinv = maxf(pinv, 1.0)
	_ult_flourish()
	var dm := dmg_mul * _amp() * (1.0 + 0.1 * Data.scale(si))
	match ult_kind:
		"quake":
			_ring(px, py, 10, 520, 0.9, Color(isle.mk2), 14)
			for o in near(px, py, 330):
				var v := Vector2(o.x - px, o.y - py)
				if v.length() < 330:
					var n := v.normalized()
					var fm := 0.3 if o.boss else 1.0
					o.kx += n.x * 760 * fm
					o.ky += n.y * 760 * fm
					o.stun = maxf(o.stun, 0.4)
					damage(o, 26.0 * dm, "ult", n.x, n.y)
			for i in 10:
				var a := TAU * i / 10.0
				_decal(px + cos(a) * 60, py + sin(a) * 60, 30, 14, 4.0, Color(isle.ink), 0)
		"vortex":
			ult_t = 2.6
			ult_x = px
			ult_y = py - 10
		"freeze":
			ult_t = 3.0
			for o in en:
				if absf(o.x - px) < 320 and absf(o.y - py) < 560:
					o.stun = maxf(o.stun, 3.0)
					o.slow = 3.5
			_rays(px, py, 36, 40, 600, 1.0, Color(Data.WP.ice.col), 5)

## Each hero's ultimate gets its own picture on top of the shared effect.
func _ult_flourish() -> void:
	var c: Color = ch.col
	var P := Vector2(px, py)
	match ch.id:
		"romi":
			# three fist prints punched into the ground
			for i in 3:
				var a := TAU * i / 3.0 + 0.5
				_decal(px + cos(a) * 70, py + sin(a) * 70, 22, 18, 5.0, Color(isle.ink), 0)
				_ring(px + cos(a) * 70, py + sin(a) * 70, 4, 60, 0.5, c, 6)
		"aida":
			for i in 24:
				var a := TAU * i / 24.0
				_part(px, py, cos(a) * 260, sin(a) * 260, 0.8, 4, Color(0.85, 0.3, 0.27), 0)
		"finn", "rin":
			for i in 12:
				var a := TAU * i / 12.0
				_line(P + Vector2(cos(a), sin(a)) * 30, P + Vector2(cos(a), sin(a)) * 170, 0.7, Color(0.8, 0.92, 1.0), 3.0)
			if ch.id == "rin":
				for i in 6:
					var a := TAU * i / 6.0
					pops.append([px + cos(a) * 50, py + sin(a) * 50, pr, 0, 1.0, 0.16])
		"sun", "juno":
			for i in 16:
				var a := TAU * i / 16.0
				var o := Vector2(cos(a), sin(a))
				_line(P + o * 40, P + o.rotated(0.5) * 220, 0.5, Color(c, 0.9), 2.0)
		"bora", "dodam":
			for i in 10:
				var a := rng.randf() * TAU
				var d := rng.randf_range(60, 220)
				warns.append({k = "meteor", x = px + cos(a) * d, y = py + sin(a) * d, r = 40.0, t = 0.3 + i * 0.07, mx = 0.6, dmg = 18.0 * dmg_mul, lv = 6})
		"mujin":
			for i in 3:
				_ring(px, py, 20, 120 + i * 60, 0.6 + i * 0.15, Color(isle.mk2).lightened(0.3), 8)
			_rays(px, py, 12, 60, 140, 0.6, Color(isle.line), 10)
		"kit":
			for i in 40:
				var a := rng.randf() * TAU
				var sp := rng.randf_range(150, 480)
				_part(px, py, cos(a) * sp, sin(a) * sp - 160, 1.0, 4, Color(0.94, 0.82, 0.44), 1)
		"seo":
			for i in 8:
				_line(Vector2(px - 30 + i * 8, py + 40), Vector2(px - 30 + i * 8, py - 420), 0.6, Color(c, 0.6), 4.0)
		"hana":
			for i in 3:
				_ring(px, py, 10, 150 + i * 70, 0.5 + i * 0.12, Color(1.0, 0.55, 0.25), 9)
			for i in 20:
				var a := TAU * i / 20.0
				_part(px + cos(a) * 60, py + sin(a) * 60, 0, -90, 0.9, 4, Color(1.0, 0.55, 0.25), 0)
		"ollie":
			for i in 18:
				var a := TAU * i / 18.0
				_part(px, py, cos(a) * 300, sin(a) * 300, 0.9, 4, Color(0.18, 0.48, 1.0), 1)
		"mira":
			for i in 4:
				_ring(px, py, 320 - i * 60, 10, 0.6 + i * 0.1, Color(0.85, 0.3, 0.27), 3)
		"tae":
			for i in 8:
				var a := TAU * i / 8.0
				_decal(px + cos(a) * 90, py + sin(a) * 90, 60, 6, 5.0, Color(isle.ink), 1)
		"kit", "mira":
			pass

func _ult_tick(dt: float) -> void:
	ult = minf(1.0, ult + dt * 0.004)
	if ult_t <= 0:
		return
	ult_t -= dt
	var dm := dmg_mul * _amp() * (1.0 + 0.1 * Data.scale(si))
	match ult_kind:
		"vortex":
			ult_x = lerpf(ult_x, px, dt * 2.0)
			ult_y = lerpf(ult_y, py, dt * 2.0)
			if int(ult_t * 20) % 3 == 0:
				_ring(ult_x, ult_y, 260, 20, 0.35, Color(ch.col, 0.8), 3)
			for o in near(ult_x, ult_y, 280):
				var v := Vector2(ult_x - o.x, ult_y - o.y)
				var d := v.length()
				if d < 280 and d > 1:
					var fm := 0.2 if o.boss else 1.0
					o.x += v.x / d * 220 * dt * fm
					o.y += v.y / d * 220 * dt * fm
					var c: float = o.hitcd.get("ult", 0.0)
					if t > c:
						o.hitcd["ult"] = t + 0.25
						damage(o, 6.0 * dm, "ult", 0, 0)
						heal(0.4)
			if ult_t <= 0:
				big_moment(ult_x, ult_y, ch.col, 0.6)
				for o in near(ult_x, ult_y, 160):
					damage(o, 22.0 * dm, "ult", 0, 0)
					var v2 := Vector2(o.x - ult_x, o.y - ult_y).normalized()
					o.kx += v2.x * 520
					o.ky += v2.y * 520
		"freeze":
			if ult_t <= 0:
				# shatter everything still frozen
				Sfx.play("boom", 1.4)
				big_moment(px, py, Color(Data.WP.ice.col), 0.6)
				for o in en:
					if o.stun > 0 and absf(o.x - px) < 340 and absf(o.y - py) < 580:
						damage(o, 24.0 * dm, "ult", 0, 0)
						_burst(o.x, o.y, 4, 160, Color(Data.WP.ice.col), 0.5, 2.5, 1)

# ---------- slot lever ----------
const PAY := [0, 1, 3, 5]
const COPY := 0.3

func _wslots() -> int:
	return int(M.get("wslots", 6))

func avail(k: String) -> bool:
	var W: Dictionary = Data.WP[k]
	if W.has("hero_only"):
		return k == ch.w
	if M.has("throw_only") and (W.w or W.has("tw")):
		return false
	if M.has("one_weapon") and W.w and k != ch.w:
		return false
	if k == ch.w:
		return true
	if W.has("tw"):
		return U.tw.has(k)
	if W.w:
		return U.w.has(k)
	return U.g.has(k)

func slot_pool() -> Array:
	var ws := 0
	var gs := 0
	for k in wp:
		if Data.WP[k].w:
			ws += 1
		elif not Data.WP[k].has("tw"):
			gs += 1
	var P := []
	for k in Data.WP:
		if not avail(k):
			continue
		var W: Dictionary = Data.WP[k]
		var l := lv(k)
		var mx: int = 6 if W.w else W.max
		if l >= mx:
			continue
		if W.w and l == 5 and lv(W.pair) == 0:
			continue
		if l == 0 and not W.has("tw") and (ws >= _wslots() if W.w else gs >= 5):
			continue
		P.append([k, 3 if l > 0 else 2])
	return P

func roll_reel(P: Array) -> String:
	var s := 0.0
	for p in P:
		s += p[1]
	var r := rng.randf() * s
	for p in P:
		r -= p[1]
		if r <= 0:
			return p[0]
	return P[0][0]

func slot_roll() -> Array:
	var P := slot_pool()
	if P.is_empty():
		return []
	slots += 1
	var res := [roll_reel(P)]
	res.append(res[0] if rng.randf() < COPY else roll_reel(P))
	res.append(res[rng.randi() % 2] if rng.randf() < COPY else roll_reel(P))
	return res

func slot_target(k: String, n: int) -> int:
	var W: Dictionary = Data.WP[k]
	var l := lv(k)
	if n >= 3:
		if W.w:
			return 6 if l >= 3 else 5
		return W.max
	var tg: int = l + PAY[n]
	if W.w:
		tg = 6 if (tg >= 6 and lv(W.pair) > 0) else mini(5, tg)
	else:
		tg = mini(W.max, tg)
	return tg

func grant(k: String, n: int) -> int:
	var W: Dictionary = Data.WP[k]
	var l := lv(k)
	var tg := slot_target(k, n)
	var over_n = l + PAY[n] - tg
	wp[k] = tg
	if k == "armor":
		var d := tg - l
		pmax += 25 * d
		php = minf(pmax, php + 45 * d)
	if over_n > 0:
		heal(15 * over_n)
	if n >= 2:
		var big := n == 3
		if big:
			jack += 1
			big_moment(px, py, Color(isle.acc), 1.0)
			# coins of light raining outward
			for i in 30:
				var a := rng.randf() * TAU
				var sp := rng.randf_range(160, 520)
				_part(px, py, cos(a) * sp, sin(a) * sp - 120, rng.randf_range(0.6, 1.1), rng.randf_range(3, 5), Color(isle.acc), 1)
			show_banner(tr("L_JACK"), tr("W_" + k), Color(isle.acc), 1.3)
			Sfx.play("jack")
			Store.buzz(90)
		else:
			flash = 0.35
			flash_c = Color(1, 0.96, 0.86)
			_ring(px, py, pr, 260, 0.6, Color(isle.acc), 6)
			Sfx.play("jack", 0.8)
		shake = 0.5 if big else 0.25
	if W.w and tg == 6 and l < 6:
		big_moment(px, py, Color(W.col), 1.0)
		_rays(px, py, 8, 10, 900, 1.2, Color(1, 1, 1, 0.8), 3)
		show_banner(tr("T_EVOLVE"), tr("W_" + k + "_EV"), Color(W.col), 1.8)
		Sfx.play("level", 0.8)
	return tg - l

func bot_pick(res: Array) -> String:
	var best := ""
	var bs := -1.0
	for k in res:
		var n := res.count(k)
		var W: Dictionary = Data.WP[k]
		var s := n * 10.0 + (3.0 if W.w else 1.0) + lv(k) * 0.5
		if W.has("tw"):
			s -= 2.0
		if s > bs:
			bs = s
			best = k
	return best

# ---------- bot (for balance measurement) ----------
func _bot_dir() -> Vector2:
	if ult_ready() and (near(px, py, 160).size() >= 14 or (boss != null and not boss.dead and boss.land <= 0)):
		use_ult()
	var v := Vector2.ZERO
	for e in near(px, py, 190):
		var d := Vector2(px - e.x, py - e.y)
		var l := maxf(8.0, d.length() - e.r)
		var w := 1.0 if not e.boss else 4.0
		if e.b == "bomb" and e.st == 1:
			w = 5.0
		v += d.normalized() * w * 900.0 / (l * l)
	if boss != null and not boss.dead:
		var d := Vector2(px - boss.x, py - boss.y)
		if d.length() < 220:
			v += d.normalized() * 1.2
	for w in warns:
		if w.k == "circle" or w.k == "land" or w.k == "strike":
			var d := Vector2(px - w.x, py - w.y)
			if d.length() < w.r + 30:
				v += d.normalized() * 4.0
		elif w.k == "line" and (w.dmg > 0 or w.has("then_charge") or w.has("owner")):
			var a := Vector2(w.x, w.y)
			var b: Vector2 = a + Vector2(w.ax, w.ay) * w.l
			var q := Geometry2D.get_closest_point_to_segment(Vector2(px, py), a, b)
			var d := Vector2(px, py) - q
			if d.length() < w.w + 30:
				v += (d.normalized() if d.length() > 1 else Vector2(-w.ay, w.ax)) * 4.0
		elif w.k == "hook":
			v += Vector2(px - w.x, py - w.y).normalized() * 3.0
	for m in mines:
		var d := Vector2(px - m[0], py - m[1])
		if d.length() < 60:
			v += d.normalized() * 2.0
	for p in pr_list:
		if p.enemy:
			var d := Vector2(px - p.x, py - p.y)
			if d.length() < 70:
				v += Vector2(-p.vy, p.vx).normalized() * signf(Vector2(-p.vy, p.vx).dot(d)) * 1.5
	# human-like play: when not pressed, keep close to a stone so pushed bots slam into it
	if wall_bot and v.length() < 1.2:
		var best_w := Rect2()
		var bdw := 1e9
		for w in walls:
			var R: Rect2 = w
			if R.size.y >= AH:
				continue
			var dd := R.get_center().distance_squared_to(Vector2(px, py))
			if dd < bdw:
				bdw = dd
				best_w = R
		if bdw < 1e9:
			var c0 := best_w.get_center()
			var away := (Vector2(px, py) - c0).normalized()
			if away == Vector2.ZERO:
				away = Vector2(0, 1)
			var want := c0 + away * (best_w.size.length() * 0.5 + 45.0)
			var to := want - Vector2(px, py)
			if to.length() > 16:
				v += to.normalized() * 0.8
	# drift toward orbs when safe, and away from the arena edge
	if v.length() < 0.6:
		var best: Pk = null
		var bd := 1e9
		for p in pk:
			var d := Vector2(p.x - px, p.y - py).length_squared()
			if d < bd:
				bd = d
				best = p
		if best:
			v += Vector2(best.x - px, best.y - py).normalized() * 0.5
	var A := arena_rect()
	var c := A.get_center()
	var edge := minf(minf(px - A.position.x, A.end.x - px), minf(py - A.position.y, A.end.y - py))
	if edge < 120:
		v += (c - Vector2(px, py)).normalized() * (120 - edge) / 60.0
	for w in walls:
		var R: Rect2 = w
		if R.size.y >= AH:
			continue
		var q := Vector2(clampf(px, R.position.x, R.end.x), clampf(py, R.position.y, R.end.y))
		var d := Vector2(px, py) - q
		if d.length() < 40 and d.length() > 0.1:
			v += d.normalized() * 0.8
	if M.has("still") and v.length() < 0.6:
		return Vector2.ZERO
	if M.has("move_fire") and v.length() < 0.3:
		v = Vector2(cos(t * 0.8), sin(t * 0.8)) * 0.6
	return v.limit_length(1.0)

# ---------- drawing ----------
## the see-through bot of the first-island wall demo
func _ghost(ci: CanvasItem, sh: PackedVector2Array, pos: Vector2, rot: float, sc: Vector2, fill: Color, edge: Color) -> void:
	ci.draw_set_transform(pos, rot, sc)
	ci.draw_colored_polygon(sh, fill)
	var ring := sh.duplicate()
	ring.append(sh[0])
	ci.draw_polyline(ring, edge, 1.5 / sc.x)
	ci.draw_set_transform(Vector2.ZERO)

func _draw() -> void:
	var td := Time.get_ticks_usec()
	_draw_all()
	if perf_mode:
		prof["draw"] = prof.get("draw", 0) + Time.get_ticks_usec() - td

func _draw_all() -> void:
	var ink := Color(isle.ink)
	var line := Color(isle.line)
	var acc := Color(isle.acc)
	var red := Color(0.85, 0.3, 0.25)
	if perf_mode: _pm("ground_marks_scorc")
	# ground marks: scorch, frost, cracks
	for d in decals:
		var k: float = clampf(d[4] / d[5] * 2.0, 0.0, 1.0)
		var c: Color = d[6]
		var pts := PackedVector2Array()
		for j in 10:
			var a := TAU * j / 10.0
			var wob := 0.85 + 0.15 * sin(a * 3.0 + d[0])
			pts.append(Vector2(d[0] + cos(a) * d[2] * wob, d[1] + sin(a) * d[3] * wob))
		if d[7] == 1:
			ci_crack(d, c, k)
		else:
			draw_colored_polygon(pts, Color(c, c.a * 0.55 * k))
	for a in acid:
		_draw_acid(a)
	if perf_mode: _pm("telegraphs")
	# telegraphs
	for w in warns:
		var k: float = 1.0 - w.t / maxf(0.01, w.mx)
		match w.k:
			"circle", "land", "strike":
				draw_circle(Vector2(w.x, w.y), w.r, Color(red, 0.12 + 0.2 * k))
				draw_arc(Vector2(w.x, w.y), w.r, 0, TAU, 40, Color(red, 0.8), 2.0)
				draw_arc(Vector2(w.x, w.y), w.r * (1.0 - k), 0, TAU, 32, Color(red, 0.6), 1.5)
				if w.has("late"):
					for i in 8:
						var a := t * 2.5 + TAU * i / 8.0
						var o := Vector2(cos(a), sin(a))
						draw_line(Vector2(w.x, w.y) + o * w.r, Vector2(w.x, w.y) + o * (w.r + 10 + 6 * k), Color(red, 0.9), 2.5)
			"meteor":
				draw_circle(Vector2(w.x, w.y), w.r * (0.4 + 0.6 * k), Color(ink, 0.35))
				draw_arc(Vector2(w.x, w.y), w.r, 0, TAU, 32, Color(Data.WP.meteor.col, 0.6), 1.2)
				var my: float = w.y - 300.0 * (1.0 - k)
				draw_circle(Vector2(w.x + 60 * (1.0 - k), my), 9 + w.lv, Data.WP.meteor.col)
			"line":
				var a := Vector2(w.x, w.y)
				var b: Vector2 = a + Vector2(w.ax, w.ay) * w.l
				draw_line(a, b, Color(red, 0.15 + 0.25 * k), w.w)
				draw_line(a, b, Color(red, 0.8), 1.5)
				if w.has("late"):
					var dirv: Vector2 = (b - a).normalized()
					var side: Vector2 = Vector2(-dirv.y, dirv.x) * float(w.w) * 0.4
					for i in 6:
						var q: Vector2 = a.lerp(b, fmod(i / 6.0 + t * 0.8, 1.0))
						draw_polyline(PackedVector2Array([q - dirv * 8 + side, q, q - dirv * 8 - side]), Color(red, 0.9), 2.0)
			"hook":
				draw_line(Vector2(w.x, w.y), Vector2(px, py), Color(red, 0.8), 2.0)
			"supply":
				draw_arc(Vector2(w.x, w.y), w.r, 0, TAU, 32, Color(acc, 0.9), 2.0)
				draw_circle(Vector2(w.x, w.y), w.r * k, Color(ink, 0.3))
				var cy: float = w.y - 260.0 * (1.0 - k)
				draw_rect(Rect2(w.x - 12, cy - 9, 24, 18), acc)
				draw_rect(Rect2(w.x - 12, cy - 9, 24, 18), ink, false, 1.5)
	for m in mines:
		draw_circle(Vector2(m[0], m[1]), 8, ink)
		var blink: bool = int(t * 4.0 + m[0]) % 2 == 0
		draw_circle(Vector2(m[0], m[1]), 3, red if blink and m[2] <= 0 else Color(line, 0.6))
	if perf_mode: _pm("pickups")
	# pickups
	for p in pk:
		match p.k:
			0:
				pass  # orbs are one MultiMesh (orb_mm)
			1:
				draw_rect(Rect2(p.x - 6, p.y - 2, 12, 4), Color(0.6, 0.85, 0.6))
				draw_rect(Rect2(p.x - 2, p.y - 6, 4, 12), Color(0.6, 0.85, 0.6))
			2:
				draw_rect(Rect2(p.x - 3.5, p.y - 3.5, 7, 7), Color(isle.mk2).lightened(0.2))
			3:
				var bob := sin(t * 4.0) * 2.0
				draw_rect(Rect2(p.x - 12, p.y - 9 + bob, 24, 18), acc)
				draw_rect(Rect2(p.x - 12, p.y - 9 + bob, 24, 18), ink, false, 1.5)
				draw_line(Vector2(p.x - 12, p.y - 2 + bob), Vector2(p.x + 12, p.y - 2 + bob), ink, 1.5)
			4:
				draw_arc(Vector2(p.x, p.y), 7, PI, TAU, 12, acc, 3)
	if perf_mode: _pm("turrets")
	# turrets
	for tw in tws:
		match tw.k:
			"tgun":
				draw_rect(Rect2(tw.x - 11, tw.y - 11, 22, 22), Color(isle.mk2))
				draw_rect(Rect2(tw.x - 11, tw.y - 11, 22, 22), ink, false, 1.5)
				draw_circle(Vector2(tw.x, tw.y), 5, ink)
			"tpost":
				draw_colored_polygon(PackedVector2Array([Vector2(tw.x, tw.y - 18), Vector2(tw.x + 9, tw.y + 8), Vector2(tw.x - 9, tw.y + 8)]), Color(isle.mk2))
				draw_circle(Vector2(tw.x, tw.y - 4), 3, acc)
			"twall":
				var a := Vector2(tw.x - tw.ax * tw.len / 2, tw.y - tw.ay * tw.len / 2)
				var b := Vector2(tw.x + tw.ax * tw.len / 2, tw.y + tw.ay * tw.len / 2)
				draw_line(a, b, Color(isle.mk2), 10)
				draw_line(a, b, ink, 1.5)
		if tw.hp < tw.mhp:
			draw_line(Vector2(tw.x - 12, tw.y + 16), Vector2(tw.x - 12 + 24 * tw.hp / tw.mhp, tw.y + 16), line, 2)
	if perf_mode: _pm("")

func _draw_over(ci: CanvasItem) -> void:
	var ink := Color(isle.ink)
	var line := Color(isle.line)
	var acc := Color(isle.acc)
	var red := Color(0.85, 0.3, 0.25)
	if perf_mode: _pm("enemies")
	# enemies
	for e in en:
		var hop := 0.0
		if e.land > 0:
			hop = -e.land * 260.0
			ci.draw_circle(Vector2(e.x, e.y), e.r * (1.0 - e.land * 0.4), Color(ink, 0.3))
		if low_q and not e.boss and not e.elite and e.b != "bomb" and e.b != "refl" and e.mark <= 0:
			continue
		match e.b:
			"bomb":
				if e.st == 1 and int(e.st_t * 10) % 2 == 0:
					ci.draw_circle(Vector2(e.x, e.y - e.r), 3, red)
				else:
					ci.draw_line(Vector2(e.x, e.y - e.r), Vector2(e.x + 3, e.y - e.r - 6), line, 1.2)
			"shoot":
				ci.draw_line(Vector2(e.x, e.y), Vector2(e.x + e.face * e.r * 1.4, e.y - 2), line, 2.0)
			"shield":
				var fx := clampf((px - e.x) * 0.1, -1, 1)
				ci.draw_line(Vector2(e.x + fx * e.r * 1.2, e.y - e.r), Vector2(e.x + fx * e.r * 1.2, e.y + e.r), line, 3.0)
			"refl":
				if e.st == 1:
					ci.draw_arc(Vector2(e.x, e.y), e.r + 4, 0, TAU, 20, Color(1, 1, 1, 0.8), 2.0)
			"cmd":
				ci.draw_line(Vector2(e.x, e.y - e.r), Vector2(e.x, e.y - e.r - 14), line, 1.2)
				ci.draw_rect(Rect2(e.x, e.y - e.r - 14, 9, 6), acc)
			"guard":
				ci.draw_arc(Vector2(e.x, e.y), 70, 0, TAU, 32, Color(line, 0.18), 1.0)
			"blink":
				if e.st == 1:
					ci.draw_arc(Vector2(e.x, e.y), e.r + 6, 0, TAU, 16, Color(line, 0.9), 1.5)
			"eng":
				ci.draw_line(Vector2(e.x - e.r, e.y + 2), Vector2(e.x - e.r - 5, e.y + 8), line, 1.5)
				ci.draw_line(Vector2(e.x + e.r, e.y + 2), Vector2(e.x + e.r + 5, e.y + 8), line, 1.5)
			"trap":
				ci.draw_rect(Rect2(e.x - 3, e.y + e.r * 0.3, 6, 4), red)
		if e == bounty:
			ci.draw_arc(Vector2(e.x, e.y), e.r + 9 + sin(t * 6.0) * 2.0, 0, TAU, 24, acc, 2.0)
		if e.mark > 0:
			ci.draw_arc(Vector2(e.x, e.y), e.r + 5, 0, TAU, 16, Color(Data.WP.mark.col), 1.5)
		if e.stun > 0 and not e.boss:
			ci.draw_arc(Vector2(e.x, e.y - e.r - 4), 4, 0, TAU, 8, Color(line, 0.8), 1.0)
		if e.boss and e.land <= 0:
			var w := 120.0
			ci.draw_rect(Rect2(e.x - w / 2, e.y - e.r - 16, w, 5), Color(ink, 0.8))
			ci.draw_rect(Rect2(e.x - w / 2, e.y - e.r - 16, w * maxf(0.0, e.hp / e.mhp), 5), acc)
			if e.st == 1:
				ci.draw_arc(Vector2(e.x, e.y), e.r + 10 + 30 * e.st_t, 0, TAU, 40, Color(red, 0.7), 2.0)
		elif e.elite:
			ci.draw_line(Vector2(e.x - e.r, e.y - e.r - 6), Vector2(e.x - e.r + 2 * e.r * e.hp / e.mhp, e.y - e.r - 6), acc, 2.0)
	if perf_mode: _pm("player")
	# player
	_draw_player(ci)
	if perf_mode: _pm("weapons_that_live_")
	# weapons that live around the player
	if wp.has("saw"):
		var l := lv("saw")
		var n: int = [2, 3, 3, 4, 4, 6][l - 1]
		var R := (70.0 if l < 5 else 92.0) * _area() * (1.25 if l >= 6 else 1.0)
		for i in n:
			var a := saw_a + TAU * i / n
			var c := Vector2(px + cos(a) * R, py + sin(a) * R)
			var pts := PackedVector2Array()
			for j in 8:
				var aa := a * 3.0 + TAU * j / 8.0
				pts.append(c + Vector2(cos(aa), sin(aa)) * (11.0 if j % 2 == 0 else 6.0))
			ci.draw_colored_polygon(pts, Color(Data.WP.saw.col))
			ci.draw_circle(c, 2.5, ink)
			if l >= 3:
				ci.draw_arc(Vector2(px, py), R, a - 0.5, a, 8, Color(Data.WP.saw.col, 0.25), 3.0)
	if wp.has("flock"):
		for i in flock_n:
			var a := saw_a * (1.0 + (i % 3) * 0.2) + TAU * i / flock_n
			var R := 50.0 + (i % 4) * 22.0
			var c := Vector2(px + cos(a) * R, py + sin(a) * R)
			_chev(ci, c, a + PI / 2, 7.0, Color(Data.WP.flock.col))
	if perf_mode: _pm("projectiles")
	# projectiles
	for p in pr_list:
		var pos := Vector2(p.x, p.y)
		var ang := atan2(p.vy, p.vx)
		# the hero's own weapon leaves a tail in the hero's colour
		if p.k == ch.w and not p.enemy and not low_q:
			var back := Vector2(cos(ang), sin(ang)) * 16.0
			ci.draw_line(pos - back * 1.6, pos - back * 0.4, Color(ch.col, 0.55), 3.0)
		var c: Color = red if p.enemy else (Data.WP[p.k].col if Data.WP.has(p.k) else Color.WHITE)
		var g := 1.0 + 0.08 * (p.lv - 1)
		match p.k:
			"fist":
				ci.draw_arc(pos, p.r, ang - 1.1, ang + 1.1, 12, c, 4.0 * g)
				ci.draw_arc(pos, p.r * 0.6, ang - 0.9, ang + 0.9, 10, Color(c, 0.5), 2.0)
			"ice", "lance", "tgun":
				var L := (34.0 if p.k == "lance" else 14.0) * g
				ci.draw_line(pos - Vector2(cos(ang), sin(ang)) * L, pos, Color(c, 0.35), 4.0 * g)
				ci.draw_line(pos - Vector2(cos(ang), sin(ang)) * L * 0.6, pos + Vector2(cos(ang), sin(ang)) * 4, c, 2.0 * g)
			"bird":
				_chev(ci, pos, ang, 8.0 * g, c)
			"disc":
				ci.draw_circle(pos, p.r, c)
				ci.draw_arc(pos, p.r, 0, TAU, 12, ink, 1.2)
				ci.draw_line(pos - Vector2(p.r, 0).rotated(p.t * 20), pos + Vector2(p.r, 0).rotated(p.t * 20), ink, 1.2)
			"boomer":
				var a2 := p.t * 16.0
				ci.draw_arc(pos, p.r, a2, a2 + 2.2, 10, c, 4.0)
			"throw":
				var pts := PackedVector2Array()
				for j in 7:
					var aa := p.t * 9.0 + TAU * j / 7.0
					pts.append(pos + Vector2(cos(aa), sin(aa)) * p.r * (0.8 + 0.25 * ((j * 37) % 5) / 5.0))
				ci.draw_colored_polygon(pts, Color(isle.mk2).lightened(0.2))
				ci.draw_polyline(pts, ink, 1.5)
			_:
				ci.draw_circle(pos, p.r, Color(c, 0.35))
				ci.draw_circle(pos, p.r * 0.55, c)
	if ult_t > 0 and ult_kind == "vortex":
		for i in 3:
			ci.draw_arc(Vector2(ult_x, ult_y), 40 + i * 50 + fmod(t * 120.0, 50.0), t * 4.0 + i, t * 4.0 + i + 4.0, 24, Color(ch.col, 0.7 - i * 0.2), 4.0 - i)
		ci.draw_circle(Vector2(ult_x, ult_y), 14, Color(ch.col, 0.8))
	if perf_mode: _pm("first_islands_the_")
	# first islands, until the first wall hit: the nearest stone glows softly and a see-through bot
	# shows the trick on a loop: kicked from the player's side, it slams into the stone and bursts
	if si <= 1 and wall_hits == 0 and t > 5.0 and not bot:
		var best := Rect2()
		var bd := 1e9
		for w in walls:
			var R: Rect2 = w
			if R.size.y >= AH:
				continue
			var dd := R.get_center().distance_squared_to(Vector2(px, py))
			if dd < bd:
				bd = dd
				best = R
		if bd < 1e9:
			var ph := fmod(t - 5.0, 1.5)
			var hitk := clampf(1.0 - (ph - 0.5) / 0.4, 0.0, 1.0) if ph >= 0.5 else 0.0
			# soft glow hugging the stone: a few faint outlines, breathing slowly, brighter on impact
			var br := 0.75 + 0.25 * sin(t * 2.4)
			for i in 3:
				ci.draw_rect(best.grow(2.0 + i * 3.0), Color(acc, (0.34 - i * 0.1) * br + hitk * (0.4 - i * 0.1)), false, 2.5)
			var c0 := best.get_center()
			var h := best.size * 0.5
			var u := Vector2(px, py) - c0
			if u.length() < 1.0:
				u = Vector2(0, 1)
			u = u.normalized()
			var te := minf(h.x / maxf(absf(u.x), 0.001), h.y / maxf(absf(u.y), 0.001))
			var edge := c0 + u * te
			var gr := 14.0
			var hit := edge + u * gr
			var start := edge + u * 100.0
			var rot := u.angle() - PI / 2.0
			var sh0: PackedVector2Array = shape_cache[0]
			var gcol := Color(ink, 0.42)
			var gline := Color(1, 1, 1, 0.6)
			if ph < 0.2:
				# the kick: a short arc behind the bot, on the player's side
				var k := ph / 0.2
				ci.draw_arc(start + u * 20.0, 15.0 + k * 6.0, (-u).angle() - 0.9, (-u).angle() + 0.9, 10, Color(1, 1, 1, 0.55 * (1.0 - k)), 3.0)
				_ghost(ci, sh0, start, rot, Vector2(gr, gr), gcol, gline)
			elif ph < 0.5:
				# flying fast into the stone, with speed lines
				var k := (ph - 0.2) / 0.3
				var q := start.lerp(hit, k * k)
				for j in 3:
					var off := Vector2(-u.y, u.x) * (j - 1) * 6.0
					ci.draw_line(q + u * (gr + 2.0) + off, q + u * (gr + 10.0 + 22.0 * k) + off, Color(1, 1, 1, 0.35), 2.0)
				_ghost(ci, sh0, q, rot, Vector2(gr, gr), gcol, gline)
			elif ph < 0.9:
				# the slam: the bot squashes and flashes, a ring and sparks burst from the stone
				var k := (ph - 0.5) / 0.4
				_ghost(ci, sh0, hit, rot, Vector2(gr * 1.35, gr * 0.6), Color(1, 1, 1, 0.8 * (1.0 - k)) if k < 0.35 else Color(gcol, gcol.a * (1.0 - k)), Color(gline, gline.a * (1.0 - k)))
				ci.draw_arc(edge, 10.0 + k * 40.0, 0, TAU, 24, Color(acc, 0.95 * (1.0 - k)), 4.0)
				for j in 9:
					var aa := u.angle() + (j - 4) * 0.36
					var dv := Vector2(cos(aa), sin(aa))
					ci.draw_line(edge + dv * (8.0 + k * 20.0), edge + dv * (20.0 + k * 34.0), Color(1, 1, 1, 0.9 * (1.0 - k)), 2.5)
	if perf_mode: _pm("boss_shells_breaki")
	# boss shells breaking apart
	for d in dying:
		if d.t > 0:
			var sh: PackedVector2Array = shape_cache[d.sh] if shape_cache.has(d.sh) else shape_cache[9]
			ci.draw_set_transform(Vector2(d.x + randf_range(-3, 3), d.y + randf_range(-3, 3)), 0.0, Vector2(d.r * d.face, d.r))
			var wf: float = 0.5 + 0.5 * sin(d.t * 40.0)
			ci.draw_colored_polygon(sh, ink.lerp(Color.WHITE, wf))
			ci.draw_set_transform(Vector2.ZERO)
	if perf_mode: _pm("light_rays_of_big_")
	# a defeated bot swells white and fades
	for q in pops:
		var k: float = 1.0 - q[5] / 0.16
		var sh2: PackedVector2Array = shape_cache[q[3]]
		ci.draw_set_transform(Vector2(q[0], q[1]), 0.0, Vector2(q[2] * q[4] * (1.0 + 0.6 * k), q[2] * (1.0 + 0.3 * k)))
		ci.draw_colored_polygon(sh2, Color(1, 1, 1, 0.85 * (1.0 - k)))
		ci.draw_set_transform(Vector2.ZERO)
	# light rays of big moments
	for r in rays:
		var k: float = 1.0 - r[5] / r[6]
		var rad: float = lerpf(r[3], r[4], 1.0 - pow(1.0 - k, 2.5))
		var c: Color = Color(r[7], (1.0 - k) * 0.75)
		for i in int(r[2]):
			var a: float = r[9] + TAU * i / r[2]
			var dir := Vector2(cos(a), sin(a))
			var nrm := Vector2(-dir.y, dir.x)
			var p0 := Vector2(r[0], r[1]) + dir * rad * 0.35
			var p1 := Vector2(r[0], r[1]) + dir * rad
			var w: float = r[8] * (1.0 - k * 0.5)
			ci.draw_colored_polygon(PackedVector2Array([p0 - nrm * w * 0.3, p1 - nrm * w * 0.1, p1 + nrm * w * 0.1, p0 + nrm * w * 0.3]), c)
	for l in lines:
		var k: float = l[2] / l[3]
		ci.draw_line(l[0], l[1], Color(l[4], l[4].a * k), l[5])
	if perf_mode: _pm("lightning")
	# lightning
	for a in arcs:
		var pts: Array = a[0]
		for i in pts.size() - 1:
			var p0: Vector2 = pts[i]
			var p1: Vector2 = pts[i + 1]
			var seg := PackedVector2Array([p0])
			for j in range(1, 5):
				var q := p0.lerp(p1, j / 5.0) + Vector2(randf_range(-7, 7), randf_range(-7, 7))
				seg.append(q)
			seg.append(p1)
			ci.draw_polyline(seg, Color(Data.WP.chain.col), 3.0 if a[2] else 2.0)
			ci.draw_polyline(seg, Color(1, 1, 1, 0.8), 1.0)
	if perf_mode: _pm("particles_and_ring")
	# particles and rings
	for p in parts:
		if dbg_noparts:
			break
		var k: float = p.life / p.mx
		var c: Color = Color(p.c, k)
		if p.k == 1 or low_q:
			var rr: float = p.r * (0.5 + 0.5 * k) if p.k != 1 else p.r
			ci.draw_rect(Rect2(p.x - rr / 2, p.y - rr / 2, rr, rr), c)
		else:
			ci.draw_circle(Vector2(p.x, p.y), p.r * (0.5 + 0.5 * k), c)
	for r in rings:
		var k: float = 1.0 - r[4] / r[5]
		var rad: float = lerpf(r[2], r[3], 1.0 - pow(1.0 - k, 3))
		ci.draw_arc(Vector2(r[0], r[1]), rad, 0, TAU, 48, Color(r[6], (1.0 - k) * 0.9), r[7] * (1.0 - k * 0.6))
	for tx in texts:
		if dbg_notext:
			break
		var a: float = minf(1.0, tx[4] * 3.0)
		ci.draw_string(font, Vector2(tx[0] - 100, tx[1]), tx[2], HORIZONTAL_ALIGNMENT_CENTER, 200, tx[5], Color(tx[3], a))

	if perf_mode: _pm("")

func _draw_acid(a: Dictionary) -> void:
	var c := Color(Data.WP.acid.col)
	var k: float = clampf(a.life / 0.4, 0.0, 1.0) * clampf((a.mx - a.life) / 0.2 + 0.3, 0.0, 1.0)
	var pts := PackedVector2Array()
	for j in 14:
		var an := TAU * j / 14.0
		var wob := 0.88 + 0.12 * sin(an * 3.0 + t * 2.0 + a.x)
		pts.append(Vector2(a.x + cos(an) * a.r * wob, a.y + sin(an) * a.r * 0.62 * wob))
	draw_colored_polygon(pts, Color(c, 0.28 * k))
	var q := pts.duplicate()
	q.append(pts[0])
	draw_polyline(q, Color(c, 0.8 * k), 1.5)
	if not low_q:
		for j in 3:
			var bt := fmod(t * 1.3 + j * 0.37 + a.x * 0.01, 1.0)
			var bx: float = a.x + sin(j * 2.1 + a.y) * a.r * 0.5
			draw_arc(Vector2(bx, a.y - bt * 10.0), 2.0 + bt * 3.0, 0, TAU, 8, Color(c, (1.0 - bt) * k), 1.2)

func ci_crack(d: Array, c: Color, k: float) -> void:
	var p := Vector2(d[0], d[1])
	var a := float(d[0]) * 0.1
	draw_line(p, p + Vector2(cos(a), sin(a)) * d[2], Color(c, 0.6 * k), 2.0)
	draw_line(p, p + Vector2(cos(a + 2.2), sin(a + 2.2)) * d[2] * 0.7, Color(c, 0.6 * k), 1.5)

var _pm_k := ""
var _pm_t := 0
func _pm(k: String) -> void:
	var now := Time.get_ticks_usec()
	if _pm_k != "":
		prof["d_" + _pm_k] = prof.get("d_" + _pm_k, 0) + now - _pm_t
	_pm_k = k
	_pm_t = now

func _chev(ci: CanvasItem, c: Vector2, a: float, s: float, col: Color) -> void:
	var f := Vector2(cos(a), sin(a))
	var n := Vector2(-f.y, f.x)
	ci.draw_colored_polygon(PackedVector2Array([c + f * s, c - f * s * 0.5 + n * s, c - f * s * 0.1, c - f * s * 0.5 - n * s]), col)

func _draw_player(ci: CanvasItem) -> void:
	var c: Color = ch.col
	var ink := Color(isle.ink)
	var s := pr / 12.0
	var bob := sin(t * 12.0) * 1.5 if pmoving else 0.0
	if pinv > 0 and int(pinv * 20) % 2 == 0:
		c = Color(c, 0.4)
	# Rin leaves afterimages; Seoha glows while standing still
	if ch.id == "rin":
		for i in ghost.size():
			var gp: Vector2 = ghost[i]
			draw_hero(ci, ch.id, gp, s, Color(c, 0.12 + 0.05 * i), Color(ink, 0.0), pdirx, pdiry, t)
	if ch.id == "seo" and still_t > 0.4:
		var k := minf(1.0, (still_t - 0.4) * 2.0)
		ci.draw_arc(Vector2(px, py), pr + 10 + 3 * sin(t * 5.0), 0, TAU, 28, Color(c, 0.7 * k), 2.5)
		ci.draw_arc(Vector2(px, py), pr + 20, 0, TAU, 28, Color(c, 0.3 * k), 1.5)
	draw_hero(ci, ch.id, Vector2(px, py + bob), s, c, ink, pdirx, pdiry, t)
	if pull_t > 0:
		ci.draw_arc(Vector2(px, py), pr + 8, 0, TAU, 20, Color(0.85, 0.3, 0.25, 0.8), 2.0)

## Fifteen silhouettes: body shape, head and one big accessory each. Used in play and on the character screen.
const BODY := {
	romi = [Vector2(-10, -3), Vector2(10, -3), Vector2(12, 13), Vector2(-12, 13)],
	aida = [Vector2(-6, -3), Vector2(6, -3), Vector2(13, 14), Vector2(-13, 14)],
	finn = [Vector2(-8, -4), Vector2(8, -4), Vector2(8, 14), Vector2(-8, 14)],
	sun = [Vector2(-11, 0), Vector2(11, 0), Vector2(12, 12), Vector2(-12, 12)],
	bora = [Vector2(-9, -2), Vector2(9, -2), Vector2(10, 12), Vector2(-10, 12)],
	juno = [Vector2(-7, -4), Vector2(9, -4), Vector2(5, 14), Vector2(-9, 14)],
	mujin = [Vector2(-12, -2), Vector2(12, -2), Vector2(12, 12), Vector2(-12, 12)],
	kit = [Vector2(-9, -3), Vector2(9, -3), Vector2(7, 13), Vector2(-7, 13)],
	seo = [Vector2(-5, -4), Vector2(5, -4), Vector2(7, 16), Vector2(-7, 16)],
	hana = [Vector2(-8, -3), Vector2(8, -3), Vector2(11, 12), Vector2(-11, 12)],
	ollie = [Vector2(-9, -3), Vector2(9, -3), Vector2(9, 13), Vector2(-9, 13)],
	mira = [Vector2(-8, -3), Vector2(8, -3), Vector2(12, 13), Vector2(-12, 13)],
	tae = [Vector2(-14, -4), Vector2(14, -4), Vector2(13, 14), Vector2(-13, 14)],
	dodam = [Vector2(-10, -3), Vector2(10, -3), Vector2(10, 14), Vector2(-10, 14)],
	rin = [Vector2(-6, -3), Vector2(6, -3), Vector2(9, 13), Vector2(-9, 13)],
}

static func draw_hero(ci: CanvasItem, id: String, p: Vector2, s: float, c: Color, ink: Color, dx: float, dy: float, tt: float) -> void:
	var dark := c.darkened(0.45)
	var pts := PackedVector2Array()
	for v in BODY.get(id, BODY.romi):
		pts.append(p + v * s)
	ci.draw_colored_polygon(pts, c)
	if ink.a > 0:
		var q := pts.duplicate()
		q.append(pts[0])
		ci.draw_polyline(q, ink, 1.5)
	var hr := 8.0 if id != "tae" else 9.0
	if id == "seo" or id == "rin":
		hr = 7.0
	var hp := p + Vector2(0, -10) * s
	ci.draw_circle(hp, hr * s, c.lightened(0.15))
	if ink.a > 0:
		ci.draw_arc(hp, hr * s, 0, TAU, 20, ink, 1.5)
		ci.draw_circle(hp + Vector2(dx * 4, dy * 2) * s, 1.8 * s, ink)
	if ink.a <= 0:
		return
	match id:
		"romi":
			# heavy steel fist
			ci.draw_rect(Rect2(p + Vector2(10, -1) * s, Vector2(10, 11) * s), dark)
			ci.draw_rect(Rect2(p + Vector2(10, -1) * s, Vector2(10, 11) * s), ink, false, 1.2)
		"aida":
			# hood and a red orb
			ci.draw_arc(hp, 11 * s, PI * 1.05, PI * 1.95, 12, ink, 3.0)
			ci.draw_circle(p + Vector2(-13, 4) * s, 3.5 * s, Color(0.85, 0.3, 0.27))
		"finn":
			# goggles and a frost tank
			ci.draw_line(hp + Vector2(-9, -2) * s, hp + Vector2(9, -2) * s, ink, 3.0)
			ci.draw_rect(Rect2(p + Vector2(-13, -1) * s, Vector2(5, 12) * s), Color(0.75, 0.88, 1.0))
		"sun":
			# shawl and walking stick
			ci.draw_colored_polygon(PackedVector2Array([p + Vector2(-12, 0) * s, p + Vector2(12, 0) * s, p + Vector2(0, 7) * s]), dark)
			ci.draw_line(p + Vector2(14, -8) * s, p + Vector2(14, 15) * s, ink, 2.5)
			ci.draw_arc(p + Vector2(11, -8) * s, 3 * s, PI, TAU, 6, ink, 2.5)
		"bora":
			# sling bag of stones
			ci.draw_line(p + Vector2(-8, -3) * s, p + Vector2(9, 9) * s, ink, 2.0)
			ci.draw_circle(p + Vector2(12, 9) * s, 4.5 * s, dark)
			ci.draw_circle(p + Vector2(15, 2) * s, 2.5 * s, dark)
		"juno":
			# scarf flying back
			var b := Vector2(-dx, -dy) * 14 + Vector2(0, -4)
			ci.draw_colored_polygon(PackedVector2Array([hp + Vector2(-4, 6) * s, hp + Vector2(4, 6) * s, hp + (Vector2(4, 6) + b + Vector2(0, sin(tt * 18.0) * 3)) * s]), dark)
		"mujin":
			# wrench and toolbelt
			ci.draw_rect(Rect2(p + Vector2(-12, 6) * s, Vector2(24, 3) * s), ink)
			ci.draw_line(p + Vector2(13, -2) * s, p + Vector2(19, -10) * s, ink, 3.0)
			ci.draw_arc(p + Vector2(20, -11) * s, 3 * s, 0, PI * 1.5, 6, ink, 2.0)
		"kit":
			# flat cap and a gold coin
			ci.draw_rect(Rect2(hp + Vector2(-9, -9) * s, Vector2(18, 4) * s), ink)
			ci.draw_rect(Rect2(hp + Vector2(4, -7) * s, Vector2(8, 2) * s), ink)
			ci.draw_circle(p + Vector2(-13, 6) * s, 3 * s, Color(0.94, 0.82, 0.44))
		"seo":
			# tall staff
			ci.draw_line(p + Vector2(10, -24) * s, p + Vector2(10, 17) * s, ink, 2.0)
			ci.draw_circle(p + Vector2(10, -25) * s, 3 * s, c.lightened(0.4))
		"hana":
			# flame topknot
			ci.draw_colored_polygon(PackedVector2Array([hp + Vector2(-4, -7) * s, hp + Vector2(4, -7) * s, hp + Vector2(1 + sin(tt * 14.0) * 2, -17) * s]), Color(1.0, 0.55, 0.25))
		"ollie":
			# crook and a bird on the shoulder
			ci.draw_line(p + Vector2(-13, 14) * s, p + Vector2(-13, -16) * s, ink, 2.0)
			ci.draw_arc(p + Vector2(-10, -16) * s, 3 * s, PI, TAU, 6, ink, 2.0)
			ci.draw_colored_polygon(PackedVector2Array([p + Vector2(4, -5) * s, p + Vector2(10, -3) * s, p + Vector2(16, -7) * s, p + Vector2(10, -1) * s]), Color(0.18, 0.48, 1.0))
		"mira":
			# horseshoe magnet held up
			ci.draw_arc(p + Vector2(0, -24) * s, 6 * s, PI, TAU, 10, Color(0.85, 0.3, 0.27), 3.0)
			ci.draw_line(p + Vector2(-6, -24) * s, p + Vector2(-6, -20) * s, Color(0.9, 0.9, 0.9), 3.0)
			ci.draw_line(p + Vector2(6, -24) * s, p + Vector2(6, -20) * s, Color(0.9, 0.9, 0.9), 3.0)
		"tae":
			# shoulder plates
			ci.draw_rect(Rect2(p + Vector2(-17, -5) * s, Vector2(9, 6) * s), dark)
			ci.draw_rect(Rect2(p + Vector2(8, -5) * s, Vector2(9, 6) * s), dark)
		"dodam":
			# one great hammer
			ci.draw_line(p + Vector2(12, 12) * s, p + Vector2(12, -14) * s, ink, 3.0)
			ci.draw_rect(Rect2(p + Vector2(6, -20) * s, Vector2(13, 8) * s), dark)
		"rin":
			# long tails of a sash
			var b2 := Vector2(-dx, -dy) * 10
			ci.draw_line(p + Vector2(-6, 4) * s, p + (Vector2(-10, 16) + b2) * s, ink, 1.5)
			ci.draw_line(p + Vector2(6, 4) * s, p + (Vector2(10, 16) + b2) * s, ink, 1.5)

class Over extends Node2D:
	var game
	func _draw() -> void:
		game._draw_over(self)


class EnemyLayer extends Node2D:
	## All enemy bodies in a few MultiMesh draws: outline mesh (line colour) under a body mesh (ink), plus an eye.
	var game
	var mms := {}      # shape -> [outline MultiMesh, body MultiMesh]
	var eye: MultiMesh
	var bufs := {}

	var orb: MultiMesh
	var orb_buf := PackedFloat32Array()

	func setup_orbs() -> void:
		var o := MultiMeshInstance2D.new()
		o.multimesh = _mm(_mesh(PackedVector2Array([Vector2(0, -1), Vector2(0.7, 0), Vector2(0, 1), Vector2(-0.7, 0)])))
		o.z_index = -1
		add_child(o)
		orb = o.multimesh

	func refresh_orbs() -> void:
		var c := Color(Color(game.isle.line), 0.95).lightened(0.25)
		var n := 0
		for p in game.pk:
			if p.k == 0:
				n += 1
		n = mini(n, 700)
		var cap := (int(n + 63) / 64) * 64
		if orb_buf.size() != cap * 12:
			orb_buf.resize(cap * 12)
			orb.instance_count = cap
		var i := 0
		for p in game.pk:
			if p.k != 0 or i >= n:
				continue
			var s: float = 3.0 + minf(4.0, p.v * 0.6)
			var o := i * 12
			orb_buf[o] = s; orb_buf[o + 1] = 0.0; orb_buf[o + 3] = p.x; orb_buf[o + 4] = 0.0; orb_buf[o + 5] = s; orb_buf[o + 7] = p.y
			orb_buf[o + 8] = c.r; orb_buf[o + 9] = c.g; orb_buf[o + 10] = c.b; orb_buf[o + 11] = c.a
			i += 1
		if i > 0:
			orb.buffer = orb_buf
		orb.visible_instance_count = i

	func setup(shapes: Dictionary, line: Color) -> void:
		for k in shapes:
			var poly: PackedVector2Array = shapes[k]
			var o := MultiMeshInstance2D.new()
			o.multimesh = _mm(_mesh(_grow(poly, 0.16)))
			add_child(o)
			var b := MultiMeshInstance2D.new()
			b.multimesh = _mm(_mesh(poly))
			add_child(b)
			mms[k] = [o.multimesh, b.multimesh]
		var circ := PackedVector2Array()
		for i in 8:
			circ.append(Vector2(cos(TAU * i / 8.0), sin(TAU * i / 8.0)))
		var e := MultiMeshInstance2D.new()
		e.multimesh = _mm(_mesh(circ))
		add_child(e)
		eye = e.multimesh

	func _grow(p: PackedVector2Array, d: float) -> PackedVector2Array:
		var out := PackedVector2Array()
		for v in p:
			out.append(v * (1.0 + d) + Vector2(0, 0))
		return out

	func _mesh(p: PackedVector2Array) -> ArrayMesh:
		var idx := Geometry2D.triangulate_polygon(p)
		var arr := []
		arr.resize(Mesh.ARRAY_MAX)
		arr[Mesh.ARRAY_VERTEX] = p
		arr[Mesh.ARRAY_INDEX] = idx
		var m := ArrayMesh.new()
		m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
		return m

	func _mm(mesh: Mesh) -> MultiMesh:
		var mm := MultiMesh.new()
		mm.transform_format = MultiMesh.TRANSFORM_2D
		mm.use_colors = true
		mm.mesh = mesh
		mm.instance_count = 0
		mm.visible_instance_count = 0
		# never cull: the bounds would otherwise stay where the first instances were
		mm.custom_aabb = AABB(Vector3(-5000, -5000, -10), Vector3(10000, 10000, 20))
		return mm

	var ob := {}
	var bb := {}
	var eb := PackedFloat32Array()

	func refresh() -> void:
		var I: Dictionary = game.isle
		var ink := Color(I.ink)
		var line := Color(I.line)
		var acc := Color(I.acc)
		var ice := Color(Data.WP.ice.col)
		# count first, then fill arrays sized exactly (no 90k-float rebuild every frame)
		var counts := {}
		for k in mms:
			counts[k] = 0
		for e in game.en:
			counts[e.sh] = mini(700, int(counts.get(e.sh, 0)) + 1)
		# capacity grows and shrinks in steps of 64 so arrays are rarely rebuilt
		for k in mms:
			if not ob.has(k):
				ob[k] = PackedFloat32Array()
				bb[k] = PackedFloat32Array()
			var cap := (int(counts[k] + 63) / 64) * 64
			if ob[k].size() != cap * 12:
				ob[k].resize(cap * 12)
				bb[k].resize(cap * 12)
				var pair0: Array = mms[k]
				pair0[0].instance_count = cap
				pair0[1].instance_count = cap
			counts[k] = 0
		var ne := mini(700, game.en.size())
		var ecap := (int(ne + 63) / 64) * 64
		if eb.size() != ecap * 12:
			eb.resize(ecap * 12)
			eye.instance_count = ecap
		var qi := 0
		for e in game.en:
			var k: int = e.sh
			var i: int = counts[k]
			if (i + 1) * 12 > ob[k].size():
				continue
			counts[k] = i + 1
			var y: float = e.y + (-e.land * 260.0 if e.land > 0 else 0.0)
			var sq: float = e.flash
			var sx: float = e.r * e.face * (1.0 + 0.28 * sq)
			var sy: float = e.r * (1.0 - 0.2 * sq)
			var o := i * 12
			var lc: Color = acc if (e.elite or e.boss) else line
			var bc: Color = ink
			if e.slow > 0:
				bc = ink.lerp(ice, 0.3)
			if sq > 0:
				bc = bc.lerp(Color.WHITE, sq * 0.7)
			var A: PackedFloat32Array = ob[k]
			var B: PackedFloat32Array = bb[k]
			A[o] = sx; A[o + 1] = 0.0; A[o + 3] = e.x; A[o + 4] = 0.0; A[o + 5] = sy; A[o + 7] = y
			A[o + 8] = lc.r; A[o + 9] = lc.g; A[o + 10] = lc.b; A[o + 11] = 0.9
			B[o] = sx; B[o + 1] = 0.0; B[o + 3] = e.x; B[o + 4] = 0.0; B[o + 5] = sy; B[o + 7] = y
			B[o + 8] = bc.r; B[o + 9] = bc.g; B[o + 10] = bc.b; B[o + 11] = 1.0
			ob[k] = A
			bb[k] = B
			if qi < ne:
				var q := qi * 12
				var er: float = maxf(1.5, e.r * 0.13)
				var ec: Color = acc if e.boss else line
				eb[q] = er; eb[q + 1] = 0.0; eb[q + 3] = e.x + e.r * 0.35 * e.face; eb[q + 4] = 0.0; eb[q + 5] = er; eb[q + 7] = y - e.r * 0.25
				eb[q + 8] = ec.r; eb[q + 9] = ec.g; eb[q + 10] = ec.b; eb[q + 11] = 1.0
				qi += 1
		for k in mms:
			var pair: Array = mms[k]
			var n: int = counts[k]
			if n > 0:
				pair[0].buffer = ob[k]
				pair[1].buffer = bb[k]
			pair[0].visible_instance_count = n
			pair[1].visible_instance_count = n
		if qi > 0:
			eye.buffer = eb
		eye.visible_instance_count = qi


class Ground extends Node2D:
	var game
	func _draw() -> void:
		var I: Dictionary = game.isle
		var g = game
		var rng := RandomNumberGenerator.new()
		rng.seed = 1000 + g.si * 31
		var A := Rect2(-g.AW / 2 - 400, -g.AH / 2 - 400, g.AW + 800, g.AH + 800)
		draw_rect(A, Color(I.ink))
		var R: Rect2 = g.arena_rect() if g.S.ter != "narrow" else Rect2(-g.AW / 2, -g.AH / 2, g.AW, g.AH)
		draw_rect(R, Color(I.base).lightened(0.16))
		# big flat blocks of the same colour family
		for i in 14:
			var c := Vector2(rng.randf_range(R.position.x, R.end.x), rng.randf_range(R.position.y, R.end.y))
			var pts := PackedVector2Array()
			var rad := rng.randf_range(80, 200)
			for j in 7:
				var a := TAU * j / 7.0
				pts.append(c + Vector2(cos(a), sin(a)) * rad * rng.randf_range(0.7, 1.15))
			draw_colored_polygon(pts, Color(I.mk).lightened(0.2))
		# thin hand lines
		for i in 40:
			var p := Vector2(rng.randf_range(R.position.x, R.end.x), rng.randf_range(R.position.y, R.end.y))
			var col := Color(I.line, 0.35)
			match I.dec:
				"reed":
					for k in 3:
						draw_line(p + Vector2(k * 4, 0), p + Vector2(k * 6 + 3, -18), col, 1.0)
				"pine":
					draw_colored_polygon(PackedVector2Array([p + Vector2(0, -22), p + Vector2(11, 0), p + Vector2(-11, 0)]), Color(I.mk2, 0.6))
				"rock":
					draw_arc(p, 10, PI, TAU, 8, col, 1.2)
				"puddle":
					draw_arc(p, 14, 0, TAU, 16, col, 1.0)
				"ruin":
					draw_rect(Rect2(p, Vector2(18, 9)), col, false, 1.0)
				"sand":
					draw_line(p, p + Vector2(22, 3), col, 1.0)
				"snow":
					draw_line(p - Vector2(5, 0), p + Vector2(5, 0), col, 1.0)
					draw_line(p - Vector2(0, 5), p + Vector2(0, 5), col, 1.0)
				"cloud":
					draw_arc(p, 12, PI, TAU, 10, col, 1.2)
					draw_arc(p + Vector2(14, 2), 9, PI, TAU, 10, col, 1.2)
		for w in g.water:
			_ell(Vector2(w[0], w[1]), w[2], w[3], Color(0.22, 0.36, 0.42, 0.75))
			_ell_line(Vector2(w[0], w[1]), w[2], w[3], Color(I.line, 0.5))
		for w in g.walls:
			var r: Rect2 = w
			draw_rect(r, Color(I.mk2))
			draw_rect(r, Color(I.ink), false, 1.5)
			draw_line(r.position + Vector2(4, r.size.y * 0.5), r.position + Vector2(r.size.x - 4, r.size.y * 0.45), Color(I.ink, 0.6), 1.0)
		draw_rect(R, Color(I.line, 0.7), false, 2.0)

	func _ell(c: Vector2, rx: float, ry: float, col: Color) -> void:
		var pts := PackedVector2Array()
		for j in 20:
			var a := TAU * j / 20.0
			pts.append(c + Vector2(cos(a) * rx, sin(a) * ry))
		draw_colored_polygon(pts, col)

	func _ell_line(c: Vector2, rx: float, ry: float, col: Color) -> void:
		var pts := PackedVector2Array()
		for j in 21:
			var a := TAU * j / 20.0
			pts.append(c + Vector2(cos(a) * rx, sin(a) * ry))
		draw_polyline(pts, col, 1.0)
