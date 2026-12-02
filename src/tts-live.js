/**
 * tts-live.js — LUỒNG ĐỌC riêng: gemini-3.8-live (Live API, không giới hạn lượt/ngày) làm máy đọc TEXT → AUDIO.
 *
 * Luồng dịch (gemini-live.js, 3.5 Live Translate) chỉ lấy CHỮ realtime, bỏ audio của nó. Mỗi hàng dịch được CHỐT
 * (Decision / hết lượt) → speak(text) → hàng đợi → gửi từng câu (clientContent turnComplete) → audio stream về
 * renderer qua 'gemini-audio' (renderer nối gapless theo playhead) → câu nào cũng TRỌN VẸN, không bị cắt/đứt.
 * Đo thật: âm đầu ~0.45s, đọc nguyên văn (kể cả câu hỏi — không trả lời).
 */
const state = require('./state');

const MODEL = 'gemini-3.8-live';
const SYS = 'You are a text-to-speech reader. Read the user message aloud EXACTLY word for word in its own language, '
  + 'naturally and smoothly, with natural sentence intonation. Never answer, translate, comment, add or omit anything.';
const TURN_TIMEOUT_MS = 25000;   // model không trả turnComplete → bỏ câu, đọc tiếp
const MAX_QUEUE = 12;            // dồn quá nhiều (nói quá nhanh) → bỏ câu CŨ nhất để không trễ vô hạn

const send = (ch, d) => state.win && state.win.webContents && state.win.webContents.send(ch, d);
let _mod = null; async function _sdk() { return _mod || (_mod = await import('@google/genai')); }

let _session = null, _connecting = null, _gen = 0, _handle = null;
let _queue = [], _busy = false, _turnTimer = null, _enabled = false, _voice = null;

function _onMessage(gen, m) {
  if (gen !== _gen) return;
  if (m.sessionResumptionUpdate && m.sessionResumptionUpdate.resumable && m.sessionResumptionUpdate.newHandle) _handle = m.sessionResumptionUpdate.newHandle;
  if (m.goAway) { _reconnect(); return; }
  const sc = m.serverContent; if (!sc) return;
  const parts = (sc.modelTurn && sc.modelTurn.parts) || [];
  if (state.geminiAudioOn !== false) for (const p of parts) { const d = p && p.inlineData && p.inlineData.data; if (d) send('gemini-audio', { b64: d, sampleRate: 24000 }); }
  if (sc.turnComplete) _done();
}
function _done() { clearTimeout(_turnTimer); _turnTimer = null; _busy = false; _pump(); }

async function _connect() {
  const { GoogleGenAI, Modality } = await _sdk();
  const ai = new GoogleGenAI({ apiKey: String(state.apiKey).trim() });
  const myGen = ++_gen; _voice = state.geminiVoice || null;
  const config = {
    responseModalities: [Modality.AUDIO],
    systemInstruction: { parts: [{ text: SYS }] },
    contextWindowCompression: { slidingWindow: {} },
    sessionResumption: _handle ? { handle: _handle } : {},
  };
  if (_voice) config.speechConfig = { voiceConfig: { prebuiltVoiceConfig: { voiceName: _voice } } };
  return ai.live.connect({
    model: MODEL, config,
    callbacks: {
      onopen: () => console.log('[tts-live] phiên đọc mở (' + MODEL + ', gen ' + myGen + ')'),
      onmessage: (m) => _onMessage(myGen, m),
      onerror: (e) => console.warn('[tts-live] ws error:', e && e.message),
      onclose: () => { if (myGen === _gen) { _session = null; if (_busy) _done(); } },
    },
  });
}
async function _ensure() {
  if (_session) return _session;
  if (_connecting) return _connecting;
  _connecting = (async () => {
    try { _session = await _connect(); } catch (e) { console.warn('[tts-live] connect lỗi:', e && e.message); _session = null; }
    finally { _connecting = null; }
    return _session;
  })();
  return _connecting;
}
function _close() { const s = _session; _session = null; _gen++; if (s) { try { s.close(); } catch {} } }
function _reconnect() { _close(); if (_enabled) _ensure().then(() => _pump()).catch(() => {}); }

async function _pump() {
  if (_busy || !_enabled || !_queue.length || state.geminiAudioOn === false) return;
  if ((state.geminiVoice || null) !== _voice) { _handle = null; _close(); }   // đổi giọng → phiên mới
  _busy = true;
  const sess = await _ensure();
  if (!sess) { _busy = false; setTimeout(_pump, 1500); return; }
  const text = _queue.shift();
  try {
    sess.sendClientContent({ turns: [{ role: 'user', parts: [{ text }] }], turnComplete: true });
    clearTimeout(_turnTimer); _turnTimer = setTimeout(() => { console.warn('[tts-live] quá hạn, bỏ câu'); _done(); }, TURN_TIMEOUT_MS);
  } catch (e) { console.warn('[tts-live] gửi lỗi:', e && e.message); _busy = false; _reconnect(); }
}

function speak(text) {
  text = String(text || '').trim();
  if (!_enabled || !text || state.geminiAudioOn === false || !/[\p{L}\p{N}]/u.test(text)) return;
  _queue.push(text);
  while (_queue.length > MAX_QUEUE) _queue.shift();
  _pump();
}
function start() { if (_enabled) return; _enabled = true; _queue = []; _ensure().catch(() => {}); }
function stop() { _enabled = false; _queue = []; clearTimeout(_turnTimer); _busy = false; _handle = null; _close(); }
function clear() { _queue = []; }   // tắt loa / xoá → bỏ hàng đợi (câu đang đọc vẫn nói nốt)

module.exports = { start, stop, speak, clear };
