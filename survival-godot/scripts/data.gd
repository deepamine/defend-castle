extends Node
## Static game data: characters, enemies, weapons, islands and stages.
## All player-facing text lives in i18n/strings.csv; here we only keep keys.

# ---------- characters ----------
# rule/weakness text: CH_<id>_RULE / CH_<id>_WEAK. Numbers below implement them.
const CHARS := [
	{id="romi", col=Color("f0b030"), w="fist", unlock=0, m={wall=1.5, mag=0.7}},
	{id="aida", col=Color("d8482e"), w="drain", unlock=2, m={lifesteal=0.06, hp=0.75, noregen=1}},
	{id="finn", col=Color("8fd0ff"), w="ice", unlock=4, m={chill=0.3, dmg=0.8}},
	{id="sun", col=Color("c8b088"), w="gust", unlock=6, m={wall=3.0, hp=0.5}},
	{id="bora", col=Color("9aa86a"), w="throw", unlock=8, m={throw_only=1}},
	{id="juno", col=Color("6fb8ff"), w="lance", unlock=10, m={spd=1.4, move_fire=1}},
	{id="mujin", col=Color("b8bca8"), w="saw", unlock=13, m={spd=0.65, turrets=2, twcap=4}},
	{id="kit", col=Color("f0d070"), w="disc", unlock=16, m={no_level=1, chest_every=16.0}},
	{id="seo", col=Color("efe6d0"), w="chain", unlock=19, m={still=2.4, moving=0.65}},
	{id="hana", col=Color("ff6a2a"), w="flame", unlock=22, m={dmg=2.0, hp=0.35}},
	{id="ollie", col=Color("2f7bff"), w="flock", unlock=24, m={wslots=2}},
	{id="mira", col=Color("9cc8ff"), w="mark", unlock=27, m={mag=50.0, horde=1.25}},
	{id="tae", col=Color("7a6a50"), w="frost", unlock=29, m={hp=2.0, big=1, wslots=3}},
	{id="dodam", col=Color("e2d6b8"), w="meteor", unlock=32, m={one_weapon=1, dmg=2.6}},
	{id="rin", col=Color("bfe6ff"), w="boomer", unlock=34, m={dodge=0.35, noheal=1}},
]

func char_by_id(id: String) -> Dictionary:
	for c in CHARS:
		if c.id == id:
			return c
	return CHARS[0]

# ---------- enemies ----------
# sh: 0 blob, 1 bird, 2 beast, 3 giant. b: behaviour.
const EN := {
	walker={sh=0, r=10, hp=6, sp=42, dmg=6, xp=1, b="walk"},
	swarm={sh=1, r=8, hp=4, sp=96, dmg=4, xp=1, b="swarm", fly=1},
	split={sh=2, r=12, hp=15, sp=38, dmg=8, xp=2, b="split"},
	bomb={sh=0, r=9, hp=8, sp=82, dmg=14, xp=2, b="bomb"},
	shoot={sh=0, r=10, hp=11, sp=46, dmg=7, xp=2, b="shoot"},
	shield={sh=3, r=12, hp=22, sp=44, dmg=8, xp=2, b="shield"},
	dash={sh=3, r=15, hp=38, sp=42, dmg=13, xp=3, b="dash"},
	giant={sh=3, r=16, hp=70, sp=32, dmg=14, xp=4, b="walk"},
	eng={sh=0, r=9, hp=10, sp=58, dmg=5, xp=2, b="eng"},
	line={sh=0, r=10, hp=9, sp=120, dmg=9, xp=1, b="line"},
	ringer={sh=2, r=11, hp=12, sp=40, dmg=8, xp=1, b="ringer"},
	guard={sh=3, r=13, hp=30, sp=50, dmg=8, xp=3, b="guard"},
	cmd={sh=3, r=15, hp=55, sp=36, dmg=10, xp=5, b="cmd"},
	trap={sh=0, r=10, hp=14, sp=50, dmg=14, xp=2, b="trap"},
	blink={sh=1, r=9, hp=12, sp=60, dmg=9, xp=2, b="blink", fly=1},
	refl={sh=3, r=14, hp=30, sp=40, dmg=11, xp=3, b="refl"},
}

