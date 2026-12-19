extends Node
## Save data (progress) and settings. Local file only; nothing leaves the device.

const PATH := "user://save.cfg"

var cleared := 0          # number of stages cleared in order (next playable = cleared)
var best := {}            # stage index -> best time
var parts := 0            # meta currency
var up := {}              # upgrade levels
var hero := "romi"
var seen_tips := {}
# settings
var snd := true
var music := true
var vib := true
var lang := ""            # "" = follow device
var lang_chosen := false

func _ready() -> void:
	load_all()
	apply_lang()

func load_all() -> void:
	cleared = 0; best = {}; parts = 0; up = {}; hero = "romi"; seen_tips = {}
	snd = true; music = true; vib = true; lang = ""; lang_chosen = false
	# main file first, then the backup kept by the previous save; a broken file never stops the game
	for p in [PATH, PATH + ".bak"]:
		var c := ConfigFile.new()
		# the end marker is written last, so a cut-off file never passes
		if FileAccess.file_exists(p) and c.load(p) == OK and c.has_section("p") and c.get_value("z", "end", "") == "ok":
			_read(c)
			return

func _read(c: ConfigFile) -> void:
	cleared = clampi(_int(c.get_value("p", "cleared", 0)), 0, Data.stage_count())
	parts = maxi(0, _int(c.get_value("p", "parts", 0)))
	var b = c.get_value("p", "best", {})
	best = b if b is Dictionary else {}
	up = {}
	var u = c.get_value("p", "up", {})
	if u is Dictionary:
		for x in Data.UPS:
			if u.has(x.k):
				up[x.k] = clampi(_int(u[x.k]), 0, x.max)
	var h = c.get_value("p", "hero", "romi")
	hero = h if h is String and Data.char_by_id(h).id == h else "romi"
	var tp = c.get_value("p", "tips", {})
	seen_tips = tp if tp is Dictionary else {}
	snd = c.get_value("s", "snd", true) == true
	music = c.get_value("s", "music", true) == true
	vib = c.get_value("s", "vib", true) == true
	var l = c.get_value("s", "lang", "")
	lang = l if l is String and l in ["", "ko", "en", "zh_TW", "ja"] else ""
	lang_chosen = c.get_value("s", "lang_chosen", false) == true

func _int(v) -> int:
	if v is int or v is float:
		return int(v)
	if v is String and v.is_valid_int():
		return v.to_int()
	return 0

## Write to a temporary file, keep the last good file as a backup, then swap in.
## A crash or force-quit mid-write leaves either the old file or the backup intact.
func save_all() -> void:
	var c := ConfigFile.new()
	c.set_value("p", "cleared", cleared)
	c.set_value("p", "best", best)
	c.set_value("p", "parts", parts)
	c.set_value("p", "up", up)
	c.set_value("p", "hero", hero)
	c.set_value("p", "tips", seen_tips)
	c.set_value("s", "snd", snd)
	c.set_value("s", "music", music)
	c.set_value("s", "vib", vib)
	c.set_value("s", "lang", lang)
	c.set_value("s", "lang_chosen", lang_chosen)
	c.set_value("z", "end", "ok")
	var tmp := PATH + ".tmp"
	if c.save(tmp) != OK:
		return
	var d := DirAccess.open("user://")
	if d == null:
		return
	if FileAccess.file_exists(PATH):
		d.copy(PATH, PATH + ".bak")
	d.rename(tmp, PATH)

func upl(k: String) -> int:
	return int(up.get(k, 0))

func device_lang() -> String:
	var l := OS.get_locale()
	if l.begins_with("ko"):
		return "ko"
	if l.begins_with("ja"):
		return "ja"
	if l.begins_with("zh"):
		return "zh_TW"
	return "en"

func apply_lang() -> void:
	TranslationServer.set_locale(lang if lang != "" else device_lang())

func char_open(id: String) -> bool:
	var c := Data.char_by_id(id)
	return cleared >= int(c.unlock)

func buzz(ms: int) -> void:
	if vib:
		Input.vibrate_handheld(ms)

func reset() -> void:
	cleared = 0; best = {}; parts = 0; up = {}; hero = "romi"; seen_tips = {}
	save_all()
