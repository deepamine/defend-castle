extends Node
## Screens, HUD, slot lever, and the command-line modes (bot, perf, shots).

const K := preload("res://scripts/ui_kit.gd")
const GameScript := preload("res://scripts/game.gd")
const VERSION := "0.1.0"

var game: Node2D = null
var layer: CanvasLayer
var root: Control
var hud: Control
var overlay: Control = null
var args := {}
var cur_stage := 0
var theme_: Theme
var slot_queue := 0
var slot_wait := false
var hud_draw: Control
var shots_dir := ""

func _ready() -> void:
	get_tree().set_quit_on_go_back(false)
	for a in OS.get_cmdline_user_args():
		var kv := a.trim_prefix("--").split("=", true, 1)
		args[kv[0]] = kv[1] if kv.size() > 1 else "1"
	# debug builds on a phone: extra arguments from user://args.txt (for device measurements only)
	if OS.is_debug_build() and FileAccess.file_exists("user://args.txt"):
		for a in FileAccess.get_file_as_string("user://args.txt").split(" ", false):
			var kv2 := a.strip_edges().trim_prefix("--").split("=", true, 1)
			if kv2[0] != "":
				args[kv2[0]] = kv2[1] if kv2.size() > 1 else "1"
	if args.has("debugsave") and OS.is_debug_build():
		# device test only: pretend some progress and save, e.g. --debugsave=13
		Store.cleared = int(args.debugsave)
		Store.parts = 321
		Store.lang_chosen = true
		Store.save_all()
	if args.has("lang"):
		Store.lang = args.lang
		Store.apply_lang()
	if args.has("bot"):
		_run_bot.call_deferred()
		return
	layer = CanvasLayer.new()
	layer.layer = 10
	add_child(layer)
	root = Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.mouse_filter = Control.MOUSE_FILTER_IGNORE
	theme_ = Theme.new()
	theme_.default_font_size = 22
	theme_.set_color("font_color", "Label", K.INK)
	root.theme = theme_
	layer.add_child(root)
	RenderingServer.set_default_clear_color(K.BG)
	if args.has("perf"):
		_run_perf.call_deferred()
		return
	if args.has("shots"):
		shots_dir = args.shots
		_run_shots.call_deferred()
		return
	if args.has("store"):
		shots_dir = args.store
		_run_store.call_deferred()
		return
	if args.has("movie"):
		_run_movie.call_deferred()
		return
	if args.has("fx"):
		_run_fx.call_deferred()
		return
	if args.has("firstrun"):
		_run_firstrun.call_deferred()
		return
	if args.has("heroes"):
		shots_dir = args.heroes
		var bg := ColorRect.new()
		bg.color = K.BG
		bg.set_anchors_preset(Control.PRESET_FULL_RECT)
		root.add_child(bg)
		var gr := GridContainer.new()
		gr.columns = 3
		gr.position = Vector2(20, 20)
		gr.add_theme_constant_override("h_separation", 12)
		root.add_child(gr)
		for c in Data.CHARS:
			var v := VBoxContainer.new()
			var p := Portrait.new()
			p.id = c.id
			p.col = c.col
			p.custom_minimum_size = Vector2(150, 130)
			v.add_child(p)
			var l := lab(tr("CH_" + c.id), 18, c.col)
			l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			v.add_child(l)
			gr.add_child(v)
		(func():
			await _shot("heroes")
			get_tree().quit()).call_deferred()
		return
	if args.has("savetest"):
		_run_savetest()
		get_tree().quit()
		return
	if args.has("ults"):
		_run_ults.call_deferred()
		return
	if args.has("firstmin"):
		_run_firstmin.call_deferred()
		return
	if args.has("wallhint"):
		_run_wallhint.call_deferred()
		return
	if args.has("resumetest"):
		_run_resumetest.call_deferred()
		return
	if args.has("soak"):
		_run_soak.call_deferred()
		return
	if args.has("glyphs"):
		_run_glyphs.call_deferred()
		return
	if args.has("bosses"):
		_run_bosses.call_deferred()
		return
	Sfx.music_on(true)
	if not Store.lang_chosen:
		show_lang_pick()
	else:
		show_title()

# ---------- helpers ----------
func _safe_margins() -> Array:
	var safe := DisplayServer.get_display_safe_area()
	var win := DisplayServer.window_get_size()
	var vp := root.get_viewport_rect().size
	if win.x <= 0 or safe.size.x <= 0:
		return [0, 0, 0, 0]
	var sx := vp.x / win.x
	var sy := vp.y / win.y
	var wpos := DisplayServer.window_get_position()
	var l := maxf(0.0, (safe.position.x - wpos.x) * sx)
	var tp := maxf(0.0, (safe.position.y - wpos.y) * sy)
	var r := maxf(0.0, (wpos.x + win.x - safe.end.x) * sx)
	var b := maxf(0.0, (wpos.y + win.y - safe.end.y) * sy)
	if OS.has_feature("pc"):
		return [0, 0, 0, 0]
	return [l, tp, r, b]

func clear_root() -> void:
	for c in root.get_children():
		c.queue_free()
	overlay = null
	hud = null

func screen() -> VBoxContainer:
	var bg := ColorRect.new()
	bg.color = K.BG
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.add_child(bg)
	var deco := Deco.new()
	deco.set_anchors_preset(Control.PRESET_FULL_RECT)
	deco.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(deco)
	var m := MarginContainer.new()
	m.set_anchors_preset(Control.PRESET_FULL_RECT)
	var sm := _safe_margins()
	m.add_theme_constant_override("margin_left", 24 + int(sm[0]))
	m.add_theme_constant_override("margin_right", 24 + int(sm[2]))
	m.add_theme_constant_override("margin_top", 24 + int(sm[1]))
	m.add_theme_constant_override("margin_bottom", 24 + int(sm[3]))
	root.add_child(m)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 14)
	m.add_child(v)
	return v

func lab(txt: String, size := 22, col := K.INK, wrap := true) -> Label:
	var l := Label.new()
	l.text = txt
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", col)
	if wrap:
		l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	l.custom_minimum_size.x = 10
	return l

func btn(txt: String, cb: Callable, pri := false) -> Button:
	var b := K.InkButton.new(txt, pri)
	b.pressed.connect(cb)
	if txt == tr("B_BACK"):
		b.custom_minimum_size.x = 130
	return b

func panel(child: Control, fill := K.PANEL) -> Control:
	var p := K.InkPanel.new()
	p.fill = fill
	var m := MarginContainer.new()
	m.set_anchors_preset(Control.PRESET_FULL_RECT)
	for s in ["margin_left", "margin_right", "margin_top", "margin_bottom"]:
		m.add_theme_constant_override(s, 16)
	m.add_child(child)
	p.add_child(m)
	m.resized.connect(func(): p.custom_minimum_size = m.get_combined_minimum_size())
	child.minimum_size_changed.connect(func(): p.custom_minimum_size = m.get_combined_minimum_size())
	return p

func scroll() -> VBoxContainer:
	var s := ScrollContainer.new()
	s.size_flags_vertical = Control.SIZE_EXPAND_FILL
	s.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	var v := VBoxContainer.new()
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	v.add_theme_constant_override("separation", 12)
	s.add_child(v)
	return v

func spacer(h := 8) -> Control:
	var c := Control.new()
	c.custom_minimum_size = Vector2(0, h)
	return c

# ---------- title ----------
func show_title() -> void:
	_end_game()
	Sfx.music_for(0)
	clear_root()
	var v := screen()
	v.add_child(spacer(90))
	v.add_child(lab(tr("TITLE"), 46, K.INK))
	v.add_child(lab(tr("SUBTITLE"), 22, K.DIM))
	var gap := Control.new()
	gap.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(gap)
	var nxt := mini(Store.cleared, Data.stage_count() - 1)
	var snap := GameScript.read_snapshot()
	if snap:
		var ssi: int = snap.get_value("r", "si")
		v.add_child(btn(tr("B_RESUME_RUN") + "  " + Data.label(ssi), func(): resume_run(), true))
	v.add_child(btn(tr("B_PLAY") + "  " + Data.label(nxt), func(): show_map(), snap == null))
	v.add_child(btn(tr("B_CHARS"), func(): show_chars()))
	v.add_child(btn(tr("B_UPGRADES"), func(): show_upgrades()))
	v.add_child(btn(tr("B_SETTINGS"), func(): show_settings(show_title)))
	v.add_child(lab(tr("L_PARTS") % Store.parts, 20, K.DIM))

# ---------- first run: language ----------
func show_lang_pick() -> void:
	clear_root()
	var v := screen()
	v.add_child(spacer(60))
	# the title in all four languages, so anyone finds theirs
	for code in ["ko", "en", "zh_TW", "ja"]:
		var nm := TranslationServer.get_translation_object(code)
		var tl := lab(nm.get_message("TITLE") if nm else "Bluebird Isles", 26, K.DIM)
		v.add_child(tl)
	var gap := Control.new()
	gap.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(gap)
	var dev := Store.device_lang()
	for lg in [["ko", "한국어"], ["en", "English"], ["zh_TW", "繁體中文"], ["ja", "日本語"]]:
		var code: String = lg[0]
		var b := btn(lg[1], func():
			Store.lang = code
			Store.lang_chosen = true
			Store.apply_lang()
			Store.save_all()
			show_title(), code == dev)
		b.custom_minimum_size.y = 76
		b.add_theme_font_size_override("font_size", 30)
		v.add_child(b)

# ---------- map ----------
func show_map() -> void:
	_end_game()
	clear_root()
	var v := screen()
	var top := HBoxContainer.new()
	top.add_child(btn(tr("B_BACK"), show_title))
	var t := lab(tr("L_MAP"), 30)
	t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	top.add_child(t)
	v.add_child(top)
	var list := scroll()
	v.add_child(list.get_parent())
	var cur_isle := -1
	var row: HFlowContainer = null
	var focus: Control = null
	for si in Data.stage_count():
		var st: Dictionary = Data.STAGES[si]
		if st.i != cur_isle:
			cur_isle = st.i
			var I: Dictionary = Data.ISLES[cur_isle]
			var box := VBoxContainer.new()
			box.add_child(lab(tr("ISLE_" + I.id), 26, Color(I.acc)))
			box.add_child(lab(tr("ISLE_" + I.id + "_STORY"), 20, K.INK))
			row = HFlowContainer.new()
			row.add_theme_constant_override("h_separation", 10)
			row.add_theme_constant_override("v_separation", 10)
			box.add_child(row)
			var p := panel(box, I.base)
			list.add_child(p)
			if cur_isle == Data.STAGES[mini(Store.cleared, Data.stage_count() - 1)].i:
				focus = p
		var b := K.InkButton.new(Data.label(si), si == Store.cleared)
		b.custom_minimum_size = Vector2(84, 58)
		b.add_theme_font_size_override("font_size", 20)
		if st.t == "b":
			b.text += "\n" + tr("L_BOSS_S")
			b.custom_minimum_size.y = 72
		elif st.t == "e":
			b.text += "\n" + tr("L_ELITE_S")
			b.custom_minimum_size.y = 72
		b.disabled = si > Store.cleared
		var sidx := si
		b.pressed.connect(func(): show_intro(sidx))
		row.add_child(b)
	if focus:
		var sc: ScrollContainer = list.get_parent()
		await get_tree().process_frame
		await get_tree().process_frame
		if is_instance_valid(sc) and is_instance_valid(focus):
			sc.scroll_vertical = int(focus.position.y)