const BOSSES := [
	{id="swan", r=40, hp=1000, sp=30, dmg=17, atk=["stomp"]},
	{id="ironman", r=42, hp=1650, sp=26, dmg=20, atk=["roots"]},
	{id="fortress", r=48, hp=2150, sp=24, dmg=23, atk=["pull", "stomp"]},
	{id="colossus", r=46, hp=2600, sp=28, dmg=23, atk=["scythe", "roots"]},
	{id="warden", r=50, hp=3200, sp=28, dmg=27, atk=["stomp", "roots", "pull", "scythe"]},
	{id="ram", r=44, hp=3500, sp=34, dmg=26, atk=["charge", "stomp"]},
	{id="hive", r=46, hp=3700, sp=26, dmg=24, atk=["summon", "scythe"]},
	{id="crown", r=52, hp=4200, sp=28, dmg=28, atk=["charge", "pull", "roots"]},
	{id="sky", r=56, hp=4800, sp=30, dmg=30, atk=["stomp", "roots", "pull", "scythe", "charge", "summon"]},
]

# ---------- weapons and gear ----------
# w: 1 weapon, 0 gear, tw: turret. max level; weapons evolve at 6 with their pair gear.
const WP := {
	fist={w=1, col=Color("f0b030"), pair="armor"},
	drain={w=1, col=Color("e25046"), pair="repair"},
	ice={w=1, col=Color("8fd0ff"), pair="boots"},
	chain={w=1, col=Color("6fb8ff"), pair="coil"},
	meteor={w=1, col=Color("ff8a4a"), pair="scope"},
	saw={w=1, col=Color("c8ccc0"), pair="engine"},
	flame={w=1, col=Color("ff6a2a"), pair="armor"},
	frost={w=1, col=Color("bfe6ff"), pair="boots"},
	bird={w=1, col=Color("2f7bff"), pair="coil"},
	lance={w=1, col=Color("efe6d0"), pair="wing"},
	disc={w=1, col=Color("c8ccc0"), pair="engine"},
	boomer={w=1, col=Color("f0b030"), pair="wing"},
	gust={w=1, col=Color("bfe6ff"), pair="lens"},
	mark={w=1, col=Color("d8482e"), pair="amp"},
	acid={w=1, col=Color("a8b86a"), pair="lens"},
	throw={w=1, col=Color("9aa86a"), pair="amp", hero_only=1},
	flock={w=1, col=Color("2f7bff"), pair="coil", hero_only=1},
	armor={w=0, max=5, col=Color("c8b088")},
	repair={w=0, max=4, col=Color("8cd890")},
	coil={w=0, max=4, col=Color("9cc8ff")},
	engine={w=0, max=4, col=Color("e2d6b8")},
	boots={w=0, max=4, col=Color("b8bca8")},
	wing={w=0, max=4, col=Color("efe6d0")},
	lens={w=0, max=4, col=Color("bfe6ff")},
	amp={w=0, max=4, col=Color("d8482e")},
	scope={w=0, max=4, col=Color("f0d070")},
	tgun={w=0, tw=1, max=5, col=Color("c8b088"), cost=14},
	twall={w=0, tw=1, max=5, col=Color("8a8f86"), cost=8},
	tpost={w=0, tw=1, max=5, col=Color("f0b030"), cost=22},
}

const UPS := [
	{k="hp", max=8}, {k="dmg", max=8}, {k="spd", max=5}, {k="mag", max=5},
	{k="rev", max=1}, {k="twc", max=4}, {k="rr", max=3}, {k="start", max=1},
]

func up_cost(k: String, lv: int) -> int:
	return int(round(35.0 * pow(1.6, lv) * (5.0 if k in ["rev", "start"] else 1.0)))

