/**
 * tts-local.js — GIỌNG ĐỌC CHÍNH: Supertonic-3 chạy trên máy (sherpa-onnx-node OfflineTts), MIT.
 *   Giọng CỐ ĐỊNH (10 giọng, sid 0-9), đa ngữ (đọc được thuật ngữ tiếng Anh chèn trong câu Việt), 44.1kHz, nhanh (RTF ~0.1).
 *   Model (~123MB tar.bz2) KHÔNG đóng gói trong bản cài — tự tải về userData/tts lần đầu (bản cập nhật app vẫn nhẹ).
 *   Chưa có model / lỗi → caller (tts-live) dùng luồng dự phòng gemini-3.8-live.
 */
const path = require('path');
const fs = require('fs');
const https = require('https');
const { execFile } = require('child_process');

const NAME = 'sherpa-onnx-supertonic-3-tts-int8-2026-05-11';
const URL_ = 'https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/' + NAME + '.tar.bz2';
const NUM_SPEAKERS = 10;

let _sherpa = null, _tts = null, _loading = null, _dl = null, _onStatus = null;
function setStatusHandler(fn) { _onStatus = fn; }
function _status(s) { try { _onStatus && _onStatus(s); } catch {} }

function root() { const { app } = require('electron'); return path.join(app.getPath('userData'), 'tts'); }
function dir() { return path.join(root(), NAME); }
function _f(n) { return path.join(dir(), n); }
function isAvailable() {
  try { return ['text_encoder.int8.onnx', 'vector_estimator.int8.onnx', 'vocoder.int8.onnx', 'duration_predictor.int8.onnx', 'tts.json', 'unicode_indexer.bin', 'voice.bin'].every(n => fs.existsSync(_f(n))); }
  catch { return false; }
}
function sherpa() { return (_sherpa = _sherpa || require('sherpa-onnx-node')); }

// ── Tải model lần đầu (redirect GitHub → objects), giải nén bằng System32	ar.exe (bsdtar, hỗ trợ bz2) — gọi ĐƯỜNG DẪN TUYỆT ĐỐI:
//    'tar' trần có thể trúng GNU tar (Git Bash) coi 'E:' là máy từ xa ──
function _get(url, dest, onProg, left = 6) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'CaptionTranslator' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && left > 0) { res.resume(); return _get(new URL(res.headers.location, url).toString(), dest, onProg, left - 1).then(resolve, reject); }
      if (res.statusCode !== 200) { res.resume(); return reject(new Error('HTTP ' + res.statusCode)); }
      const total = +res.headers['content-length'] || 0; let got = 0, last = 0;
      const out = fs.createWriteStream(dest);
      res.on('data', (c) => { got += c.length; const now = Date.now(); if (total && now - last > 400) { last = now; onProg(Math.round(got * 100 / total)); } });
      res.pipe(out); out.on('finish', () => out.close(resolve)); res.on('error', reject); out.on('error', reject);
    }).on('error', reject);
  });
}
function download() {
  if (isAvailable()) return Promise.resolve(true);
  if (_dl) return _dl;
  _dl = (async () => {
    fs.mkdirSync(root(), { recursive: true });
    const tmp = path.join(root(), NAME + '.tar.bz2.part');
    try {
      _status({ state: 'downloading', percent: 0 });
      await _get(URL_, tmp, p => _status({ state: 'downloading', percent: p }));
      _status({ state: 'extracting' });
      await new Promise((res, rej) => execFile(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe'), ['-xjf', tmp, '-C', root()], { windowsHide: true }, e => e ? rej(e) : res()));
      if (!isAvailable()) throw new Error('giải nén thiếu file');
      _status({ state: 'ready' });
      return true;
    } catch (e) { console.warn('[tts-local] tải model lỗi:', e.message); _status({ state: 'error', error: e.message }); return false; }
    finally { try { fs.unlinkSync(tmp); } catch {} _dl = null; }
  })();
  return _dl;
}

function ensure() {
  if (_tts) return Promise.resolve(_tts);
  if (_loading) return _loading;
  if (!isAvailable()) return Promise.resolve(null);
  _loading = (async () => {
    try {
      _tts = await sherpa().OfflineTts.createAsync({
        model: {
          supertonic: { durationPredictor: _f('duration_predictor.int8.onnx'), textEncoder: _f('text_encoder.int8.onnx'), vectorEstimator: _f('vector_estimator.int8.onnx'),
            vocoder: _f('vocoder.int8.onnx'), ttsJson: _f('tts.json'), unicodeIndexer: _f('unicode_indexer.bin'), voiceStyle: _f('voice.bin') },
          numThreads: 2, provider: 'cpu', debug: 0,
        },
        maxNumSentences: 1,
      });
      console.log('[tts-local] Supertonic-3 sẵn sàng | sr =', _tts.sampleRate);
      return _tts;
    } catch (e) { console.warn('[tts-local] load lỗi:', e.message); _tts = null; return null; }
    finally { _loading = null; }
  })();
  return _loading;
}

const _LANG = { vi: 'vi', en: 'en', ja: 'ja', ko: 'ko', zh: 'zh' };
// Trả { samples: Float32Array, sampleRate } | null
async function synthesize(text, { sid = 0, lang = 'vi', speed = 1.5, numSteps = 3 } = {}) {
  const s = String(text || '').trim(); if (!s) return null;
  const tts = await ensure(); if (!tts) return null;
  try {
    const n = parseInt(sid, 10);
    const gc = new (sherpa().GenerationConfig)({ sid: n >= 0 && n < NUM_SPEAKERS ? n : 0, speed, numSteps, extra: { lang: _LANG[lang] || 'en' } });
    const a = await tts.generateAsync({ text: s, generationConfig: gc, enableExternalBuffer: false });   // false BẮT BUỘC trong Electron
    return a && a.samples && a.samples.length ? { samples: Float32Array.from(a.samples), sampleRate: a.sampleRate } : null;
  } catch (e) { console.warn('[tts-local] generate lỗi:', e.message); return null; }
}

module.exports = { isAvailable, download, ensure, synthesize, setStatusHandler, NUM_SPEAKERS };