func ter_hint(st: Dictionary) -> String:
	if st.t == "b":
		return tr("H_BOSS")
	if st.t == "e":
		return tr("H_ELITE")
	if st.ter != "":
		return tr("H_" + st.ter)
	return ""

func new_line(si: int) -> String:
	var u: Dictionary = Data.STAGES[si].u
	var L := []
	for k in ["w", "g", "tw"]:
		for x in u.get(k, []):
			L.append(tr("W_" + x))
	for x in u.get("e", []):
		L.append(tr("E_" + x))
	for x in u.get("ev", []):
		L.append(tr("EVN_" + x))
	return ", ".join(L)

func show_intro(si: int) -> void:
	cur_stage = si
	clear_root()
	var v := screen()
	var st: Dictionary = Data.STAGES[si]
	var I: Dictionary = Data.ISLES[st.i]
	v.add_child(btn(tr("B_BACK"), show_map))
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 10)
	box.add_child(lab(tr("ISLE_" + I.id) + "  " + Data.label(si), 21, Color(I.acc)))
	box.add_child(lab(tr("STG_%d" % si), 34))
	if _isle_first(si):
		box.add_child(lab(tr("ISLE_" + I.id + "_STORY"), 21))
	var h := ter_hint(st)
	if h != "":
		box.add_child(lab(h, 21, K.ACC))
	var nl := new_line(si)
	if nl != "":
		box.add_child(lab(tr("L_NEW") + "  " + nl, 20, K.INK))
	box.add_child(lab(tr("L_SURVIVE") % int(st.len) + ("" if st.t != "b" else ". " + tr("L_DEFEAT_BOSS") % tr("BOSS_" + Data.BOSSES[I.boss].id)), 20, K.DIM))
	v.add_child(panel(box, I.base))
	var c: Dictionary = Data.char_by_id(Store.hero)
	var cb := VBoxContainer.new()
	cb.add_child(lab(tr("L_CHAR") + "  " + tr("CH_" + c.id), 22, c.col))
	cb.add_child(lab(tr("CH_" + c.id + "_RULE"), 20))
	cb.add_child(lab(tr("L_WEAK") + "  " + tr("CH_" + c.id + "_WEAK"), 20, K.DIM))
	v.add_child(panel(cb))
	v.add_child(btn(tr("B_CHANGE_CHAR"), func(): show_chars(func(): show_intro(si))))
	var gap := Control.new()
	gap.size_flags_vertical = Control.SIZE_EXPAND_FILL
	v.add_child(gap)
	v.add_child(btn(tr("B_START"), func(): start_stage(si), true))

func _isle_first(si: int) -> bool:
	return si == 0 or Data.STAGES[si - 1].i != Data.STAGES[si].i

# ---------- characters ----------
func show_chars(back: Callable = Callable()) -> void:
	if not back.is_valid():
		back = show_title
	clear_root()
	var v := screen()
	var top := HBoxContainer.new()
	top.add_child(btn(tr("B_BACK"), back))
	var t := lab(tr("L_CHARS"), 30)
	t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	top.add_child(t)
	v.add_child(top)
	var list := scroll()
	v.add_child(list.get_parent())
	for c in Data.CHARS:
		var open := Store.char_open(c.id)
		var box := VBoxContainer.new()
		var name_row := HBoxContainer.new()
		var sw := Portrait.new()
		sw.id = c.id
		sw.col = c.col if open else Color(K.DIM, 0.5)
		sw.custom_minimum_size = Vector2(64, 76)
		name_row.add_child(sw)
		var nm := lab(tr("CH_" + c.id) + ("   " + tr("L_SELECTED") if Store.hero == c.id else ""), 24, c.col if open else K.DIM)
		nm.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		name_row.add_child(nm)
		box.add_child(name_row)
		if open:
			box.add_child(lab(tr("L_RULE") + "  " + tr("CH_" + c.id + "_RULE"), 20))
			box.add_child(lab(tr("L_WEAK") + "  " + tr("CH_" + c.id + "_WEAK"), 20, K.DIM))
			var id: String = c.id
			var b := btn(tr("B_PICK"), func():
				Store.hero = id
				Store.save_all()
				back.call(), Store.hero != c.id)
			b.custom_minimum_size.y = 52
			box.add_child(b)
		else:
			box.add_child(lab(tr("L_LOCKED") % Data.label(maxi(0, int(c.unlock) - 1)), 20, K.DIM))
		list.add_child(panel(box, K.PANEL if open else K.DARK))

# ---------- upgrades ----------
func show_upgrades() -> void:
	clear_root()
	var v := screen()
	var top := HBoxContainer.new()
	top.add_child(btn(tr("B_BACK"), show_title))
	var t := lab(tr("L_PARTS") % Store.parts, 24, K.ACC)
	t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	top.add_child(t)
	v.add_child(top)
	var list := scroll()
	v.add_child(list.get_parent())
	for u in Data.UPS:
		var k: String = u.k
		var l := Store.upl(k)
		var box := HBoxContainer.new()
		var tb := VBoxContainer.new()
		tb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		tb.add_child(lab(tr("UP_" + k) + "  %d/%d" % [l, u.max], 22))
		tb.add_child(lab(tr("UP_" + k + "_D"), 19, K.DIM))
		box.add_child(tb)
		var cost := Data.up_cost(k, l)
		var b := btn(str(cost) if l < u.max else tr("L_MAX"), func():
			if Store.parts >= cost and Store.upl(k) < u.max:
				Store.parts -= cost
				Store.up[k] = Store.upl(k) + 1
				Store.save_all()
				Sfx.play("level")
				show_upgrades())
		b.custom_minimum_size = Vector2(110, 56)
		b.disabled = l >= u.max or Store.parts < cost
		box.add_child(b)
		list.add_child(panel(box))

# ---------- settings ----------
func show_settings(back: Callable) -> void:
	clear_root()
	var v := screen()
	var top := HBoxContainer.new()
	top.add_child(btn(tr("B_BACK"), back))
	var t := lab(tr("B_SETTINGS"), 30)
	t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	top.add_child(t)
	v.add_child(top)
	var list := scroll()
	v.add_child(list.get_parent())
	var toggles := [["snd", "S_SOUND"], ["music", "S_MUSIC"], ["vib", "S_VIB"]]
	for tg in toggles:
		var key: String = tg[0]
		var on: bool = Store.get(key)
		var b := btn(tr(tg[1]) + "   " + (tr("S_ON") if on else tr("S_OFF")), func():
			Store.set(key, not Store.get(key))
			Store.save_all()
			Sfx.music_on(true)
			show_settings(back), on)
		list.add_child(b)
	list.add_child(lab(tr("S_LANG"), 22))
	var langs := [["", "S_LANG_AUTO"], ["ko", "S_LANG_KO"], ["en", "S_LANG_EN"], ["zh_TW", "S_LANG_ZH"], ["ja", "S_LANG_JA"]]
	var grid := GridContainer.new()
	grid.columns = 2
	grid.add_theme_constant_override("h_separation", 10)
	grid.add_theme_constant_override("v_separation", 10)
	for lg in langs:
		var code: String = lg[0]
		var b := btn(tr(lg[1]), func():
			Store.lang = code
			Store.apply_lang()
			Store.save_all()
			show_settings(back), Store.lang == code)
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		grid.add_child(b)
	list.add_child(grid)
	list.add_child(spacer(10))
	list.add_child(lab(tr("S_PRIVACY"), 19, K.DIM))
	list.add_child(lab(tr("S_VERSION") % VERSION, 17, K.DIM))

# ---------- game ----------
func start_stage(si: int, hero := "", resuming := false) -> void:
	cur_stage = si
	GameScript.clear_snapshot()
	_end_game()
	clear_root()
	game = GameScript.new()
	add_child(game)
	game.setup(si, hero if hero != "" else Store.hero)
	Sfx.music_for(int(Data.STAGES[si].i))
	game.ended.connect(_on_end)
	game.want_slot.connect(_on_slot)
	_build_hud()
	var capture := false
	for a in ["movie", "store", "fx", "shots", "ults", "firstmin", "wallhint", "resumetest", "soak"]:
		if args.has(a):
			capture = true
	if game.pend > 0 and not resuming and not capture:
		_on_slot.call_deferred(game.pend)
	if si == 0 and not Store.seen_tips.has("move"):
		game.callout(tr("T_MOVE"))
		Store.seen_tips["move"] = true
	else:
		game.callout(tr("STG_%d" % si))

func resume_run() -> void:
	var snap := GameScript.read_snapshot()
	if snap == null:
		show_map()
		return
	var ssi: int = snap.get_value("r", "si")
	var hero: String = snap.get_value("r", "hero", Store.hero)
	start_stage(ssi, hero, true)
	game.restore(snap)
	slot_queue = 0
	_close_overlay()
	_build_hud_refresh()
	game.paused = true
	pause()

func _end_game() -> void:
	if game:
		game.queue_free()
		game = null
	Engine.time_scale = 1.0

func _build_hud() -> void:
	hud = Control.new()
	hud.set_anchors_preset(Control.PRESET_FULL_RECT)
	hud.mouse_filter = Control.MOUSE_FILTER_IGNORE
	root.add_child(hud)
	hud_draw = Hud.new()
	hud_draw.main = self
	hud_draw.set_anchors_preset(Control.PRESET_FULL_RECT)
	hud_draw.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud.add_child(hud_draw)
	var sm := _safe_margins()
	var pz := K.InkButton.new("II")
	pz.custom_minimum_size = Vector2(56, 56)
	pz.position = Vector2(root.size.x - 72 - sm[2], 14 + sm[1])
	pz.pressed.connect(pause)
	hud.add_child(pz)
	# ultimate: bottom right, one thumb
	var ub := K.InkButton.new(tr("B_ULT"))
	ub.name = "Ult"
	ub.custom_minimum_size = Vector2(104, 104)
	ub.size = Vector2(104, 104)
	ub.position = Vector2(root.size.x - 120 - sm[2], root.size.y - 128 - sm[3])
	ub.add_theme_font_size_override("font_size", 20)
	ub.pressed.connect(func():
		if game:
			game.use_ult())
	hud.add_child(ub)
	# turret buttons along the bottom
	var bar := HBoxContainer.new()
	bar.name = "TwBar"
	bar.add_theme_constant_override("separation", 10)
	bar.position = Vector2(16 + sm[0], root.size.y - 86 - sm[3])
	hud.add_child(bar)
	for k in ["tgun", "twall", "tpost"]:
		if game.wp.has(k):
			var kk: String = k
			var b := K.InkButton.new("")
			b.name = k
			b.custom_minimum_size = Vector2(150, 64)
			b.add_theme_font_size_override("font_size", 16)
			b.autowrap_mode = TextServer.AUTOWRAP_OFF
			b.clip_text = true
			b.pressed.connect(func():
				if game and game.build(kk):
					Store.buzz(15))
			bar.add_child(b)

