/**
 * tts-vieneu.js — Giọng đọc: VieNeu-TTS v3 Turbo (ONNX INT8, CPU) chạy trong tiến trình phụ `vieneu-tts.exe`
 * (PyInstaller, nguồn tts-sidecar/vieneu_server.py). Giao thức JSON-lines stdin/stdout, mỗi cụm trả 1 gói PCM16 48kHz trọn vẹn.
 *  - Khởi động SẴN khi mở app (nạp model ~3-6s trong nền) → lúc cần đọc không phải chờ nạp (trễ = thời gian sinh trọn cụm).
 *  - Model tự tải lần đầu (~290MB) về userData/vieneu-hf; sau đó chạy offline.
 *  - Bật/tắt theo state.geminiAudioOn (nút loa). Giọng cố định (mặc định của VieNeu).
 */
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');
const state = require('./state');

let _proc = null, _ready = false, _id = 0, _buf = '', _restarts = 0, _sr = 48000, _onStatus = null;
const _pending = [];   // câu gửi khi chưa ready
const send = (ch, d) => state.win && state.win.webContents && state.win.webContents.send(ch, d);
function setStatusHandler(fn) { _onStatus = fn; }

function exePath() {
  const { app } = require('electron');
  const cands = app.isPackaged
    ? [path.join(process.resourcesPath, 'vieneu-tts', 'vieneu-tts.exe')]
    : [path.join(app.getAppPath(), 'tts-sidecar', 'dist', 'vieneu-tts', 'vieneu-tts.exe'), 'E:/vieneu-sidecar/dist/vieneu-tts/vieneu-tts.exe'];
  return cands.find(p => { try { return fs.existsSync(p); } catch { return false; } }) || null;
}
function isAvailable() { return !!exePath(); }

function start() {
  if (_proc) return;
  const exe = exePath();
  if (!exe) { console.warn('[tts-vieneu] không thấy vieneu-tts.exe'); return; }
  const { app } = require('electron');
  const env = { ...process.env, HF_HOME: path.join(app.getPath('userData'), 'vieneu-hf'), PYTHONIOENCODING: 'utf-8', HF_HUB_DISABLE_TELEMETRY: '1' };
  _ready = false; _buf = '';
  _proc = spawn(exe, [], { env, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
  _proc.stdout.setEncoding('utf8');
  _proc.stdout.on('data', (d) => {
    _buf += d; let i;
    while ((i = _buf.indexOf('\n')) >= 0) { const line = _buf.slice(0, i); _buf = _buf.slice(i + 1); if (line) _onLine(line); }
  });
  _proc.on('exit', (code) => {
    console.warn('[tts-vieneu] tiến trình thoát', code); _proc = null; _ready = false;
    if (_restarts++ < 3) setTimeout(start, 2000);
  });
  console.log('[tts-vieneu] khởi động', exe);
}
function _onLine(line) {
  let m; try { m = JSON.parse(line); } catch { return; }
  if (m.status) { try { _onStatus && _onStatus(m); } catch {} if (m.status === 'error') console.warn('[tts-vieneu]', m.error); return; }
  if (m.ready) {
    _ready = true; _sr = m.sr || 48000; _restarts = 0;
    console.log('[tts-vieneu] sẵn sàng');
    try { _onStatus && _onStatus({ status: 'ready' }); } catch {}
    while (_pending.length) _write(_pending.shift());
    return;
  }
  if (m.pcm && state.geminiAudioOn !== false) send('gemini-audio', { b64: m.pcm, sampleRate: _sr });
  if (m.error) console.warn('[tts-vieneu] lỗi câu:', m.error);
}
function _write(obj) { try { _proc && _proc.stdin.write(JSON.stringify(obj) + '\n'); } catch {} }

function speak(text) {
  text = String(text || '').trim();
  if (!text || state.geminiAudioOn === false || !/[\p{L}\p{N}]/u.test(text)) return;
  if (!_proc) start();
  const msg = { id: ++_id, text };
  if (_ready) _write(msg); else { _pending.push(msg); while (_pending.length > 8) _pending.shift(); }
}
function stop() { _pending.length = 0; if (_ready) _write({ cmd: 'stop' }); }   // bỏ câu đang đọc + hàng đợi
function shutdown() { const p = _proc; _proc = null; _restarts = 99; if (p) { try { p.stdin.end(); } catch {} setTimeout(() => { try { p.kill(); } catch {} }, 1500); } }

module.exports = { start, speak, stop, shutdown, isAvailable, setStatusHandler };