# ---------- islands ----------
# hue family: base (most of the screen), mk/mk2 (ground shapes), line (thin ink lines), acc (one accent)
const ISLES := [
	{id="hangang", base=Color("3c4a3a"), mk=Color("4d5c48"), mk2=Color("6b6f4a"), ink=Color("1f2a22"), line=Color("8a8f86"), acc=Color("e2c46a"), dec="reed", boss=0},
	{id="namsan", base=Color("34402f"), mk=Color("435238"), mk2=Color("55603e"), ink=Color("1c2418"), line=Color("7a8a5a"), acc=Color("d8b030"), dec="pine", boss=1},
	{id="bugak", base=Color("3a3a34"), mk=Color("48463e"), mk2=Color("6a6450"), ink=Color("1e1e1a"), line=Color("8a8f86"), acc=Color("e09050"), dec="rock", boss=2},
	{id="gwanak", base=Color("2f3a3e"), mk=Color("3b484c"), mk2=Color("4c5a5a"), ink=Color("172024"), line=Color("8a9aa0"), acc=Color("e8c070"), dec="puddle", boss=3},
	{id="inwang", base=Color("2e3430"), mk=Color("3a423c"), mk2=Color("50584a"), ink=Color("161a17"), line=Color("8a9080"), acc=Color("d8604a"), dec="ruin", boss=4},
	{id="acha", base=Color("3e3530"), mk=Color("4c413a"), mk2=Color("6a5a4a"), ink=Color("201a16"), line=Color("a08a70"), acc=Color("f0c060"), dec="sand", boss=5},
	{id="dobong", base=Color("343a44"), mk=Color("404856"), mk2=Color("5a6474"), ink=Color("181c24"), line=Color("a0aabb"), acc=Color("f0e0a0"), dec="snow", boss=6},
	{id="bukhan", base=Color("2c3a34"), mk=Color("364840"), mk2=Color("4a6458"), ink=Color("141e1a"), line=Color("7aa08a"), acc=Color("e8a050"), dec="pine", boss=7},
	{id="sky", base=Color("33324a"), mk=Color("403e5a"), mk2=Color("5a5878"), ink=Color("18172a"), line=Color("a8a4c8"), acc=Color("f0c860"), dec="cloud", boss=8},
]

