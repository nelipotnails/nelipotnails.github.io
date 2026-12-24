import json, subprocess, wave
F = "/tmp/film"; sc = json.load(open(f"{F}/scenes.json"))
for i, s in enumerate(sc):
    name = f"n{i + 1:02d}.wav"
    subprocess.run(["piper", "-m", "/tmp/voice/en-gb-southern_english_female-low.onnx", "-f", f"{F}/{name}", "--sentence-silence", "0.35"],
                   input=s["narration"].encode(), check=True, capture_output=True)
    with wave.open(f"{F}/{name}") as w: s["dur"] = round(w.getnframes() / w.getframerate(), 3)
    s["audio"] = name
json.dump(sc, open(f"{F}/scenes.json", "w"), indent=1)
print(len(sc), "clips,", round(sum(s["dur"] for s in sc)), "s of speech")