func _process(_d: float) -> void:
	if game and hud and is_instance_valid(hud):
		hud_draw.queue_redraw()
		if game.si == 0 and game.moved_t > 1.2 and not Store.seen_tips.has("moved") and not game.bot:
			Store.seen_tips["moved"] = true
			Store.save_all()
		var ub := hud.get_node_or_null("Ult")
		if ub:
			ub.disabled = not game.ult_ready()
			ub.text = tr("B_ULT") if game.ult_ready() else "%d%%" % int(game.ult * 100)
		var bar := hud.get_node_or_null("TwBar")
		if bar:
			for b in bar.get_children():
				var k: String = b.name
				if not game.wp.has(k):
					continue
				b.text = tr("W_" + k) + "\n" + str(game.tw_cost(k))
				b.disabled = game.scrap < game.tw_cost(k)

func _input(ev: InputEvent) -> void:
	if args.has("debuginput") and not ev is InputEventMouseMotion:
		print("IN ", ev.as_text(), " ", ev.get_class())

func _unhandled_input(ev: InputEvent) -> void:
	if game == null or game.paused or overlay != null:
		return
	if ev is InputEventScreenTouch:
		if ev.pressed:
			if ev.index == 0:
				game.joy_begin(ev.position)
		elif ev.index == 0:
			game.joy_end()
	elif ev is InputEventScreenDrag and ev.index == 0:
		game.joy_move(ev.position)
	elif ev is InputEventKey and ev.pressed and ev.keycode == KEY_ESCAPE:
		pause()

func _notification(what: int) -> void:
	if (what == NOTIFICATION_APPLICATION_PAUSED or what == NOTIFICATION_APPLICATION_FOCUS_OUT or what == NOTIFICATION_WM_CLOSE_REQUEST) and game and not game.over:
		game.snapshot()
	if args.has("perf") or args.has("shots") or args.has("soak") or args.has("movie") or args.has("store") or args.has("fx") or args.has("firstrun"):
		return
	if what == NOTIFICATION_APPLICATION_PAUSED or what == NOTIFICATION_APPLICATION_FOCUS_OUT or what == NOTIFICATION_WM_GO_BACK_REQUEST:
		if game and not game.over and overlay == null:
			pause()
		elif what == NOTIFICATION_WM_GO_BACK_REQUEST and game == null:
			show_title()

func pause() -> void:
	if game == null or overlay != null or game.over:
		return
	game.paused = true
	game.joy_end()
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 12)
	box.add_child(lab(tr("L_PAUSED"), 32))
	box.add_child(lab(Data.label(game.si) + "  " + tr("STG_%d" % game.si), 20, K.DIM))
	var held := []
	for k in game.wp:
		held.append(tr("W_" + k) + " " + str(game.wp[k]))
	box.add_child(lab(", ".join(held), 19, K.INK))
	box.add_child(btn(tr("B_RESUME"), func(): _close_overlay(), true))
	box.add_child(btn(tr("B_SOUND_TOGGLE") + "  " + (tr("S_ON") if Store.snd else tr("S_OFF")), func():
		Store.snd = not Store.snd
		Store.save_all()
		Sfx.music_on(true)
		_close_overlay()
		pause()))
	box.add_child(btn(tr("B_GIVEUP"), func():
		GameScript.clear_snapshot()
		_close_overlay()
		game.paused = true
		show_map()))
	_overlay(box)

func _overlay(box: Control) -> void:
	overlay = Control.new()
	overlay.set_anchors_preset(Control.PRESET_FULL_RECT)
	var dim := ColorRect.new()
	dim.color = Color(K.BG, 0.72)
	dim.set_anchors_preset(Control.PRESET_FULL_RECT)
	overlay.add_child(dim)
	var c := CenterContainer.new()
	c.set_anchors_preset(Control.PRESET_FULL_RECT)
	overlay.add_child(c)
	var p := panel(box)
	box.custom_minimum_size.x = minf(460.0, root.size.x - 60)
	c.add_child(p)
	root.add_child(overlay)

func _close_overlay() -> void:
	if overlay:
		overlay.queue_free()
		overlay = null
	if game:
		game.paused = false

# ---------- slot lever ----------
func _on_slot(times: int) -> void:
	slot_queue += times
	if overlay == null and not slot_wait:
		# let the level-up light play for a moment before the lever covers it
		slot_wait = true
		await get_tree().create_timer(0.45 if game and not game.bot else 0.0).timeout
		slot_wait = false
		if overlay == null:
			_next_slot()

func _next_slot() -> void:
	if slot_queue <= 0 or game == null:
		return
	slot_queue -= 1
	var res: Array = game.slot_roll()
	if res.is_empty():
		game.heal(50)
		_next_slot.call_deferred()
		return
	game.paused = true
	game.joy_end()
	var sl := SlotUI.new()
	sl.main = self
	if args.has("movie") and not args.has("_jk"):
		args["_jk"] = "1"
		var jk := "fist" if game.wp.has("fist") else str(res[0])
		res = [jk, jk, jk]
	sl.res = res
	_overlay(sl.build())
	if args.has("movie") or args.has("soak"):
		await get_tree().create_timer(0.05 if args.has("movie") else 0.6).timeout
		if not is_instance_valid(sl.lever):
			return
		sl._pull()
		var waited := 0.0
		while is_instance_valid(sl.lever) and not sl.stopped and waited < 4.0:
			await get_tree().process_frame
			waited += get_process_delta_time()
		await get_tree().create_timer(0.35 if args.has("movie") else 1.0).timeout
		if overlay != null and sl.stopped:
			sl._choose(maxi(0, sl.res.find(game.bot_pick(sl.res))) if game else 0)

func slot_done() -> void:
	_close_overlay()
	if slot_queue > 0:
		_next_slot()

# ---------- results ----------
func _on_end(win: bool, info: Dictionary) -> void:
	var si: int = info.si
	var reward := reward_for(si, win, info.kills, info.get("boss", false))
	var before_open := []
	for c in Data.CHARS:
		if Store.char_open(c.id):
			before_open.append(c.id)
	Store.parts += reward
	if win and si == Store.cleared:
		Store.cleared = mini(Data.stage_count(), si + 1)
	if win:
		Store.best[si] = minf(float(Store.best.get(si, 1e9)), info.t)
	Store.save_all()
	var newc := []
	for c in Data.CHARS:
		if Store.char_open(c.id) and not c.id in before_open:
			newc.append(c.id)
	if win:
		Sfx.play("clear")
	await get_tree().create_timer(1.2 if win else 0.8).timeout
	if overlay:
		overlay.queue_free()
		overlay = null
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 10)
	box.add_child(lab(tr("L_CLEAR") if win else tr("L_DOWN"), 36, K.ACC if win else K.RED))
	box.add_child(lab(Data.label(si) + "  " + tr("STG_%d" % si), 21))
	if win and _isle_last(si):
		box.add_child(lab(tr("ISLE_" + Data.ISLES[Data.STAGES[si].i].id + "_END"), 20))
	box.add_child(lab(tr("R_STATS") % [int(info.t), info.kills, info.lv, info.wall], 20, K.DIM))
	box.add_child(lab(tr("R_PARTS") % reward, 21, K.ACC))
	# damage per weapon: top four as thin bars
	var dm: Dictionary = info.get("dmg", {})
	var keys := dm.keys().filter(func(k): return Data.WP.has(k) or k == "wall" or k == "ult")
	keys.sort_custom(func(a, b): return dm[a] > dm[b])
	var top := 0.0
	for k in keys:
		top = maxf(top, dm[k])
	for k in keys.slice(0, 4):
		var row := HBoxContainer.new()
		var nm := lab(tr("W_" + k) if Data.WP.has(k) else (tr("R_WALL") if k == "wall" else tr("B_ULT")), 17, K.INK, false)
		nm.custom_minimum_size.x = 150
		row.add_child(nm)
		var bar := ColorRect.new()
		bar.color = Data.WP[k].col if Data.WP.has(k) else K.ACC
		bar.custom_minimum_size = Vector2(maxf(4.0, 170.0 * dm[k] / maxf(1.0, top)), 8)
		bar.size_flags_vertical = Control.SIZE_SHRINK_CENTER
		row.add_child(bar)
		row.add_child(lab(" " + str(int(dm[k])), 15, K.DIM, false))
		box.add_child(row)
	for c in newc:
		box.add_child(lab(tr("R_NEWCHAR") % tr("CH_" + c), 21, Data.char_by_id(c).col))
	if win and si + 1 < Data.stage_count():
		box.add_child(btn(tr("B_NEXT"), func(): _close_overlay(); show_intro(si + 1), true))
	elif win:
		box.add_child(lab(tr("ENDING"), 20))
	box.add_child(btn(tr("B_RETRY"), func(): _close_overlay(); start_stage(si), not win))
	box.add_child(btn(tr("B_MAP"), func(): _close_overlay(); show_map()))
	_overlay(box)

## Parts for a finished stage. Kept modest so upgrades arrive gradually (bot balance pass 12).
static func reward_for(si: int, win: bool, kills: int, boss_down: bool) -> int:
	return int(round((5 + si * 1.6) * (1.0 if win else 0.35) + kills * 0.04 + (20 if boss_down else 0)))

func _isle_last(si: int) -> bool:
	return si == Data.stage_count() - 1 or Data.STAGES[si + 1].i != Data.STAGES[si].i