# ---------- stages ----------
# isle, type (n normal, e elite, b boss), terrain, len (s), unlocks (weapons/gear, turrets, enemies)
# Stage names: STG_<index>; island story: ISLE_<id>_STORY.
const STAGES := [
	# Hangang (4): the first stage has one enemy kind and the hero weapon only
	{i=0, t="n", ter="", len=45, u={e=["walker"]}},
	{i=0, t="n", ter="water", len=50, u={w=["bird"], g=["boots"], e=["swarm"]}},
	{i=0, t="e", ter="", len=55, u={w=["meteor"], g=["coil"], e=["split"]}},
	{i=0, t="b", ter="", len=60, u={w=["saw"], tw=["tgun"], e=["bomb"]}},
	# Namsan (4)
	{i=1, t="n", ter="", len=55, u={w=["frost"], tw=["twall"], e=["shield"], ev=["supply"]}},
	{i=1, t="n", ter="ruins", len=60, u={w=["flame"], g=["engine"], e=["dash", "eng"], ev=["fog"]}},
	{i=1, t="e", ter="narrow", len=60, u={g=["scope"], e=["line"], ev=["tide"]}},
	{i=1, t="b", ter="", len=65, u={tw=["tpost"], g=["armor"]}},
	# Bugak (5)
	{i=2, t="n", ter="", len=60, u={w=["lance"], e=["guard"], ev=["bounty"]}},
	{i=2, t="n", ter="ruins", len=60, u={w=["disc"], g=["wing"], e=["trap"], ev=["strike"]}},
	{i=2, t="n", ter="mines", len=60, u={e=["ringer", "shoot"]}},
	{i=2, t="e", ter="", len=65, u={w=["acid"], g=["lens"], e=["cmd"], ev=["cage"]}},
	{i=2, t="b", ter="ruins", len=70, u={}},
	# Gwanak (5)
	{i=3, t="n", ter="water", len=60, u={w=["boomer"], e=["blink"]}},
	{i=3, t="n", ter="ruins", len=65, u={g=["amp", "repair"], e=["refl"]}},
	{i=3, t="e", ter="narrow", len=65, u={e=["giant"]}},
	{i=3, t="n", ter="", len=65, u={w=["mark"]}},
	{i=3, t="b", ter="", len=70, u={}},
	# Inwang (5)
	{i=4, t="n", ter="", len=60, u={w=["gust"]}},
	{i=4, t="n", ter="ruins", len=65, u={}},
	{i=4, t="n", ter="water", len=65, u={}},
	{i=4, t="e", ter="mines", len=65, u={}},
	{i=4, t="b", ter="", len=70, u={}},
	# Acha (5)
	{i=5, t="n", ter="", len=60, u={}},
	{i=5, t="n", ter="narrow", len=65, u={}},
	{i=5, t="e", ter="ruins", len=65, u={}},
	{i=5, t="n", ter="water", len=65, u={}},
	{i=5, t="b", ter="", len=70, u={}},
	# Dobong (5)
	{i=6, t="n", ter="", len=60, u={}},
	{i=6, t="n", ter="mines", len=65, u={}},
	{i=6, t="e", ter="", len=65, u={}},
	{i=6, t="n", ter="ruins", len=65, u={}},
	{i=6, t="b", ter="", len=70, u={}},
	# Bukhan (5)
	{i=7, t="n", ter="water", len=60, u={}},
	{i=7, t="e", ter="narrow", len=65, u={}},
	{i=7, t="n", ter="ruins", len=65, u={}},
	{i=7, t="n", ter="mines", len=65, u={}},
	{i=7, t="b", ter="", len=75, u={}},
	# Sky (4)
	{i=8, t="n", ter="", len=60, u={}},
	{i=8, t="e", ter="ruins", len=65, u={}},
	{i=8, t="n", ter="water", len=65, u={}},
	{i=8, t="b", ter="", len=80, u={}},
]

# per-island enemy mix: [kind, from second, weight]. Enemies only appear once unlocked by stage.
const MIX := [
	[["walker", 0, 6], ["swarm", 12, 2], ["split", 20, 2], ["bomb", 30, 2]],
	[["walker", 0, 4], ["eng", 0, 2], ["swarm", 10, 3], ["shield", 20, 2], ["dash", 30, 1], ["line", 25, 2], ["bomb", 35, 2]],
	[["walker", 0, 3], ["shoot", 0, 3], ["shield", 10, 2], ["bomb", 20, 2], ["guard", 20, 1], ["trap", 25, 1], ["ringer", 15, 2], ["split", 30, 2], ["cmd", 35, 1]],
	[["split", 0, 3], ["swarm", 8, 3], ["shoot", 15, 2], ["dash", 20, 2], ["blink", 10, 2], ["refl", 20, 1], ["bomb", 25, 2], ["giant", 30, 1]],
	[["walker", 0, 3], ["line", 5, 2], ["shield", 10, 2], ["guard", 15, 1], ["trap", 20, 1], ["blink", 20, 2], ["refl", 25, 1], ["cmd", 30, 1], ["giant", 35, 1]],
	[["split", 0, 3], ["dash", 5, 2], ["bomb", 10, 3], ["ringer", 10, 2], ["eng", 15, 2], ["giant", 25, 1], ["cmd", 30, 1]],
	[["swarm", 0, 4], ["shoot", 5, 3], ["blink", 10, 2], ["refl", 15, 2], ["trap", 20, 1], ["guard", 20, 1], ["giant", 30, 1]],
	[["line", 0, 3], ["walker", 0, 3], ["shield", 5, 2], ["dash", 10, 2], ["ringer", 10, 2], ["cmd", 20, 1], ["giant", 25, 2], ["bomb", 25, 2]],
	[["swarm", 0, 3], ["blink", 0, 3], ["refl", 5, 2], ["giant", 10, 2], ["cmd", 15, 1], ["guard", 15, 1], ["shoot", 10, 2], ["dash", 15, 2], ["bomb", 20, 2]],
]

