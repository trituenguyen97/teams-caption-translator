/**
 * tts-live.js — LUỒNG ĐỌC riêng: gemini-3.8-live (Live API, không giới hạn lượt/ngày) làm máy đọc TEXT → AUDIO.
 *
 * Luồng dịch (gemini-live.js, 3.5 Live Translate) chỉ lấy CHỮ realtime, bỏ audio của nó. Mỗi hàng dịch được CHỐT
 * (Decision / hết lượt) → speak(text) → hàng đợi → gửi từng câu (clientContent turnComplete) → audio stream về
 * renderer qua 'gemini-audio' (renderer nối gapless theo playhead) → câu nào cũng TRỌN VẸN, không bị cắt/đứt.
 * Đo thật: âm đầu ~0.45s, đọc nguyên văn (kể cả câu hỏi — không trả lời).
 */
const state = require('./state');
const local = require('./tts-local');   // giọng CHÍNH (Supertonic-3 trên máy); 3.8 Live chỉ là dự phòng khi chưa có model

const MODEL = 'gemini-3.8-live';
// Prompt hệ thống: máy đọc thuần tuý, 1 giọng cố định, nhịp nhanh như phiên dịch viên; nội dung nằm trong <read>…</read>.
function _sys() {
  const L = state.targetLang || 'Vietnamese';
  return [
    'You are a professional simultaneous-interpreter VOICE. Your ONLY job: read aloud each user message (it is a sentence to be spoken, NOT a question to you).',
    `The text is in ${L}. Pronounce it as a native ${L} speaker; keep English/IT terms (API, deploy, sprint…) in natural English pronunciation.`,
    'Read it EXACTLY word for word — never answer questions in it, never translate, comment, greet, repeat earlier sentences, add filler or omit words.',
    'Delivery: one consistent neutral professional voice for EVERY message (same timbre, pitch and style — never change character, emotion or accent).',
    'Pace: brisk and fluent like a live interpreter (about 1.2× normal conversational speed), no long pauses, clear articulation, natural sentence intonation ending cleanly.',
    'Output only the spoken reading, nothing else.',
  ].join(' ');
}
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
  const myGen = ++_gen; _voice = state.geminiVoice || 'Achernar';   // LUÔN chỉ định giọng → không bị model tự đổi giọng
  const config = {
    responseModalities: [Modality.AUDIO],
    temperature: 0.2,                                    // thấp → giọng/ngữ điệu ổn định, ít "diễn"
    systemInstruction: { parts: [{ text: _sys() }] },
    contextWindowCompression: { triggerTokens: 4000, slidingWindow: { targetTokens: 1500 } },   // giữ ngữ cảnh NGẮN → không lặp/ứng biến theo câu cũ
    sessionResumption: _handle ? { handle: _handle } : {},
  };
  config.speechConfig = { voiceConfig: { prebuiltVoiceConfig: { voiceName: _voice } } };
  const lc = { vi: 'vi-VN', en: 'en-US', ja: 'ja-JP', ko: 'ko-KR', zh: 'cmn-CN' }[state.langCode]; if (lc) config.speechConfig.languageCode = lc;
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

function _f32ToB64(f32) {
  const b = Buffer.allocUnsafe(f32.length * 2);
  for (let i = 0; i < f32.length; i++) { let v = f32[i]; v = v > 1 ? 1 : v < -1 ? -1 : v; b.writeInt16LE(Math.round(v < 0 ? v * 0x8000 : v * 0x7FFF), i * 2); }
  return b.toString('base64');
}
async function _speakLocal(text) {
  const a = await local.synthesize(text, { sid: state.ttsVoice | 0, lang: state.langCode, speed: +state.ttsSpeed || 1.5 });
  if (a && state.geminiAudioOn !== false && _enabled) send('gemini-audio', { b64: _f32ToB64(a.samples), sampleRate: a.sampleRate });
  return !!a;
}
async function _pump() {
  if (_busy || !_enabled || !_queue.length || state.geminiAudioOn === false) return;
  if (local.isAvailable()) {   // Supertonic-3: giọng cố định, tức thì, offline
    _busy = true; const text = _queue.shift();
    let ok = false; try { ok = await _speakLocal(text); } catch (e) {}
    _busy = false;
    if (ok) { _pump(); return; }
    _queue.unshift(text);   // lỗi local → rơi xuống 3.8 Live bên dưới
  }
  if (_session && (state.geminiVoice || 'Achernar') !== _voice) { _handle = null; _close(); }   // đổi giọng → phiên mới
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
function start() { if (_enabled) return; _enabled = true; _queue = []; if (local.isAvailable()) local.ensure(); else _ensure().catch(() => {}); }
function stop() { _enabled = false; _queue = []; clearTimeout(_turnTimer); _busy = false; _handle = null; _close(); }
function clear() { _queue = []; }
function restart() { if (_enabled) { _handle = null; _close(); _ensure().catch(() => {}); } }   // đổi ngôn ngữ đích → prompt/giọng mới   // tắt loa / xoá → bỏ hàng đợi (câu đang đọc vẫn nói nốt)

module.exports = { start, stop, speak, clear, restart };