# ---------- command-line: bot ----------
func _run_bot() -> void:
	# --bot --from=0 --to=41 --runs=1 --up=none|mid|strong --hero=romi --seed=1
	var a := int(args.get("from", "0"))
	var b := int(args.get("to", str(Data.stage_count() - 1)))
	var runs := int(args.get("runs", "1"))
	var hero: String = args.get("hero", "romi")
	var upset: String = args.get("up", "none")
	var ups := {}
	if upset == "mid":
		ups = {hp = 4, dmg = 4, spd = 2, mag = 2, rev = 1, twc = 2, rr = 2, start = 1}
	elif upset == "strong":
		ups = {hp = 7, dmg = 7, spd = 4, mag = 3, rev = 1, twc = 3, rr = 3, start = 1}
	var auto_up := upset == "auto"
	if args.has("ups"):
		for kv in str(args.ups).split(","):
			var p := kv.split(":")
			ups[p[0]] = int(p[1])
	Store.up = ups
	Store.snd = false
	var out := []
	for si in range(a, b + 1):
		if auto_up:
			Store.up = _auto_ups(si)
			if args.has("ups"):
				for kv in str(args.ups).split(","):
					var p := kv.split(":")
					Store.up[p[0]] = int(p[1])
		for r in runs:
			var g := GameScript.new()
			add_child(g)
			g.setup(si, hero, true, int(args.get("seed", "1")) * 1000 + si * 10 + r)
			g.wall_bot = args.has("wallbot")
			var t0 := Time.get_ticks_msec()
			var res := {}
			g.ended.connect(func(win, info): res.merge(info))
			g.want_slot.connect(func(n):
				for i in n:
					var rr: Array = g.slot_roll()
					if rr.is_empty():
						continue
					var best := g.bot_pick(rr)
					if rr.count(best) == 1 and g.reroll > 0:
						g.reroll -= 1
						rr = g.slot_roll()
						best = g.bot_pick(rr)
					g.grant(best, rr.count(best)))
			for i in g.pend:
				g.want_slot.emit(1)
			var limit: float = Data.STAGES[si].len * 3.0
			var maxen := 0
			while not g.over and g.t < limit:
				g.step(GameScript.STEP)
				maxen = maxi(maxen, g.en.size())
			var line := {wallbot = g.wall_bot, stage = Data.label(si), si = si, hero = hero, up = upset, win = res.get("win", false), t = snapped(g.t, 0.1), len = Data.STAGES[si].len, lv = g.plv, kills = g.kills, wall = g.wall_hits, hp_min = snapped(g.minhp, 0.01), jack = g.jack, maxen = maxen, ms = Time.get_ticks_msec() - t0, timeout = not g.over}
			print("BOT ", JSON.stringify(line))
			out.append(line)
			g.queue_free()
			await get_tree().process_frame
	if args.has("out"):
		var f := FileAccess.open(args.out, FileAccess.WRITE)
		f.store_string(JSON.stringify(out, " "))
	get_tree().quit()

## Upgrades a player would own on reaching stage si: parts from earlier wins (same formula as _on_end,
## about 250 kills a stage, boss bonus), spent in a sensible order.
func _auto_ups(si: int) -> Dictionary:
	var parts := 0
	for j in si:
		parts += reward_for(j, true, 250, Data.STAGES[j].t == "b")
	var u := {}
	var order := ["hp", "dmg", "hp", "dmg", "rev", "rr", "mag", "start", "spd", "hp", "dmg", "twc", "rr", "mag", "hp", "dmg", "spd", "hp", "dmg", "hp", "dmg", "hp", "dmg"]
	var mx := {}
	for x in Data.UPS:
		mx[x.k] = x.max
	for k in order:
		var l := int(u.get(k, 0))
		if l >= mx[k]:
			continue
		var c := Data.up_cost(k, l)
		if c > parts:
			break
		parts -= c
		u[k] = l + 1
	return u

# ---------- command-line: perf ----------
func _run_perf() -> void:
	# 300 enemies, six evolved weapons, measure frame time
	DisplayServer.window_set_vsync_mode(DisplayServer.VSYNC_DISABLED)
	game = GameScript.new()
	add_child(game)
	game.setup(int(args.get("stage", "20")), "romi")
	game.perf_mode = true
	game.skip_en_draw = args.has("nodraw")
	game.low_q = args.has("lowq")
	game.dbg_notext = args.has("notext")
	game.dbg_noparts = args.has("noparts")
	game.wp = {fist = 6, chain = 6, bird = 6, flame = 6, meteor = 6, lance = 6, armor = 1, coil = 1, wing = 1, scope = 1}
	_build_hud()
	var kinds := ["walker", "swarm", "split", "shield", "dash", "giant", "shoot", "blink", "guard", "cmd"]
	var target := int(args.get("n", "300"))
	var samples := []
	var proc := []
	var secs := float(args.get("secs", "12"))
	var t_end := Time.get_ticks_msec() + int(secs * 1000)
	var last := Time.get_ticks_usec()
	while Time.get_ticks_msec() < t_end:
		while game.en.size() < target:
			var a := randf() * TAU
			var d := randf_range(60, 330)
			var e = game._spawn_at(kinds[randi() % kinds.size()], game.px + cos(a) * d * 0.8, game.py + sin(a) * d)
			e.hp = 400.0
			e.mhp = 400.0
		await get_tree().process_frame
		var now := Time.get_ticks_usec()
		samples.append((now - last) / 1000.0)
		proc.append(Performance.get_monitor(Performance.TIME_PROCESS) * 1000.0)
		last = now
	samples = samples.slice(30)
	proc = proc.slice(30)
	samples.sort()
	proc.sort()
	var pf := {}
	for k in game.prof:
		if k != "n":
			pf[k] = snapped(game.prof[k] / 1000.0 / maxf(1, game.prof.n), 0.01)
	var res := {prof_ms = pf, pk = game.pk.size(), parts = game.parts.size(), pr = game.pr_list.size(), kills = game.kills, enemies = target, frames = samples.size(), frame_p50 = snapped(samples[samples.size() / 2], 0.01), frame_p95 = snapped(samples[int(samples.size() * 0.95)], 0.01), process_p50 = snapped(proc[proc.size() / 2], 0.01), process_p95 = snapped(proc[int(proc.size() * 0.95)], 0.01), fps_avg = snapped(1000.0 * samples.size() / maxf(1.0, _sum(samples)), 0.1)}
	print("PERF ", JSON.stringify(res))
	if args.has("out"):
		var f := FileAccess.open(args.out, FileAccess.WRITE)
		f.store_string(JSON.stringify(res, " "))
	get_tree().quit()

func _sum(a: Array) -> float:
	var s := 0.0
	for x in a:
		s += x
	return s

# ---------- command-line: screenshots ----------
func _shot(name: String) -> void:
	await get_tree().process_frame
	await get_tree().process_frame
	await RenderingServer.frame_post_draw
	var img := get_viewport().get_texture().get_image()
	DirAccess.make_dir_recursive_absolute(shots_dir)
	img.save_png(shots_dir.path_join(name + ".png"))

func _run_shots() -> void:
	Store.cleared = int(args.get("cleared", "12"))
	Store.parts = 420
	Store.snd = false
	var only: String = args.get("only", "")
	show_title()
	await _shot("01_title")
	show_map()
	await get_tree().create_timer(0.3).timeout
	await _shot("02_map")
	show_chars()
	await _shot("03_chars")
	show_upgrades()
	await _shot("04_upgrades")
	show_settings(show_title)
	await _shot("05_settings")
	var si := int(args.get("stage", "11"))
	show_intro(si)
	await _shot("06_intro")
	start_stage(si, args.get("hero", "romi"))
	game.pend = 0
	slot_queue = 0
	await get_tree().process_frame
	_close_overlay()
	game.bot = true
	game.wp = {fist = 4, chain = 3, saw = 3, armor = 1, tgun = 1, twall = 1}
	_build_hud_refresh()
	for i in 60 * int(args.get("simsecs", "14")):
		game.step(GameScript.STEP)
		if game.over:
			break
	game.bot = false
	game.redraw()
	game._cam_update(0.016)
	await _shot("07_play")
	slot_queue = 0
	_on_slot(1)
	await get_tree().create_timer(0.8).timeout
	await _shot("08_slot")
	if overlay and overlay.has_meta("slot"):
		var sl = overlay.get_meta("slot")
		sl.force_stop()
	await get_tree().create_timer(0.2).timeout
	await _shot("09_slot_result")
	_close_overlay()
	pause()
	await _shot("10_pause")
	_close_overlay()
	_on_end(true, {si = si, t = 61.0, kills = 214, lv = 7, wall = 31, minhp = 0.4, jack = 1, dmg = game.dmg_by if game else {}})
	await get_tree().create_timer(1.6).timeout
	await _shot("11_result")
	get_tree().quit()

func _sim(secs: float) -> void:
	for i in int(60 * secs):
		game.step(GameScript.STEP)
		if game.over:
			break
	game._cam_update(0.016)
	game.redraw()

func _run_store() -> void:
	# store screenshots from real play (bot drives the character, then we freeze and capture)
	Store.cleared = 41
	Store.parts = 860
	Store.snd = false
	seed(7)
	start_stage(11, "romi")
	game.pend = 0
	slot_queue = 0
	await get_tree().process_frame
	_close_overlay()
	game.bot = true
	game.wp = {fist = 5, chain = 4, saw = 3, bird = 3, armor = 2, coil = 1, tgun = 2, twall = 1}
	game.scrap = 40
	game.build("tgun")
	_build_hud_refresh()
	game.want_slot.disconnect(_on_slot)
	_sim(22.0)
	game.callout(tr("T_WALLHIT"))
	game.redraw()
	await _shot("s1_play")
	game.want_slot.connect(_on_slot)
	slot_queue = 0
	game.paused = true
	game.bot = false
	var sl := SlotUI.new()
	sl.main = self
	sl.res = ["lance", "lance", "lance"]
	game.wp["lance"] = 4
	_overlay(sl.build())
	sl.force_stop()
	await get_tree().create_timer(0.3).timeout
	await _shot("s2_jackpot")
	_close_overlay()
	start_stage(12, "sun")
	game.pend = 0
	slot_queue = 0
	await get_tree().process_frame
	_close_overlay()
	game.bot = true
	game.wp = {gust = 5, chain = 4, frost = 3, meteor = 3, lens = 2, armor = 2, tgun = 1, twall = 1}
	game.want_slot.disconnect(_on_slot)
	_build_hud_refresh()
	_sim(game.boss_at + 5.0)
	await _shot("s3_boss")
	_end_game()
	show_chars()
	await _shot("s4_chars")
	show_map()
	await get_tree().create_timer(0.4).timeout
	await _shot("s5_map")
	get_tree().quit()

