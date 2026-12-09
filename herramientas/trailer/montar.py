# Monta el tráiler (09/12/2026) con el editor de vídeo de Blender.
#
#   node herramientas/trailer/montar.mjs        (prepara y llama a esto)
#
# Pega las tomas de _tomas/ (fotogramas f0000.jpg… y su sonido) en el orden
# de montaje.json; debajo, la música seguida (más baja y apagándose al final) y
# las frases de Trump que se le digan. Sale un MP4 (H.264 + AAC) a 30 fps.
import bpy, json, sys, os

args = sys.argv[sys.argv.index("--") + 1:]
plan = json.load(open(args[0], encoding="utf-8"))
tomas, destino, FPS = plan["tomas"], plan["destino"], plan["fps"]

esc = bpy.context.scene
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
se = esc.sequence_editor_create()
tiras = getattr(se, "strips", None)
if tiras is None:
    tiras = se.sequences

esc.render.fps = FPS
esc.render.fps_base = 1
primera = os.path.join(tomas, plan["orden"][0][0], "f0000.jpg")
img = bpy.data.images.load(primera)
esc.render.resolution_x, esc.render.resolution_y = img.size[0], img.size[1]
esc.render.resolution_percentage = 100

f = 1
for nombre, _ in plan["orden"]:
    carpeta = os.path.join(tomas, nombre)
    fotos = sorted(x for x in os.listdir(carpeta) if x.endswith(".jpg"))
    t = tiras.new_image(nombre, os.path.join(carpeta, fotos[0]), 1, f)
    for x in fotos[1:]:
        t.elements.append(x)
    s = tiras.new_sound(nombre + "_son", os.path.join(tomas, nombre + ".wav"), 2, f)
    s.volume = plan["volTomas"]
    f += len(fotos)
fin = f - 1

m = tiras.new_sound("musica", os.path.join(tomas, "musica.wav"), 3, 1)
m.frame_final_end = fin + 1
m.volume = plan["volMusica"]
m.keyframe_insert("volume", frame=fin - FPS)
m.volume = 0.0
m.keyframe_insert("volume", frame=fin)

for i, (archivo, segundo, vol) in enumerate(plan["voces"]):
    v = tiras.new_sound("voz%d" % i, archivo, 4 + i, 1 + round(segundo * FPS))
    v.volume = vol
    if v.frame_final_end > fin + 1:
        v.frame_final_end = fin + 1

esc.frame_start, esc.frame_end = 1, fin
r = esc.render
try:
    r.image_settings.media_type = "VIDEO"
except Exception:
    pass
r.image_settings.file_format = "FFMPEG"
r.ffmpeg.format = "MPEG4"
r.ffmpeg.codec = "H264"
r.ffmpeg.constant_rate_factor = "HIGH"
r.ffmpeg.ffmpeg_preset = "GOOD"
r.ffmpeg.audio_codec = "AAC"
r.ffmpeg.audio_bitrate = 192
r.ffmpeg.audio_mixrate = 48000
r.ffmpeg.audio_channels = "STEREO"
r.filepath = destino
bpy.ops.render.render(animation=True)
print("HECHO", destino, fin, "fotogramas")
