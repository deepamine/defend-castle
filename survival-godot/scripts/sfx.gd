extends Node
## Calm sounds made in code at start-up (no audio files): soft plucks, wood knocks, low pads.

const RATE := 22050
const NAMES := ["hit", "kill", "xp", "wall", "hurt", "shot", "boom", "level", "jack", "reel", "warn", "click", "clear", "music"]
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
	var m: AudioStreamWAV = streams.get("music")
	if m:
		m.loop_mode = AudioStreamWAV.LOOP_FORWARD
		m.loop_begin = 0
		m.loop_end = int(m.get_length() * m.mix_rate)

func _wav(data: PackedFloat32Array, loop := false) -> AudioStreamWAV:
	var w := AudioStreamWAV.new()
	w.format = AudioStreamWAV.FORMAT_16_BITS
	w.mix_rate = RATE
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
	streams.hit = _wav(_mix(_noise(0.06, 0.35, 60.0, 0.35), _tone(180, 120, 0.06, 0.25, 50.0)))
	streams.kill = _wav(_tone(520, 440, 0.12, 0.22, 28.0, 0.3))
	streams.xp = _wav(_tone(1320, 1320, 0.07, 0.10, 45.0))
	streams.wall = _wav(_mix(_tone(140, 90, 0.14, 0.5, 26.0), _noise(0.08, 0.3, 50.0, 0.5)))
	streams.hurt = _wav(_mix(_tone(110, 70, 0.22, 0.45, 14.0), _noise(0.1, 0.2, 30.0, 0.1)))
	streams.shot = _wav(_noise(0.05, 0.18, 70.0, 0.6))
	streams.boom = _wav(_mix(_noise(0.45, 0.5, 8.0, 0.08), _tone(70, 40, 0.4, 0.4, 7.0)))
	var lv := PackedFloat32Array()
	for k in [[523.0, 0], [659.0, 2200], [784.0, 4400], [1046.0, 6600]]:
		lv = _mix(lv, _tone(k[0], k[0], 0.5, 0.16, 6.0, 0.2), k[1])
	streams.level = _wav(lv)
	var jk := PackedFloat32Array()
	for j in 8:
		jk = _mix(jk, _tone(392.0 * pow(1.122, j), 392.0 * pow(1.122, j), 0.35, 0.13, 8.0, 0.25), j * 1500)
	streams.jack = _wav(jk)
	streams.reel = _wav(_mix(_noise(0.03, 0.2, 90.0, 0.7), _tone(880, 880, 0.03, 0.06, 80.0)))
	streams.warn = _wav(_mix(_tone(98, 98, 1.0, 0.35, 2.2, 0.5), _tone(147, 147, 1.0, 0.2, 2.5), 2000))
	streams.click = _wav(_tone(700, 600, 0.04, 0.12, 70.0))
	streams.clear = _wav(_mix(_mix(_tone(392, 392, 1.2, 0.15, 2.5, 0.2), _tone(494, 494, 1.2, 0.12, 2.5), 3000), _tone(587, 587, 1.2, 0.12, 2.5), 6000))
	streams.music = _wav(_make_music(), true)

## 16 s pad loop: four soft chords on a low drone, slow attack, nothing sharp.
func _make_music() -> PackedFloat32Array:
	var dur := 16.0
	var n := int(dur * RATE)
	var d := PackedFloat32Array()
	d.resize(n)
	var chords := [[110.0, 164.8, 220.0, 261.6], [98.0, 146.8, 196.0, 246.9], [87.3, 130.8, 174.6, 220.0], [98.0, 146.8, 196.0, 293.7]]
	var ph := [0.0, 0.0, 0.0, 0.0, 0.0]
	for i in n:
		var t := float(i) / RATE
		var ci := int(t / 4.0) % 4
		var lt := fmod(t, 4.0)
		var env := minf(1.0, lt / 1.2) * minf(1.0, (4.0 - lt) / 1.0)
		var s := 0.0
		for v in 4:
			ph[v] += TAU * chords[ci][v] / RATE
			s += sin(ph[v]) * (0.5 if v == 0 else 0.22)
		ph[4] += TAU * 55.0 / RATE
		s = s * env * 0.18 + sin(ph[4]) * 0.08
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

func music_on(on: bool) -> void:
	if on and Store.music and Store.snd:
		if not music_player.playing:
			music_player.stream = streams.music
			music_player.play()
	else:
		music_player.stop()
