/**
 * speech-text.js — Chuẩn bị CHỮ cho giọng đọc (không đụng phụ đề trên màn hình):
 *  - cleanSpeech: bỏ tiếng ngập ngừng / đệm (ừm, ờ, à, vâng, dạ…) để nghe đỡ khó chịu.
 *  - nextCut: tìm điểm cắt cụm kế tiếp trong bản dịch đang chạy.
 */
const _HES = 'ừm+|ờm+|ừ+|ờ+|ơ+|à+|hừm+|h+m+|u+m+|u+h+m*';
const _ACK = 'vâng(?: ạ)?|dạ(?: vâng)?(?: ạ)?';
const _P = ',;:.!?…、，。．！？';
// Từ đệm đứng TRỌN giữa hai ranh giới (đầu cụm / dấu câu … dấu câu / hết cụm). Nhờ vậy "Thế à?", "Vâng lời" không bị cắt.
const _ISOLATED = new RegExp(`(^|[${_P}])\\s*(?:${_HES}|${_ACK})(?:\\s+(?:${_HES}|${_ACK}))*\\s*(?:[${_P}]+|$)`, 'giu');
// Không bao giờ là từ có nghĩa → bỏ cả khi không có dấu phẩy ("ừm code môi trường").
const _ALWAYS = /(?<![\p{L}\p{N}])(?:ừm+|ờm+|hừm+)(?![\p{L}\p{N}])/giu;

function cleanSpeech(text) {
  let s = String(text || '').normalize('NFC'), prev;
  do { prev = s; s = s.replace(_ISOLATED, '$1 '); } while (s !== prev);   // "À, vâng, ừm, …" → bỏ lần lượt
  s = s.replace(_ALWAYS, ' ').replace(/\s+/g, ' ').replace(new RegExp(`\\s+(?=[${_P}])`, 'gu'), '').trim();
  s = s.replace(new RegExp(`^[${_P}\\s]+`, 'u'), '');
  return /[\p{L}\p{N}]/u.test(s) ? s : '';
}
const wordCount = (s) => (String(s || '').match(/[\p{L}\p{N}][^\s]*/gu) || []).length;

const MIN_CLAUSE_WORDS = 6;    // dấu phẩy chỉ cắt khi cụm (đã bỏ từ đệm) đủ dài → bớt ngắt vụn
const MAX_OPEN_WORDS = 22;     // không có dấu câu mà dài quá → cắt, giữ lại 3 từ cuối (model hay sửa đuôi)
// Trả vị trí cắt (>0) hoặc -1 nếu chưa đủ để đọc. final=true: đọc nốt mọi thứ còn lại.
function nextCut(rest, final) {
  for (let i = 0; i < rest.length; i++) {
    const c = rest[i];
    if (!/[,;:.!?…、，。．！？]/.test(c)) continue;
    if ((c === '.' || c === ',') && /\d/.test(rest[i - 1] || '') && /\d/.test(rest[i + 1] || '')) continue;   // 3.14 / 1,5
    if (/[.!?…。．！？]/.test(c) || wordCount(cleanSpeech(rest.slice(0, i + 1))) >= MIN_CLAUSE_WORDS) return i + 1;
  }
  if (final) return rest.trim() ? rest.length : -1;
  const w = [...rest.matchAll(/\S+/g)];
  return w.length >= MAX_OPEN_WORDS ? w[w.length - 3].index : -1;
}
// Im bao lâu thì đọc phần dở: mẩu 1-3 từ thường là câu đang dịch dở → chờ lâu hơn để khỏi đọc lẻ.
function idleMs(rest) { return wordCount(cleanSpeech(rest)) >= 4 ? 2000 : 4500; }
// Hết thời gian chờ → đọc tới đâu: "…code môi trường, môi" chỉ đọc tới dấu phẩy, giữ mẩu đuôi <4 từ chờ phần sau.
function idleCut(rest) {
  const k = Math.max(...[',', ';', ':', '、', '，'].map(c => rest.lastIndexOf(c))) + 1;
  const tail = wordCount(rest.slice(k));
  return k > 0 && tail > 0 && tail < 4 && cleanSpeech(rest.slice(0, k)) ? k : rest.length;
}

module.exports = { cleanSpeech, nextCut, idleMs, idleCut };
