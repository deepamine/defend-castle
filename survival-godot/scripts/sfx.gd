extends Node
## Calm sounds made in code at start-up (no audio files): soft plucks, wood knocks, low pads.

const RATE := 22050
const NAMES := ["hit", "kill", "xp", "wall", "hurt", "shot", "boom", "level", "jack", "reel", "warn", "click", "clear", "music_0", "music_1", "music_2", "music_3", "music_4", "music_5", "music_6", "music_7", "music_8"]
var streams := {}
var players: Array[AudioStreamPlayer] = []
var last := {}
var music_player: AudioStreamPlayer
var _gap := {hit = 0.05, xp = 0.04, kill = 0.035, wall = 0.06, hurt = 0.2, shot = 0.07}

func _ready() -> void:
	for i in 12:
		var p := AudioStreamPlayer.new()
		add_child(p)
		players.append(p)
	music_player = AudioStreamPlayer.new()
	music_player.volume_db = -14.0
	add_child(music_player)
	if "--bake-sfx" in OS.get_cmdline_user_args():
		_build()
		DirAccess.make_dir_recursive_absolute("res://assets/sfx")
		for k in streams:
			streams[k].save_to_wav("res://assets/sfx/%s.wav" % k)
		print("baked ", streams.size())
		get_tree().quit()
		return
	# sounds are baked into assets/sfx by --bake-sfx so start-up does no synthesis
	for k in NAMES:
		var p := "res://assets/sfx/%s.wav" % k
		if ResourceLoader.exists(p):
			streams[k] = load(p)
	if streams.size() < NAMES.size():
		_build()
	for i in ISLE_MUSIC.size():
		var m: AudioStreamWAV = streams.get("music_%d" % i)
		if m:
			m.loop_mode = AudioStreamWAV.LOOP_FORWARD
			m.loop_begin = 0
			m.loop_end = int(m.get_length() * m.mix_rate)

func _wav(data: PackedFloat32Array, loop := false) -> AudioStreamWAV:
	var w := AudioStreamWAV.new()
	w.format = AudioStreamWAV.FORMAT_16_BITS
	w.mix_rate = MRATE if loop else RATE
	var b := PackedByteArray()
	b.resize(data.size() * 2)
	for i in data.size():
		b.encode_s16(i * 2, int(clampf(data[i], -1.0, 1.0) * 32000.0))
	w.data = b
	if loop:
		w.loop_mode = AudioStreamWAV.LOOP_FORWARD
		w.loop_end = data.size()
	return w

# f0 -> f1 sine glide with exponential decay; soft = gentle attack
func _tone(f0: float, f1: float, dur: float, vol: float, decay: float, harm := 0.0) -> PackedFloat32Array:
	var n := int(dur * RATE)
	var d := PackedFloat32Array()
	d.resize(n)
	var ph := 0.0
	for i in n:
		var t := float(i) / RATE
		var f := lerpf(f0, f1, t / dur)
		ph += TAU * f / RATE
		var env := minf(1.0, t * 300.0) * exp(-t * decay)
		d[i] = (sin(ph) + harm * sin(ph * 2.0)) * env * vol
	return d

func _noise(dur: float, vol: float, decay: float, lp := 0.2) -> PackedFloat32Array:
	var n := int(dur * RATE)
	var d := PackedFloat32Array()
	d.resize(n)
	var y := 0.0
	for i in n:
		var t := float(i) / RATE
		y += (randf() * 2.0 - 1.0 - y) * lp
		d[i] = y * exp(-t * decay) * vol * minf(1.0, t * 500.0)
	return d

func _mix(a: PackedFloat32Array, b: PackedFloat32Array, off := 0) -> PackedFloat32Array:
	var n := maxi(a.size(), b.size() + off)
	var d := PackedFloat32Array()
	d.resize(n)
	for i in a.size():
		d[i] = a[i]
	for i in b.size():
		d[i + off] += b[i]
	return d

