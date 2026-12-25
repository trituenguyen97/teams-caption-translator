"""VieNeu-TTS v3 Turbo (ONNX INT8, CPU, torch-free) — tiến trình phụ cho Caption Translator.

Giao thức JSON-lines qua stdin/stdout (UTF-8):
  vào : {"id": 1, "text": "...", "voice": "Mai Anh"}   |  {"cmd": "stop"}  (bỏ câu đang đọc + hàng đợi)
  ra  : {"ready": true, "sr": 48000, "voices": [[label, id], ...]}  (sau khi nạp model)
        {"id": 1, "pcm": "<base64 int16 LE mono>"}  (TRỌN cụm, 1 lần)
        {"id": 1, "done": true}
        {"status": "loading" | "error", "error": "..."}
Vì sao không stream: trên CPU laptop lúc đang họp, model sinh ~1.0-1.3x (có khi 2-3x) thời lượng audio → phát kiểu
stream luôn cạn đệm GIỮA TỪ (nghe đứt, rè ở từ cuối). Sinh xong trọn cụm rồi mới phát thì chỗ nghỉ luôn rơi vào giữa 2 cụm.
Model tự tải lần đầu về HF_HOME (Electron đặt = userData/vieneu-hf).
"""
import sys, os, json, base64, threading, queue
import numpy as np

out_lock = threading.Lock()
def emit(obj):
    with out_lock:
        sys.stdout.write(json.dumps(obj, ensure_ascii=False) + "\n"); sys.stdout.flush()

jobs = queue.Queue()
cancel_gen = [0]

def reader():
    for line in sys.stdin:
        try: m = json.loads(line)
        except Exception: continue
        if m.get("cmd") == "stop":
            cancel_gen[0] += 1
            while not jobs.empty():
                try: jobs.get_nowait()
                except queue.Empty: break
        elif m.get("text"):
            jobs.put((cancel_gen[0], m))
    os._exit(0)   # Electron đóng stdin → thoát

MERGE_CHARS = 90   # máy đọc không kịp: gộp các cụm đang chờ thành 1 lần đọc → liền mạch, đỡ tốn CPU
def next_job():
    """Lấy cụm kế tiếp, gộp thêm các cụm đang chờ cùng lượt/cùng giọng (tới MERGE_CHARS ký tự)."""
    global held
    gen, m = held or jobs.get(); held = None
    m = dict(m)
    while True:
        try: g2, m2 = jobs.get_nowait()
        except queue.Empty: break
        if g2 != gen or m2.get("voice") != m.get("voice") or len(m["text"]) + len(m2["text"]) >= MERGE_CHARS:
            held = (g2, m2); break
        m["text"] += " " + m2["text"]; m["id"] = m2.get("id")
    return gen, m
held = None

def fade_edges(a, n=480):   # 10ms: hai mép về 0, không tiếng tách
    n = min(n, a.size // 2)
    if n:
        a = a.copy(); ramp = np.linspace(0, 1, n, dtype=np.float32)
        a[:n] *= ramp; a[-n:] *= ramp[::-1]
    return a

def main():
    emit({"status": "loading"})
    try:
        from vieneu import Vieneu
        tts = Vieneu(precision="int8")
        voices = [list(v) for v in tts.list_preset_voices()]
    except Exception as e:
        emit({"status": "error", "error": str(e)}); return
    emit({"ready": True, "sr": 48000, "voices": voices})
    threading.Thread(target=reader, daemon=True).start()
    while True:
        gen, m = next_job()
        if gen != cancel_gen[0]: continue
        jid = m.get("id"); voice = m.get("voice") or None
        try:
            a = np.asarray(tts.infer(m["text"], voice=voice), dtype=np.float32).reshape(-1)
            if gen != cancel_gen[0]: continue   # đã bấm tắt trong lúc đang sinh
            if a.size:
                a = fade_edges(np.clip(a, -1, 1))
                emit({"id": jid, "pcm": base64.b64encode((a * 32767).astype("<i2").tobytes()).decode()})
        except Exception as e:
            emit({"id": jid, "error": str(e)})
        emit({"id": jid, "done": True})

if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8"); sys.stdin.reconfigure(encoding="utf-8")
    # Model đã có trong cache → OFFLINE: bỏ bước hỏi HuggingFace mỗi lần nạp (nhanh hơn, chạy cả khi mất mạng)
    hub = os.path.join(os.environ.get("HF_HOME", ""), "hub")
    if os.path.isdir(hub) and any(d.startswith("models--pnnbao-ump--VieNeu") for d in os.listdir(hub)):
        os.environ["HF_HUB_OFFLINE"] = "1"
    main()