const UNLOCK_CHAR_ORDER := ["romi", "aida", "finn", "sun", "bora", "juno", "mujin", "kit", "seo", "hana", "ollie", "mira", "tae", "dodam", "rin"]

var _unlock_cache := {}

func stage_count() -> int:
	return STAGES.size()

func label(si: int) -> String:
	var s = STAGES[si]
	var p := 0
	for j in range(si):
		if STAGES[j].i == s.i:
			p += 1
	return "%d-%d" % [s.i + 1, p + 1]

## Everything unlocked up to and including stage si.
func unlocked(si: int) -> Dictionary:
	if _unlock_cache.has(si):
		return _unlock_cache[si]
	var U := {w = {}, g = {}, tw = {}, e = {}, ev = {}}
	for j in range(si + 1):
		var u: Dictionary = STAGES[j].u
		for k in u:
			for x in u[k]:
				if k in U:
					U[k][x] = true
	# gear the first stages always know
	U.g["armor"] = true
	_unlock_cache[si] = U
	return U

## Difficulty: smooth climb over 42 stages, first two gentle; late curve flattens (from the HTML 7th edition).
func scale(si: int) -> float:
	var n := float(STAGES.size() - 1)
	if si < 2:
		return [1.0, 1.15][si]
	var r := si / n
	var b := r if r < 0.55 else 0.55 + (r - 0.55) * 0.95
	var s := 1.2 + b * 3.9
	var st = STAGES[si]
	if st.t == "b" and st.i < 3:
		s += 0.15
	if _isle_pos(si) == 0 and st.i >= 3:
		s *= 0.9
	if st.ter == "narrow":
		s *= 0.88
	# per-island trim after bot measurements (Dobong ran harder than Bukhan; Sky is the finale)
	s *= [1.0, 1.0, 1.0, 1.12, 1.15, 1.15, 0.95, 1.0, 1.08][st.i]
	return s * _test_mul()

var _tm := -1.0
## balance experiments only: --sx=<mul> scales every enemy (no effect in normal play)
func _test_mul() -> float:
	if _tm < 0:
		_tm = 1.0
		for a in OS.get_cmdline_user_args():
			if a.begins_with("--sx="):
				_tm = float(a.substr(5))
	return _tm

# enemy hit strength per island (bot balance pass 9: mid upgrades won nearly every stage on islands 4-7)
const ISLE_DMG := [1.0, 1.0, 1.05, 1.8, 1.95, 2.25, 2.3, 1.35, 1.3]
var _rm := -1.0
var _dm := -1.0
func test_arg(key: String) -> float:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--" + key + "="):
			return float(a.substr(key.length() + 3))
	return 1.0

func rate(si: int) -> float:
	if _rm < 0:
		_rm = test_arg("rx")
		_dm = test_arg("dx")
	return _rate(si) * _rm

func _rate(si: int) -> float:
	if si < 2:
		return [0.32, 0.5][si]
	var n := float(STAGES.size() - 1)
	var r := si / n
	var b := r if r < 0.55 else 0.55 + (r - 0.55) * 0.65
	return 0.6 + b * 0.95 + (0.06 if STAGES[si].t == "e" else 0.0)

func cap(si: int) -> int:
	if si < 2:
		return [36, 80][si]
	return int(110 + si / float(STAGES.size() - 1) * 230)

func _isle_pos(si: int) -> int:
	var p := 0
	for j in range(si):
		if STAGES[j].i == STAGES[si].i:
			p += 1
	return p

func xp_mul(si: int) -> float:
	if si < 4:
		return [0.5, 0.85, 1.0, 1.1][si]
	if si < 8:
		return 0.95
	return 0.8