func _build() -> void:
	# short hits: soft and low, they repeat hundreds of times
	streams.hit = _wav(_mix(_noise(0.05, 0.22, 70.0, 0.25), _tone(170, 120, 0.05, 0.2, 55.0)))
	streams.kill = _wav(_tone(494, 440, 0.11, 0.17, 30.0, 0.25))
	streams.xp = _wav(_tone(1318, 1318, 0.06, 0.07, 50.0))
	# wall hit: a wooden "thock" with a low body and a second, quieter knock
	var th := _mix(_tone(160, 70, 0.18, 0.55, 22.0, 0.15), _noise(0.05, 0.28, 90.0, 0.6))
	th = _mix(th, _tone(240, 150, 0.08, 0.18, 40.0), int(0.035 * RATE))
	streams.wall = _wav(th)
	streams.hurt = _wav(_mix(_tone(110, 70, 0.22, 0.4, 14.0), _noise(0.1, 0.15, 30.0, 0.1)))
	streams.shot = _wav(_noise(0.04, 0.12, 80.0, 0.5))
	streams.boom = _wav(_mix(_noise(0.5, 0.42, 7.0, 0.05), _tone(64, 38, 0.45, 0.42, 6.0)))
	var lv := PackedFloat32Array()
	for k in [[523.3, 0], [659.3, 1800], [784.0, 3600]]:
		lv = _mix(lv, _tone(k[0], k[0], 0.45, 0.13, 7.0, 0.15), k[1])
	streams.level = _wav(lv)
	# jackpot: a pentatonic bell run over a warm low note, not a casino jingle
	var jk := _tone(130.8, 130.8, 1.1, 0.16, 2.6, 0.3)
	var pent := [523.3, 587.3, 659.3, 784.0, 880.0, 1046.5]
	for j in pent.size():
		jk = _mix(jk, _bell(pent[j], 0.7, 0.11), int(j * 0.075 * RATE))
	streams.jack = _wav(jk)
	streams.reel = _wav(_mix(_noise(0.025, 0.12, 100.0, 0.7), _tone(880, 880, 0.025, 0.04, 90.0)))
	streams.warn = _wav(_mix(_tone(98, 98, 1.0, 0.3, 2.2, 0.4), _tone(147, 147, 1.0, 0.16, 2.5), 2000))
	streams.click = _wav(_tone(700, 600, 0.035, 0.09, 70.0))
	# boss down / stage clear: one soft low hit, then three rising bells
	var cl := _mix(_noise(0.4, 0.25, 8.0, 0.05), _tone(82, 55, 0.6, 0.35, 5.0))
	for j in 3:
		cl = _mix(cl, _bell([392.0, 523.3, 784.0][j], 1.2, 0.12), int((0.25 + j * 0.16) * RATE))
	streams.clear = _wav(cl)
	for i in ISLE_MUSIC.size():
		streams["music_%d" % i] = _wav(_make_music(ISLE_MUSIC[i]), true)

## A bell: sine with a soft inharmonic partial and a long gentle tail.
func _bell(f: float, dur: float, vol: float) -> PackedFloat32Array:
	return _mix(_tone(f, f, dur, vol, 4.5), _tone(f * 2.76, f * 2.76, dur * 0.5, vol * 0.25, 9.0))

# per island: root Hz, four chords (semitones from the root), seconds per chord,
# pluck notes per chord, pluck octave, wind/rain wash, pad brightness
const ISLE_MUSIC := [
	{root = 110.0, ch = [[0, 7, 12, 16], [-3, 4, 9, 12], [5, 9, 12, 17], [7, 11, 14, 19]], sec = 3.0, pl = 4, oc = 2, wash = 0.015, br = 0.15},
	{root = 98.0, ch = [[0, 7, 12, 16], [5, 9, 12, 17], [-3, 4, 9, 12], [5, 9, 12, 17]], sec = 3.0, pl = 2, oc = 2, wash = 0.0, br = 0.3},
	{root = 92.5, ch = [[0, 7, 12, 15], [-4, 3, 8, 12], [3, 7, 10, 15], [-2, 5, 10, 14]], sec = 3.0, pl = 2, oc = 1, wash = 0.03, br = 0.1},
	{root = 87.3, ch = [[0, 7, 12, 15], [5, 8, 12, 17], [-4, 3, 8, 12], [-2, 5, 10, 14]], sec = 3.0, pl = 6, oc = 3, wash = 0.025, br = 0.1},
	{root = 82.4, ch = [[0, 7, 12, 15], [5, 9, 12, 17], [0, 7, 10, 15], [3, 7, 10, 14]], sec = 3.0, pl = 3, oc = 2, wash = 0.01, br = 0.2},
	{root = 103.8, ch = [[0, 7, 12, 16], [2, 9, 14, 19], [-3, 4, 9, 14], [0, 7, 14, 16]], sec = 3.0, pl = 4, oc = 2, wash = 0.0, br = 0.25},
	{root = 116.5, ch = [[0, 7, 12, 15], [-4, 3, 8, 15], [-5, 2, 7, 14], [-2, 5, 10, 15]], sec = 3.0, pl = 1, oc = 3, wash = 0.03, br = 0.05},
	{root = 73.4, ch = [[0, 7, 12, 15], [-4, 3, 8, 12], [0, 7, 12, 15], [-5, 2, 7, 14]], sec = 4.0, pl = 1, oc = 2, wash = 0.01, br = 0.1},
	{root = 130.8, ch = [[0, 7, 11, 16], [5, 9, 12, 16], [-3, 4, 7, 11], [2, 7, 11, 14]], sec = 3.0, pl = 4, oc = 2, wash = 0.008, br = 0.05},
]
const MRATE := 16000

