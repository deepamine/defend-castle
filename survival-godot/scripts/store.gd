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
	var c := ConfigFile.new()
	if c.load(PATH) != OK:
		return
	cleared = c.get_value("p", "cleared", 0)
	best = c.get_value("p", "best", {})
	parts = c.get_value("p", "parts", 0)
	up = c.get_value("p", "up", {})
	hero = c.get_value("p", "hero", "romi")
	seen_tips = c.get_value("p", "tips", {})
	snd = c.get_value("s", "snd", true)
	music = c.get_value("s", "music", true)
	vib = c.get_value("s", "vib", true)
	lang = c.get_value("s", "lang", "")
	lang_chosen = c.get_value("s", "lang_chosen", false)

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
	c.save(PATH)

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
