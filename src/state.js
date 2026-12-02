/**
 * state.js — Shared mutable state (singleton). App dịch qua Gemini 3.5 Live Translate.
 */
module.exports = {
  win: null,

  // Ngôn ngữ ĐÍCH (live-translate tự nhận nguồn → chỉ chọn đích)
  targetLang: 'Vietnamese',
  targetLangLabel: 'tiếng Việt',
  langCode: 'vi',

  pinned: false,

  // Nguồn: 'system' (loopback toàn hệ thống / theo app) | 'mic'
  captureSource: 'system',
  captureSourceChanged: false,
  userActive: false,     // user đã bấm ▶
  audioPaused: false,

  // Gemini
  provider: 'gemini-live',
  apiKey: '',
  geminiAudioOn: true,   // bật/tắt đọc to (TTS dịch)
  geminiVoice: 'Achernar',
  ttsWholeSentence: true,
  ttsVoice: 0,       // Supertonic-3 giọng 0-9
  ttsSpeed: 1.5,     // tốc độ đọc (giữ cao độ)   // đọc trọn câu (chờ hết câu mới phát) — mượt hơn, trễ hơn
  translateModel: 'live-translate',   // 'live-translate' (gemini-3.5-live-translate-preview) | 'live-3.8' (gemini-3.8-live)

  // Yêu cầu tóm tắt RIÊNG do người dùng tự gõ trên app — chèn thêm vào prompt tóm tắt (giữ nguyên prompt gốc).
  summaryExtra: '',

  theme:  'auto',
  uiLang: 'vi',

  _sumPanelOpen: false,  // panel tóm tắt đang mở (để nới/co cửa sổ)
};