## A calm loop: slow pad chords on a low drone, soft plucks, a little wind or rain.
func _make_music(P: Dictionary) -> PackedFloat32Array:
	var chs: Array = P.ch
	var sec: float = P.sec
	var dur: float = sec * chs.size()
	var n := int(dur * MRATE)
	var d := PackedFloat32Array()
	d.resize(n)
	var ph := [0.0, 0.0, 0.0, 0.0]
	var dph := 0.0
	var root: float = P.root
	var br: float = P.br
	var wash: float = P.wash
	var y := 0.0
	var rng := RandomNumberGenerator.new()
	rng.seed = int(root * 10)
	var pl: int = P.pl
	var oc: int = P.oc
	var pluck_f := 0.0
	var pluck_t := 99.0
	var pluck_ph := 0.0
	var step_len: float = sec / maxf(1.0, pl)
	# whole number of drone cycles per loop, so the seam does not click
	var drone_f: float = round(root * 0.5 * dur) / dur
	for i in n:
		var t := float(i) / MRATE
		var ci := int(t / sec) % chs.size()
		var lt := fmod(t, sec)
		var env := minf(1.0, lt / 1.1) * minf(1.0, (sec - lt) / 0.9)
		var s := 0.0
		for v in 4:
			var f: float = root * pow(2.0, chs[ci][v] / 12.0)
			ph[v] += TAU * f / MRATE
			s += (sin(ph[v]) + br * sin(ph[v] * 2.0)) * (0.42 if v == 0 else 0.2)
		dph += TAU * drone_f / MRATE
		s = s * env * 0.17 + sin(dph) * 0.07
		# pluck: one note of the chord per step, soft attack, quick fade
		var st := int(lt / step_len)
		var st_t := fmod(lt, step_len)
		if st_t < 1.0 / MRATE * 1.5 or (i == 0):
			var pick: int = [1, 2, 3, 2, 1, 3][st % 6]
			pluck_f = root * pow(2.0, chs[ci][pick] / 12.0) * pow(2.0, oc - 1)
			pluck_t = 0.0
		pluck_t += 1.0 / MRATE
		pluck_ph += TAU * pluck_f / MRATE
		s += sin(pluck_ph) * exp(-pluck_t * 5.0) * minf(1.0, pluck_t * 200.0) * 0.06
		if wash > 0:
			y += (rng.randf() * 2.0 - 1.0 - y) * 0.03
			s += y * wash * (0.7 + 0.3 * sin(t * 0.7))
		d[i] = s
	return d

func play(name: String, pitch := 1.0, vol := 0.0) -> void:
	if not Store.snd or not streams.has(name):
		return
	var now := Time.get_ticks_msec() / 1000.0
	if _gap.has(name) and now - float(last.get(name, -1.0)) < _gap[name]:
		return
	last[name] = now
	for p in players:
		if not p.playing:
			p.stream = streams[name]
			p.pitch_scale = pitch * randf_range(0.96, 1.04)
			p.volume_db = vol
			p.play()
			return

var music_isle := 0

func music_on(on: bool) -> void:
	if on and Store.music and Store.snd:
		var st: AudioStream = streams.get("music_%d" % music_isle)
		if music_player.stream != st or not music_player.playing:
			music_player.stream = st
			music_player.volume_db = -15.0
			music_player.play()
	else:
		music_player.stop()

## Switch to an island's loop with a short fade.
func music_for(isle: int) -> void:
	if isle == music_isle and music_player.playing:
		return
	music_isle = isle
	if not (Store.music and Store.snd):
		return
	var tw := create_tween()
	tw.tween_property(music_player, "volume_db", -40.0, 0.5)
	tw.tween_callback(func():
		music_player.stream = streams.get("music_%d" % music_isle)
		music_player.play())
	tw.tween_property(music_player, "volume_db", -15.0, 0.8)