func _run_fx() -> void:
	# capture the big moments in real time: boss arrival and landing, ultimate, evolution, boss death
	shots_dir = args.fx
	Store.snd = false
	start_stage(int(args.get("stage", "12")), args.get("hero", "romi"))
	game.pend = 0
	slot_queue = 0
	await get_tree().process_frame
	_close_overlay()
	game.want_slot.disconnect(_on_slot)
	game.bot = true
	game.wp = {fist = 5, chain = 4, saw = 3, acid = 3, armor = 1, coil = 1, tgun = 1, twall = 1}
	_build_hud_refresh()
	game.pinv = 1e9
	if game.wp.has("slot_dummy"):
		pass
	_sim(game.boss_at - 1.0)
	game.ult = 0.0
	game.banner_t = 0.0
	game.bot = false
	game.movie_bot = true
	await get_tree().create_timer(0.6).timeout
	await _shot("fx1_boss_arrive")
	await get_tree().create_timer(1.25).timeout
	await _shot("fx2_boss_land")
	# a wall hit up close: three bots thrown into the nearest stone
	var best := Rect2()
	var bd := 1e9
	for w in game.walls:
		var R: Rect2 = w
		var dd := R.get_center().distance_squared_to(Vector2(game.px, game.py))
		if dd < bd and R.size.y < 600:
			bd = dd
			best = R
	for i in 3:
		var e = game._spawn_at("shield", best.get_center().x - 70 - i * 18, best.get_center().y + (i - 1) * 16)
		e.kx = 620.0
		e.ky = 0.0
	await get_tree().create_timer(0.12).timeout
	await _shot("fx2b_wallhit")
	await get_tree().create_timer(2.0).timeout
	game.ult = 1.0
	game.use_ult()
	await get_tree().create_timer(0.25).timeout
	await _shot("fx3_ult")
	await get_tree().create_timer(1.2).timeout
	game.grant("fist", 3)
	await get_tree().create_timer(0.3).timeout
	await _shot("fx4_evolve")
	await get_tree().create_timer(2.0).timeout
	if game.boss and not game.boss.dead:
		game.damage(game.boss, game.boss.hp + 1.0, "fist", 0, 0)
	for i in 8:
		await get_tree().create_timer(0.35).timeout
		await _shot("fx5_boss_seq%d" % i)
	get_tree().quit()

func _run_firstrun() -> void:
	# a brand-new player: language pick, then 1-1 with the wordless guides
	shots_dir = args.firstrun
	Store.cleared = 0
	Store.seen_tips = {}
	Store.lang_chosen = false
	Store.snd = false
	show_lang_pick()
	await _shot("f1_lang")
	show_title()
	await _shot("f2_title")
	start_stage(0, "romi")
	game.pend = 0
	slot_queue = 0
	await get_tree().create_timer(1.2).timeout
	await _shot("f3_move")
	# stand still and let time pass so the stone guide shows
	game.want_slot.disconnect(_on_slot)
	for i in 60 * 6:
		game.step(GameScript.STEP)
	game.redraw()
	await get_tree().create_timer(0.3).timeout
	await _shot("f4_wall")
	game.want_slot.connect(_on_slot)
	_on_slot(1)
	await get_tree().create_timer(0.8).timeout
	await _shot("f5_slot_lever")
	if overlay and overlay.has_meta("slot"):
		overlay.get_meta("slot").force_stop()
	await get_tree().create_timer(0.3).timeout
	await _shot("f6_slot_pick")
	get_tree().quit()

## Release check: play on its own in real time through the real screens for a long while,
## logging memory, object counts and frame times. --soak=<log path> --mins=60
func _run_soak() -> void:
	var path: String = args.soak
	var mins := float(args.get("mins", "60"))
	var f := FileAccess.open(path, FileAccess.WRITE)
	f.store_line("min\tstage\tmem_mb\tobjects\tnodes\torphans\tframe_p50\tframe_p95\tframe_max\tstages_done\twins")
	Store.snd = true
	var t0 := Time.get_ticks_msec()
	var si := int(args.get("from", "0"))
	var done := 0
	var wins := 0
	var frames: Array = []
	var last := Time.get_ticks_usec()
	var next_log := t0 + 30000
	var res_box := {}
	while Time.get_ticks_msec() - t0 < mins * 60000.0:
		res_box.clear()
		start_stage(si, Data.CHARS[done % Data.CHARS.size()].id)
		game.movie_bot = true
		game.ended.connect(func(w, _i): res_box["w"] = w)
		while not res_box.has("w") and Time.get_ticks_msec() - t0 < mins * 60000.0:
			await get_tree().process_frame
			var now := Time.get_ticks_usec()
			frames.append((now - last) / 1000.0)
			last = now
			if Time.get_ticks_msec() >= next_log:
				next_log += 30000
				frames.sort()
				var n := frames.size()
				f.store_line("%.1f\t%s\t%.1f\t%d\t%d\t%d\t%.1f\t%.1f\t%.1f\t%d\t%d" % [(Time.get_ticks_msec() - t0) / 60000.0, Data.label(si), Performance.get_monitor(Performance.MEMORY_STATIC) / 1048576.0, Performance.get_monitor(Performance.OBJECT_COUNT), Performance.get_monitor(Performance.OBJECT_NODE_COUNT), Performance.get_monitor(Performance.OBJECT_ORPHAN_NODE_COUNT), frames[n / 2] if n else 0.0, frames[int(n * 0.95)] if n else 0.0, frames[n - 1] if n else 0.0, done, wins])
				f.flush()
				frames.clear()
		done += 1
		if res_box.get("w", false):
			wins += 1
			si = (si + 1) % Data.stage_count()
		await get_tree().create_timer(2.0).timeout
		last = Time.get_ticks_usec()
	f.store_line("end")
	f.close()
	get_tree().quit()

func _run_ults() -> void:
	# every hero's ultimate, 0.3 s after it fires
	shots_dir = args.ults
	Store.snd = false
	for c in Data.CHARS:
		start_stage(12, c.id)
		game.pend = 0
		await get_tree().process_frame
		_close_overlay()
		game.want_slot.disconnect(_on_slot)
		game.pinv = 1e9
		game.bot = true
		_sim(8.0)
		game.bot = false
		game.movie_bot = true
		game.ult = 1.0
		game.use_ult()
		await get_tree().create_timer(0.3).timeout
		await _shot("ult_" + c.id)
	get_tree().quit()

func _run_firstmin() -> void:
	# the first minutes of a new player: first wall hit, first level up, the 1-4 boss landing
	shots_dir = args.firstmin
	Store.snd = false
	Store.seen_tips = {"moved": true, "slot": true}
	Store.lang_chosen = true
	start_stage(0, "romi")
	game.pend = 0
	await get_tree().create_timer(0.6).timeout
	game.movie_bot = true
	var best := Rect2()
	var bd := 1e9
	for w in game.walls:
		var R: Rect2 = w
		var dd := R.get_center().distance_squared_to(Vector2(game.px, game.py))
		if dd < bd and R.size.y < 600:
			bd = dd
			best = R
	for i in 3:
		var e = game._spawn_at("walker", best.get_center().x - 60 - i * 16, best.get_center().y + (i - 1) * 14)
		e.kx = 560.0
	await get_tree().create_timer(0.25).timeout
	await _shot("m1_first_wall")
	await get_tree().create_timer(1.6).timeout
	game.pxp = game.pneed - 1
	game._drop(game.px + 4, game.py, 0, 3)
	await get_tree().create_timer(0.35).timeout
	await _shot("m2_first_levelup")
	_close_overlay()
	slot_queue = 0
	start_stage(3, "romi")
	game.pend = 0
	await get_tree().process_frame
	_close_overlay()
	game.want_slot.disconnect(_on_slot)
	game.bot = true
	_sim(game.boss_at - 0.4)
	game.bot = false
	game.movie_bot = true
	await get_tree().create_timer(0.9).timeout
	await _shot("m3_boss_falling")
	await get_tree().create_timer(1.15).timeout
	await _shot("m4_boss_landed")
	get_tree().quit()

func _run_wallhint() -> void:
	# 1-1 before any wall hit: the stone glow and the see-through bot slamming into it, with the hint text
	shots_dir = args.wallhint
	Store.snd = false
	Store.seen_tips = {"moved": true, "move": true, "slot": true, "first_wall": true}
	Store.lang_chosen = true
	start_stage(0, "romi")
	game.pend = 0
	await get_tree().process_frame
	_close_overlay()
	game.want_slot.disconnect(_on_slot)
	for target in [11.38, 11.56]:
		while game.t < target - 0.02:
			game.step(GameScript.STEP)
			game.wall_hits = 0
			game.php = game.pmax
		if game.call_t <= 0.0:
			game.callout(tr("T_WALL_HINT"), 3.2)
		game.paused = true
		game._cam_update(0.016)
		game.redraw()
		await _shot("wallhint_%s" % ("flight" if target < 11.5 else "slam"))
		game.paused = false
	get_tree().quit()

func _run_resumetest() -> void:
	# play 1-4 into the boss fight, snapshot, throw the game away, resume, compare
	shots_dir = args.resumetest
	Store.snd = false
	Store.lang_chosen = true
	start_stage(3, "romi")
	game.pend = 0
	await get_tree().process_frame
	_close_overlay()
	game.want_slot.disconnect(_on_slot)
	game.bot = true
	_sim(32.0)
	game.bot = false
	game.snapshot()
	var before := {t = snappedf(game.t, 0.01), hp = snappedf(game.php, 0.1), lv = game.plv, kills = game.kills, en = game.en.size(), wp = game.wp.size(), boss = snappedf(game.boss.hp, 1) if game.boss else -1, tw = game.tws.size()}
	_end_game()
	show_title()
	await get_tree().process_frame
	var has_btn := false
	for b in root.find_children("*", "Button", true, false):
		if (b as Button).text.begins_with(tr("B_RESUME_RUN")):
			has_btn = true
	resume_run()
	await get_tree().process_frame
	var after := {t = snappedf(game.t, 0.01), hp = snappedf(game.php, 0.1), lv = game.plv, kills = game.kills, en = game.en.size(), wp = game.wp.size(), boss = snappedf(game.boss.hp, 1) if game.boss else -1, tw = game.tws.size()}
	print("RESUMETEST title button ", has_btn)
	print("RESUMETEST before ", before)
	print("RESUMETEST after  ", after)
	print("RESUMETEST paused ", game.paused, " overlay ", overlay != null)
	await _shot("resumed")
	GameScript.clear_snapshot()
	get_tree().quit()

func _run_savetest() -> void:
	var P := Store.PATH
	var out := []
	var keep := FileAccess.get_file_as_string(P) if FileAccess.file_exists(P) else ""
	var w := func(path: String, txt: String):
		var fa := FileAccess.open(path, FileAccess.WRITE)
		fa.store_string(txt)
		fa.close()
	# 1. garbage, no backup
	DirAccess.remove_absolute(P + ".bak")
	w.call(P, "\u0000\u0001 not a config ][[[")
	Store.load_all()
	out.append("garbage -> cleared %d parts %d hero %s" % [Store.cleared, Store.parts, Store.hero])
	# 2. a good save twice (second save makes a backup of the first)
	Store.cleared = 5
	Store.parts = 99
	Store.up = {hp = 2}
	Store.save_all()
	Store.cleared = 6
	Store.save_all()
	Store.cleared = 0
	Store.load_all()
	out.append("good -> cleared %d parts %d hp %d" % [Store.cleared, Store.parts, Store.upl("hp")])
	# 3. main file cut in half (as if the app died mid-write), backup present
	var full := FileAccess.get_file_as_string(P)
	w.call(P, full.substr(0, full.length() * 2 / 3))
	Store.load_all()
	out.append("truncated main -> cleared %d (from backup expects 5 or 6)" % Store.cleared)
	# 4. wrong types everywhere
	w.call(P, "[p]\ncleared=\"abc\"\nparts=-50\nup={\"hp\": \"x\", \"dmg\": 99}\nhero=\"nobody\"\n[s]\nlang=7\n[z]\nend=\"ok\"\n")
	Store.load_all()
	out.append("wrong types -> cleared %d parts %d hp %d dmg %d hero %s lang '%s'" % [Store.cleared, Store.parts, Store.upl("hp"), Store.upl("dmg"), Store.hero, Store.lang])
	# 5. leftover temp file from a killed save is ignored
	w.call(P + ".tmp", "half")
	Store.load_all()
	out.append("leftover tmp -> cleared %d" % Store.cleared)
	for l in out:
		print("SAVETEST ", l)
	if keep != "":
		w.call(P, keep)
	DirAccess.remove_absolute(P + ".tmp")

func _run_glyphs() -> void:
	# same characters drawn with the game font under three language settings
	shots_dir = args.glyphs
	var font_path: String = args.get("font", "res://fonts/ui.otf")
	var f: Font = load(font_path) if font_path.begins_with("res://") else FontFile.new()
	if not font_path.begins_with("res://"):
		(f as FontFile).load_dynamic_font(font_path)
	var txt: String = args.get("txt", "直骨角化次画")
	var bg := ColorRect.new()
	bg.color = K.BG
	bg.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.add_child(bg)
	var v := VBoxContainer.new()
	v.position = Vector2(20, 20)
	root.add_child(v)
	for lg in ["", "ja", "zh_TW", "ko"]:
		var l := Label.new()
		l.text = (lg if lg != "" else "auto(" + TranslationServer.get_locale() + ")") + "  " + txt
		l.language = lg
		l.add_theme_font_override("font", f)
		l.add_theme_font_size_override("font_size", 56)
		v.add_child(l)
	await _shot("glyphs")
	get_tree().quit()

func _run_bosses() -> void:
	shots_dir = args.bosses
	start_stage(0, "romi")
	game.pend = 0
	slot_queue = 0
	await get_tree().process_frame
	_close_overlay()
	game.perf_mode = true
	game.paused = true
	var kinds := ["walker", "swarm", "split", "shield", "giant", "bomb", "shoot", "dash"]
	for i in 9:
		var e = game._spawn_at("walker", game.px - 130 + (i % 3) * 130, game.py - 200 + (i / 3) * 140)
		e.sh = 10 + i
		e.r = 40
		e.boss = true
	for i in kinds.size():
		var e = game._spawn_at(kinds[i], game.px - 140 + i * 40, game.py + 230)
	game.redraw()
	await _shot("bosses")
	get_tree().quit()

func _run_movie() -> void:
	# promo footage, recorded with --write-movie. First 3 s: a wall hit, then a jackpot evolution.
	Store.cleared = 41
	Store.lang_chosen = true
	start_stage(int(args.get("stage", "11")), args.get("hero", "romi"))
	game.pend = 0
	slot_queue = 0
	await get_tree().process_frame
	_close_overlay()
	game.banner_t = 0.0
	game.call_t = 0.0
	game.bot = true
	game.wp = {fist = 4, chain = 3, saw = 3, armor = 1, coil = 1, tgun = 1, twall = 1}
	_build_hud_refresh()
	game.want_slot.disconnect(_on_slot)
	_sim(5.0)
	game.want_slot.connect(_on_slot)
	game.bot = false
	game.movie_bot = true
	game.pxp = -int(game.pneed * 1.5)
	slot_queue = 0
	# 0.0 s: three bots slammed into the nearest stone
	var best := Rect2()
	var bd := 1e9
	for w in game.walls:
		var R: Rect2 = w
		var dd := R.get_center().distance_squared_to(Vector2(game.px, game.py))
		if dd < bd and R.size.y < 600:
			bd = dd
			best = R
	for i in 4:
		var e = game._spawn_at("shield", best.get_center().x - 60 - i * 16, best.get_center().y + (i - 1.5) * 14)
		e.kx = 640.0
	await get_tree().create_timer(0.55).timeout
	# 0.6 s: the lever, three alike, evolution by about 2.6 s
	args.erase("_jk")
	_on_slot(1)
	await get_tree().create_timer(9.0).timeout
	if game:
		game.ult = 1.0
		game.use_ult()
	await get_tree().create_timer(float(args.get("secs", "20")) - 12.0).timeout
	# last 2 s: the title
	show_title()
	await get_tree().create_timer(2.0).timeout
	get_tree().quit()

func _build_hud_refresh() -> void:
	if hud:
		hud.queue_free()
	_build_hud()


# ---------- slot lever UI ----------
class SlotHand extends Control:
	## First slot ever: a finger taps the lever, then the best reel. No words needed.
	var ui
	func _process(_d: float) -> void:
		queue_redraw()
	func _draw() -> void:
		var target: Control = ui.lever
		if ui.stopped:
			var best := 0
			var bn := 0
			for i in 3:
				var n: int = ui.res.count(ui.res[i])
				if n > bn:
					bn = n
					best = i
			target = ui.reels[best]
		if target == null or not is_instance_valid(target) or not target.is_visible_in_tree():
			return
		var r := target.get_global_rect()
		var bob := absf(sin(Time.get_ticks_msec() / 220.0)) * 14.0
		var tip := Vector2(r.get_center().x + 10, r.get_center().y + 6 - bob)
		var I = preload("res://scripts/ink.gd")
		draw_arc(Vector2(r.get_center().x + 10, r.get_center().y + 6), 10 + (14.0 - bob), 0, TAU, 20, Color(I.ACC, 0.8), 2.0)
		I.draw_finger(self, tip, 1.1, Color(I.INK), I.DARK)


class SlotUI extends RefCounted:
	var hand: Control = null
	var main
	var res: Array
	var reels: Array = []
	var box: VBoxContainer
	var title: Label
	var info: Label
	var lever: Button
	var rr: Button
	var spinning := false
	var stopped := false
	var tick := 0.0

	func build() -> Control:
		var K2 = main.K
		box = VBoxContainer.new()
		box.add_theme_constant_override("separation", 12)
		box.set_meta("slot_owner", self)
		title = main.lab(main.tr("L_LEVEL") % main.game.plv + "   " + main.tr("L_PULL"), 28)
		box.add_child(title)
		var row := HBoxContainer.new()
		row.add_theme_constant_override("separation", 8)
		row.alignment = BoxContainer.ALIGNMENT_CENTER
		for i in 3:
			var r := Reel.new()
			r.main = main
			r.custom_minimum_size = Vector2(130, 170)
			r.idx = i
			r.k = res[i]
			r.pressed_cb = func(): _choose(i)
			row.add_child(r)
			reels.append(r)
		box.add_child(row)
		info = main.lab(main.tr("L_SLOT_RULE"), 18, K2.DIM)
		box.add_child(info)
		lever = main.btn(main.tr("B_PULL"), _pull, true)
		box.add_child(lever)
		rr = main.btn(main.tr("B_REROLL") % main.game.reroll, _reroll)
		rr.visible = false
		box.add_child(rr)
		box.tree_entered.connect(func():
			var ov = main.overlay
			if ov:
				ov.set_meta("slot", self), CONNECT_ONE_SHOT)
		if not Store.seen_tips.has("slot"):
			hand = SlotHand.new()
			hand.ui = self
			hand.mouse_filter = Control.MOUSE_FILTER_IGNORE
			hand.top_level = true
			box.add_child(hand)
		return box

	func _pull() -> void:
		if spinning or stopped:
			return
		spinning = true
		lever.disabled = true
		for i in 3:
			reels[i].spin = true
		var tw := box.create_tween()
		for i in 3:
			tw.tween_interval(0.35 if i == 0 else 0.3)
			tw.tween_callback(func(): _stop_reel(i))
		tw.tween_callback(_all_stopped)

	func force_stop() -> void:
		if stopped:
			return
		for i in 3:
			_stop_reel(i)
		_all_stopped()

	func _stop_reel(i: int) -> void:
		reels[i].spin = false
		reels[i].k = res[i]
		reels[i].queue_redraw()
		Sfx.play("reel", 1.0 + i * 0.15)

	func _all_stopped() -> void:
		if stopped:
			return
		stopped = true
		spinning = false
		lever.visible = false
		var best := 1
		for i in 3:
			var k: String = res[i]
			var n := res.count(k)
			best = maxi(best, n)
			var l: int = main.game.lv(k)
			var tg: int = main.game.slot_target(k, n)
			var tag := ""
			if n == 3:
				tag = main.tr("L_JACK_EVO") if tg == 6 and l < 6 and Data.WP[k].w else main.tr("L_JACK") + " +%d" % (tg - l)
			elif n == 2:
				tag = main.tr("L_PAIR") + " +%d" % (tg - l)
			else:
				tag = ("+%d" % (tg - l)) if l > 0 else main.tr("L_NEWITEM")
			reels[i].tag = tag
			reels[i].hot = n > 1
			reels[i].choosable = true
			reels[i].queue_redraw()
		title.text = main.tr("L_JACKPOT") if best == 3 else (main.tr("L_DOUBLE") if best == 2 else main.tr("L_CHOOSE"))
		if best > 1:
			Sfx.play("jack", 1.0 if best == 3 else 0.85)
			Store.buzz(60 if best == 3 else 25)
		if main.game.reroll > 0:
			rr.visible = true
			rr.text = main.tr("B_REROLL") % main.game.reroll
		if main.game.bot:
			_choose(res.find(main.game.bot_pick(res)))

	func _reroll() -> void:
		if not stopped:
			return
		main.game.reroll -= 1
		var r2: Array = main.game.slot_roll()
		if r2.is_empty():
			return
		res = r2
		stopped = false
		lever.visible = true
		lever.disabled = false
		rr.visible = false
		title.text = main.tr("L_LEVEL") % main.game.plv + "   " + main.tr("L_PULL")
		for i in 3:
			reels[i].k = res[i]
			reels[i].tag = ""
			reels[i].hot = false
			reels[i].choosable = false
			reels[i].queue_redraw()
		_pull()

	func _choose(i: int) -> void:
		if not stopped or i < 0:
			return
		var k: String = res[i]
		if not Store.seen_tips.has("slot") and not main.game.bot:
			Store.seen_tips["slot"] = true
			Store.save_all()
		main.game.grant(k, res.count(k))
		stopped = false
		main.slot_done()


class Reel extends Control:
	var main
	var idx := 0
	var k := ""
	var tag := ""
	var hot := false
	var spin := false
	var choosable := false
	var pressed_cb: Callable
	var keys: Array = []
	var sp_i := 0
	var sp_t := 0.0

	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_STOP
		keys = Data.WP.keys()

	func _process(d: float) -> void:
		if spin:
			sp_t += d
			if sp_t > 0.05:
				sp_t = 0.0
				sp_i = (sp_i + 1) % keys.size()
				queue_redraw()

	func _gui_input(ev: InputEvent) -> void:
		if choosable and ((ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT) or (ev is InputEventScreenTouch and ev.pressed)):
			accept_event()
			pressed_cb.call()

	func _draw() -> void:
		var KK = main.K
		var key: String = keys[sp_i] if spin else k
		var W: Dictionary = Data.WP[key]
		KK.ink_box(self, Rect2(Vector2(2, 2), size - Vector2(4, 4)), 50 + idx, KK.PANEL2 if not hot else Color(KK.ACC, 0.25), KK.ACC if hot else KK.INK, 2.0 if hot else 1.5)
		Icons.draw_icon(self, key, Vector2(size.x / 2, 56), 30.0, W.col, KK.DARK)
		var f: Font = get_theme_default_font()
		var nm: String = main.tr("W_" + key)
		draw_string(f, Vector2(6, 116), nm, HORIZONTAL_ALIGNMENT_CENTER, size.x - 12, 17, KK.INK)
		if tag != "":
			draw_string(f, Vector2(6, 148), tag, HORIZONTAL_ALIGNMENT_CENTER, size.x - 12, 17, KK.ACC if hot else KK.DIM)


class Icons extends RefCounted:
	## One simple flat glyph per skill (no emoji).
	static func draw_icon(ci: CanvasItem, k: String, c: Vector2, s: float, col: Color, ink: Color) -> void:
		match k:
			"fist":
				ci.draw_rect(Rect2(c - Vector2(s * 0.5, s * 0.4), Vector2(s, s * 0.8)), col)
				for i in 4:
					ci.draw_line(c + Vector2(-s * 0.5 + i * s / 4.0 + s / 8.0, -s * 0.4), c + Vector2(-s * 0.5 + i * s / 4.0 + s / 8.0, 0), ink, 1.5)
			"drain", "repair":
				ci.draw_circle(c, s * 0.45, col)
				ci.draw_arc(c, s * 0.25, 0, PI * 1.5, 12, ink, 2.0)
			"ice", "lance":
				ci.draw_colored_polygon(PackedVector2Array([c + Vector2(0, -s * 0.6), c + Vector2(s * 0.18, s * 0.5), c + Vector2(-s * 0.18, s * 0.5)]), col)
			"chain":
				ci.draw_polyline(PackedVector2Array([c + Vector2(-s * 0.4, -s * 0.5), c + Vector2(s * 0.1, -s * 0.1), c + Vector2(-s * 0.1, 0.1 * s), c + Vector2(s * 0.4, s * 0.5)]), col, 4.0)
			"meteor":
				ci.draw_circle(c + Vector2(s * 0.15, s * 0.15), s * 0.35, col)
				ci.draw_line(c + Vector2(s * 0.15, s * 0.15), c + Vector2(-s * 0.5, -s * 0.5), col, 3.0)
			"saw", "disc":
				var pts := PackedVector2Array()
				for i in 10:
					var a := TAU * i / 10.0
					pts.append(c + Vector2(cos(a), sin(a)) * s * (0.5 if i % 2 == 0 else 0.3))
				ci.draw_colored_polygon(pts, col)
			"flame":
				ci.draw_colored_polygon(PackedVector2Array([c + Vector2(0, -s * 0.6), c + Vector2(s * 0.35, s * 0.3), c + Vector2(0, s * 0.5), c + Vector2(-s * 0.35, s * 0.3)]), col)
			"frost", "gust", "lens":
				ci.draw_arc(c, s * 0.45, 0, TAU, 24, col, 3.0)
				ci.draw_arc(c, s * 0.22, 0, TAU, 16, col, 2.0)
			"bird", "flock", "wing":
				ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.6, -s * 0.1), c + Vector2(0, s * 0.25), c + Vector2(s * 0.6, -s * 0.1), c + Vector2(0, s * 0.05)]), col)
			"boomer":
				ci.draw_arc(c, s * 0.45, PI * 0.9, PI * 2.1, 14, col, 5.0)
			"mark", "scope":
				ci.draw_arc(c, s * 0.4, 0, TAU, 20, col, 2.5)
				ci.draw_line(c - Vector2(s * 0.55, 0), c + Vector2(s * 0.55, 0), col, 1.5)
				ci.draw_line(c - Vector2(0, s * 0.55), c + Vector2(0, s * 0.55), col, 1.5)
			"throw":
				ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.4, -s * 0.2), c + Vector2(0, -s * 0.45), c + Vector2(s * 0.45, -s * 0.1), c + Vector2(s * 0.3, s * 0.4), c + Vector2(-s * 0.3, s * 0.35)]), col)
			"acid":
				ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.55, s * 0.1), c + Vector2(-s * 0.2, -s * 0.25), c + Vector2(s * 0.3, -s * 0.2), c + Vector2(s * 0.55, s * 0.15), c + Vector2(s * 0.1, s * 0.35)]), col)
				ci.draw_arc(c + Vector2(s * 0.1, -s * 0.45), s * 0.12, 0, TAU, 8, col, 2.0)
			"armor":
				ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.45, -s * 0.45), c + Vector2(s * 0.45, -s * 0.45), c + Vector2(s * 0.35, s * 0.2), c + Vector2(0, s * 0.55), c + Vector2(-s * 0.35, s * 0.2)]), col)
			"coil", "amp":
				for i in 3:
					ci.draw_arc(c + Vector2(0, -s * 0.3 + i * s * 0.3), s * 0.35, PI, TAU, 10, col, 3.0)
			"engine":
				ci.draw_rect(Rect2(c - Vector2(s * 0.45, s * 0.3), Vector2(s * 0.9, s * 0.6)), col)
				ci.draw_circle(c, s * 0.15, ink)
			"boots":
				ci.draw_colored_polygon(PackedVector2Array([c + Vector2(-s * 0.2, -s * 0.5), c + Vector2(s * 0.1, -s * 0.5), c + Vector2(s * 0.1, s * 0.1), c + Vector2(s * 0.5, s * 0.25), c + Vector2(s * 0.5, s * 0.45), c + Vector2(-s * 0.2, s * 0.45)]), col)
			"tgun":
				ci.draw_rect(Rect2(c - Vector2(s * 0.35, s * 0.2), Vector2(s * 0.7, s * 0.6)), col)
				ci.draw_line(c, c + Vector2(s * 0.55, -s * 0.35), col, 4.0)
			"twall":
				ci.draw_rect(Rect2(c - Vector2(s * 0.55, s * 0.18), Vector2(s * 1.1, s * 0.36)), col)
			"tpost":
				ci.draw_colored_polygon(PackedVector2Array([c + Vector2(0, -s * 0.6), c + Vector2(s * 0.3, s * 0.5), c + Vector2(-s * 0.3, s * 0.5)]), col)
			_:
				ci.draw_circle(c, s * 0.4, col)


# ---------- HUD drawing ----------
class Hud extends Control:
	var main

	# a long callout (wider than mw at 22) splits into two lines at its sentence break rather than running to the screen edges
	func _callout_lines(f: Font, txt: String, mw: float) -> Array:
		if f.get_string_size(txt, HORIZONTAL_ALIGNMENT_LEFT, -1, 22).x <= mw:
			return [txt]
		for sep in [". ", ": ", "。", "，", "、", ", "]:
			var at := txt.find(sep)
			if at > txt.length() / 5 and at < txt.length() - 2:
				return [txt.substr(0, at + sep.length()).strip_edges(), txt.substr(at + sep.length()).strip_edges()]
		var mid := txt.length() / 2
		var sp := txt.find(" ", mid)
		if sp < 0:
			sp = mid
		return [txt.substr(0, sp).strip_edges(), txt.substr(sp).strip_edges()]

	func _draw() -> void:
		var g = main.game
		if g == null:
			return
		var K2 = main.K
		var sm: Array = main._safe_margins()
		var W := size.x
		var f: Font = get_theme_default_font()
		var top: float = 14.0 + sm[1]
		var I: Dictionary = g.isle
		# darkening for boss arrival and ultimates
		if g.dark > 0:
			draw_rect(Rect2(Vector2.ZERO, size), Color(0.05, 0.06, 0.05, minf(0.6, g.dark)))
		# fog event: the edges close in
		if g.fog > 0:
			var fc := Color(K2.BG, 0.85 * g.fog)
			var e: float = size.x * 0.28 * g.fog
			draw_rect(Rect2(0, 0, size.x, e * 1.6), fc)
			draw_rect(Rect2(0, size.y - e * 1.6, size.x, e * 1.6), fc)
			draw_rect(Rect2(0, 0, e, size.y), fc)
			draw_rect(Rect2(size.x - e, 0, e, size.y), fc)
		# flash
		if g.flash > 0:
			draw_rect(Rect2(Vector2.ZERO, size), Color(g.flash_c, g.flash * 0.35))
		# glowing frame on big moments
		if g.frame_glow > 0:
			var fa: float = g.frame_glow
			for i in 3:
				var w := 10.0 + i * 10.0
				var col := Color(g.frame_c, fa * (0.55 - i * 0.16))
				draw_rect(Rect2(0, 0, size.x, w), col)
				draw_rect(Rect2(0, size.y - w, size.x, w), col)
				draw_rect(Rect2(0, 0, w, size.y), col)
				draw_rect(Rect2(size.x - w, 0, w, size.y), col)
		# banner: big name across the screen
		if g.banner_t > 0:
			var ba: float = minf(1.0, g.banner_t * 3.0)
			var slide: float = clampf((1.8 - g.banner_t) * 6.0, 0.0, 1.0)
			var by := size.y * 0.36
			var bw := size.x * slide
			draw_rect(Rect2((size.x - bw) / 2, by - 54, bw, 92), Color(K2.DARK, 0.82 * ba))
			draw_line(Vector2((size.x - bw) / 2, by - 54), Vector2((size.x + bw) / 2, by - 54), Color(g.banner_c, ba), 3.0)
			draw_line(Vector2((size.x - bw) / 2, by + 38), Vector2((size.x + bw) / 2, by + 38), Color(g.banner_c, ba), 3.0)
			var bs := 40
			while bs > 18 and f.get_string_size(g.banner, HORIZONTAL_ALIGNMENT_LEFT, -1, bs).x > size.x - 40:
				bs -= 2
			draw_string(f, Vector2(20, by + 2), g.banner, HORIZONTAL_ALIGNMENT_CENTER, size.x - 40, bs, Color(g.banner_c, ba))
			draw_string(f, Vector2(20, by + 28), g.banner_sub, HORIZONTAL_ALIGNMENT_CENTER, size.x - 40, 19, Color(K2.INK, ba))
		# low hp pulse on the edges
		var hpk: float = g.php / g.pmax
		if hpk < 0.3:
			var a := (0.3 - hpk) * 1.4 * (0.6 + 0.4 * sin(g.t * 8.0))
			var red := Color(0.85, 0.25, 0.2, a)
			draw_rect(Rect2(0, 0, W, 10), red)
			draw_rect(Rect2(0, size.y - 10, W, 10), red)
			draw_rect(Rect2(0, 0, 10, size.y), red)
			draw_rect(Rect2(W - 10, 0, 10, size.y), red)
		var x0: float = 16.0 + sm[0]
		var bw: float = W - x0 - 96 - sm[2]
		# stage label and time / boss
		var st: Dictionary = g.S
		var tl := "%d" % int(maxf(0.0, st.len - g.t))
		if st.t == "b" and g.boss == null:
			tl += "   " + tr("H_BOSS_IN") % int(maxf(0.0, g.boss_at - g.t))
		draw_string(f, Vector2(x0, top + 20), Data.label(g.si) + "   " + tl, HORIZONTAL_ALIGNMENT_LEFT, bw, 20, K2.INK)
		var prog: float = clampf(g.t / st.len, 0, 1)
		draw_rect(Rect2(x0, top + 30, bw, 6), Color(K2.DARK, 0.8))
		draw_rect(Rect2(x0, top + 30, bw * prog, 6), Color(I.acc))
		# hp
		draw_rect(Rect2(x0, top + 42, bw, 12), Color(K2.DARK, 0.8))
		draw_rect(Rect2(x0, top + 42, bw * hpk, 12), Color(0.82, 0.36, 0.3) if hpk < 0.3 else Color(0.78, 0.74, 0.62))
		draw_rect(Rect2(x0, top + 42, bw, 12), K2.INK, false, 1.0)
		# xp and level
		if not g.M.has("no_level"):
			draw_rect(Rect2(x0, top + 58, bw, 5), Color(K2.DARK, 0.8))
			draw_rect(Rect2(x0, top + 58, bw * clampf(float(g.pxp) / g.pneed, 0, 1), 5), K2.INK)
		draw_string(f, Vector2(x0, top + 86), tr("L_LV") % g.plv + "   " + tr("L_SCRAP") % g.scrap, HORIZONTAL_ALIGNMENT_LEFT, bw, 17, K2.DIM)
		# countdown in the final seconds
		var left: float = st.len - g.t
		if left <= 5.0 and left > 0 and not g.over:
			var fr: float = left - floor(left)
			var cs := int(60 + 30 * fr)
			draw_string(f, Vector2(0, size.y * 0.2), str(int(ceil(left))), HORIZONTAL_ALIGNMENT_CENTER, size.x, cs, Color(0.9, 0.4, 0.32, 0.35 + 0.5 * fr))
		# callout
		if g.call_t > 0:
			var a: float = minf(1.0, g.call_t * 2.0)
			var y := size.y * 0.3
			# wide side margins: phone edges (rounded corners, an embedding frame) can hide the outer pixels
			var mw := W - 64
			var lines := _callout_lines(f, g.call_text, W * 0.72)
			var fs := 26 if lines.size() == 1 else 22
			var widest := func(n: int) -> float:
				var m := 0.0
				for ln in lines:
					m = maxf(m, f.get_string_size(ln, HORIZONTAL_ALIGNMENT_LEFT, -1, n).x)
				return m
			while fs > 13 and widest.call(fs) > mw:
				fs -= 1
			var lh := fs + 8.0
			var extra := lh * (lines.size() - 1)
			draw_rect(Rect2(0, y - 34, W, 52 + extra), Color(K2.DARK, 0.55 * a))
			draw_line(Vector2(0, y - 34), Vector2(W, y - 34), Color(I.acc, a), 1.0)
			draw_line(Vector2(0, y + 18 + extra), Vector2(W, y + 18 + extra), Color(I.acc, a), 1.0)
			for li in lines.size():
				draw_string(f, Vector2(32, y + li * lh), lines[li], HORIZONTAL_ALIGNMENT_CENTER, mw, fs, Color(K2.INK, a))
		# boss off-screen arrow
		if g.boss != null and not g.boss.dead:
			var vp := get_viewport_rect().size
			var rel: Vector2 = (Vector2(g.boss.x, g.boss.y) - Vector2(g.px, g.py)) * g.cam.zoom
			if absf(rel.x) > vp.x / 2 or absf(rel.y) > vp.y / 2:
				var c := vp / 2 + rel.limit_length(minf(vp.x, vp.y) / 2 - 40)
				var d := rel.normalized()
				var n := Vector2(-d.y, d.x)
				draw_colored_polygon(PackedVector2Array([c + d * 14, c - d * 8 + n * 9, c - d * 8 - n * 9]), Color(0.85, 0.3, 0.25))
		# first stage, no words needed: a finger drags across the lower screen until the player moves
		if g.si == 0 and not Store.seen_tips.has("moved"):
			var ph: float = fmod(g.t, 2.2) / 2.2
			var ez := 0.5 - 0.5 * cos(ph * TAU)
			var base := Vector2(size.x / 2, size.y * 0.72)
			var fp := base + Vector2(lerpf(-90, 90, ez), -24 * sin(ez * PI))
			draw_arc(base + Vector2(-90, 0), 34, 0, TAU, 28, Color(K2.INK, 0.35), 2.0)
			for i in 6:
				var q := base + Vector2(lerpf(-90, 90, i / 5.0), -24 * sin(i / 5.0 * PI))
				draw_circle(q, 3, Color(K2.INK, 0.35))
			K2.draw_finger(self, fp, 1.2, Color(K2.INK, 0.95), K2.DARK)
		# joystick
		if g.joy_on:
			draw_arc(g.joy_o, 70, 0, TAU, 32, Color(K2.INK, 0.35), 1.5)
			draw_circle(g.joy_o + g.joy_v * 70, 18, Color(K2.INK, 0.35))


class Portrait extends Control:
	## The hero's silhouette, drawn with the same code as in play.
	var id := "romi"
	var col := Color.WHITE
	func _ready() -> void:
		mouse_filter = Control.MOUSE_FILTER_IGNORE
	func _draw() -> void:
		var I = preload("res://scripts/ink.gd")
		draw_rect(Rect2(Vector2(4, 4), size - Vector2(8, 8)), Color(I.DARK, 0.5))
		var G = preload("res://scripts/game.gd")
		G.draw_hero(self, id, size / 2 + Vector2(0, 10), 1.9, col, I.DARK, 1.0, 0.2, 0.0)


class Deco extends Control:
	## Menu background: big flat island masses in one colour family, a sea band, thin lines, a ferry, bluebirds.
	func _draw() -> void:
		var K2 = preload("res://scripts/ink.gd")
		var r := RandomNumberGenerator.new()
		r.seed = 7
		var s := size
		var sea := s.y * 0.46
		draw_rect(Rect2(0, sea, s.x, s.y - sea), Color("2b3633"))
		for i in 14:
			var y := sea + 14 + i * 22.0
			var x := r.randf() * s.x
			draw_line(Vector2(x, y), Vector2(x + r.randf_range(30, 90), y), Color(K2.INK, 0.10), 1.0)
		# far islands
		draw_colored_polygon(PackedVector2Array([Vector2(s.x * 0.05, sea), Vector2(s.x * 0.18, sea - 40), Vector2(s.x * 0.3, sea - 52), Vector2(s.x * 0.42, sea)]), Color("323d34"))
		draw_colored_polygon(PackedVector2Array([Vector2(s.x * 0.55, sea), Vector2(s.x * 0.7, sea - 70), Vector2(s.x * 0.78, sea - 96), Vector2(s.x * 0.86, sea - 64), Vector2(s.x, sea - 30), Vector2(s.x, sea)]), Color("36443a"))
		draw_line(Vector2(s.x * 0.78, sea - 96), Vector2(s.x * 0.78, sea - 128), Color(K2.INK, 0.5), 1.5)
		draw_circle(Vector2(s.x * 0.78, sea - 130), 3, Color("e2c46a"))
		# near island
		draw_colored_polygon(PackedVector2Array([Vector2(0, s.y * 0.6), Vector2(s.x * 0.3, s.y * 0.56), Vector2(s.x * 0.62, s.y * 0.59), Vector2(s.x, s.y * 0.55), Vector2(s.x, s.y), Vector2(0, s.y)]), Color("3c4a3a"))
		for i in 10:
			var p := Vector2(r.randf() * s.x, s.y * 0.6 + r.randf() * s.y * 0.38)
			for k in 3:
				draw_line(p + Vector2(k * 4, 0), p + Vector2(k * 6 + 3, -16), Color(K2.INK, 0.18), 1.0)
		# ferry going home
		var f := Vector2(s.x * 0.62, sea + 34)
		draw_colored_polygon(PackedVector2Array([f + Vector2(-34, 0), f + Vector2(34, 0), f + Vector2(26, 12), f + Vector2(-26, 12)]), Color("1c241e"))
		draw_rect(Rect2(f + Vector2(-12, -14), Vector2(22, 14)), Color("1c241e"))
		draw_circle(f + Vector2(4, -8), 2.5, Color("e2c46a"))
		draw_line(f + Vector2(-40, 14), f + Vector2(40, 14), Color(K2.INK, 0.35), 1.0)
		# bluebirds, the one accent colour
		for i in 4:
			var c := Vector2(s.x * (0.58 + i * 0.09), s.y * (0.13 + 0.035 * (i % 2)))
			var w := 15.0 - i * 2.5
			draw_colored_polygon(PackedVector2Array([c + Vector2(-w, -w * 0.25), c + Vector2(0, w * 0.35), c + Vector2(w, -w * 0.25), c + Vector2(0, w * 0.08)]), Color("2f7bff"))
