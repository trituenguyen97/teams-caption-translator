# Changelog

Phiên bản theo dạng `x.y.z`: **z** = sửa lỗi · **y** = thay đổi vừa/nhỏ · **x** = thay đổi lớn.
Ghi thay đổi mới dưới mục `[Unreleased]`, rồi chạy `npm run release -- patch|minor|major` để chốt.

## [Unreleased]

## 1.10.3 — 2026-12-25

- Giọng đọc bỏ các tiếng đệm "ừm, ờ, à, vâng, dạ" (phụ đề vẫn giữ nguyên)
- Giọng đọc không còn đứt giữa từ hay rè ở từ cuối: tạo xong trọn cụm rồi mới phát, không đọc lẻ từ đang dịch dở. Tiếng ra trễ hơn một chút

## 1.10.2 — 2026-12-09

- Khôi phục ô nhập Gemini API key, Ngôn ngữ giao diện và Tự lưu lịch sử trong Cài đặt (bị mất ở bản trước)
- Bắt buộc nhập API key: chưa có key thì app tự mở Cài đặt và không cho bắt đầu dịch

## 1.10.1 — 2026-12-09

- Giọng đọc trễ hơn live một chút nhưng mượt hơn: đọc theo cụm dài hơn, bớt ngắt vụn và cà giật

## 1.10.0 — 2026-12-09

- Giọng đọc theo sát lời dịch live: đọc từng cụm (theo dấu phẩy/chấm hoặc ~8 từ) thay vì chờ hết câu

## 1.9.0 — 2026-12-09

- Có bản mới là app tự hiện hộp thoại hỏi "Cập nhật ngay / Để sau" kèm ghi chú thay đổi, không cần vào Cài đặt bấm kiểm tra

## 1.8.0 — 2026-12-09

- Giọng đọc mới VieNeu-TTS v3 Turbo chạy trên máy: giọng Việt tự nhiên, ổn định; nút loa chỉ còn bật/tắt. Lần đầu tự tải model (~290MB)
- Không dùng audio của Gemini nữa, chỉ lấy chữ dịch
- Tóm tắt tổng / Artifact / Slide chuyển sang Gemini 3.5 Flash Lite

## 1.7.0 — 2026-12-03

- Giọng đọc dùng trực tiếp giọng của Gemini 4 Live Translate (bỏ giọng đọc trên máy và các tinh chỉnh ngắt câu)

## 1.6.0 — 2026-12-03

- Dịch bằng Gemini 4 Live Translate: bắt đầu dịch nhanh hơn (~2 lần), chống vọng âm tốt hơn; tự lùi về 3.5 nếu lỗi

## 1.5.0 — 2026-12-02

- Giọng đọc mới Supertonic-3 chạy trên máy: 1 giọng cố định, đọc nhanh, không đổi giọng, không tốn lượt — chọn 10 giọng + tốc độ đọc trong Cài đặt
- Lần đầu app tự tải giọng đọc (~120MB) trong nền; trong lúc tải tạm dùng giọng Gemini

## 1.4.1 — 2026-12-02

- Giọng đọc bắt đầu ngay khi câu dịch vừa có dấu chấm (không chờ chốt hàng) → nhanh hơn
- Giọng đọc cố định 1 giọng, nhịp nhanh như phiên dịch viên, đọc đúng nguyên văn — hết đổi giọng, lủng củng

## 1.4.0 — 2026-12-02

- Giọng đọc mới 2 luồng: chữ dịch vẫn hiện realtime, còn giọng đọc dùng luồng riêng đọc TRỌN từng câu đã chốt — hết đứt đoạn, cà giật, mất âm cuối (trễ hơn chữ ~1-1.5 giây)
- Luôn dịch bằng Gemini 3.5 Live Translate (bỏ tuỳ chọn chọn model dịch và ô "Đọc trọn câu")

## 1.3.1 — 2026-12-02

- Sửa giọng đọc bản dịch bị đứt đoạn, cà giật và mất âm cuối câu khi người nói tiếp tục nói (model không còn tự ngắt giữa chừng)

## 1.3.0 — 2026-12-02

- Thêm tuỳ chọn "Đọc trọn câu" (mặc định bật): chờ hết câu mới đọc bản dịch nên giọng liền mạch, mượt hơn (trễ thêm ~1-3 giây); tắt để đọc ngay như trước

## 1.2.1 — 2026-12-02

- Sửa giọng đọc bản dịch bị giật, to nhỏ, mất chữ cuối câu

## 1.2.0 — 2026-11-25

- Báo cáo tổng có thêm chế độ ▶ Slide: bộ trình chiếu kiểu Claude Design (nền kem, nhấn terracotta, mỗi quyết định 1 slide, chuyển động mượt) — phím ←/→ chuyển slide, F toàn màn hình, N lời thoại người trình bày, G lưới slide, A tự chạy, Ctrl+P in PDF
- Sửa lỗi dấu tiếng Việt bị lệch trong tiêu đề báo cáo/slide

## 1.1.5 — 2026-11-25

- Báo cáo tổng có thêm chế độ ✦ Artifact (bấm để tạo, 1 lượt Hydrogen): trang tương tác với tab, tìm kiếm, lọc & sắp xếp việc cần làm, tick đã xong, biểu đồ có tooltip, và chế độ Trình chiếu có chuyển động
- Nút chọn hiển thị báo cáo tổng: HTML | MD | Artifact; nút Xuất .html xuất đúng chế độ đang xem

## 1.1.4 — 2026-11-25

- Báo cáo tổng HTML theo phong cách biên bản doanh nghiệp: tối giản, 1 màu nhấn, bảng thay cho thẻ màu, bỏ emoji/khung/viền màu

## 1.1.3 — 2026-11-25

- Sửa lỗi chọn thu tiếng theo ứng dụng (vd Google Chrome) báo "không thu được tiếng" trong khi Toàn hệ thống vẫn chạy
- Sửa giao diện "2 luồng": gốc và dịch hiện 2 cột trái/phải thay vì dồn chung một cột
- Sửa lỗi thỉnh thoảng tự mất Auto cuộn khi có câu dài/nhiều câu mới

## 1.1.2 — 2026-11-25

- Cài đặt: ô tick nằm đầu dòng, thẳng hàng với chữ (bấm cả dòng để tick)
- Cài đặt: menu không còn bị thanh dưới che mất phần cuối (mục Phiên bản)

## 1.1.1 — 2026-11-25

- Sửa lỗi nói cùng ngôn ngữ đích (vd chen câu tiếng Việt trong cuộc họp tiếng Nhật) bị mất hoặc không hiển thị: câu đó giờ hiện ngay ở cột dịch thành hàng riêng

## 1.1.0 — 2026-11-25

- Tự cập nhật: mở app sẽ kiểm tra phiên bản mới, Cài đặt hiện thông báo + ghi chú thay đổi + nút Cập nhật & khởi động lại
- Chọn model dịch: Gemini 3.5 Live Translate hoặc Gemini 3.8 Live
- Tóm tắt tổng bằng Gemini 4 Hydrogen: trang HTML trực quan (biểu đồ, sơ đồ) + biên bản Markdown, hiển thị lượt còn lại x/20
- Tóm tắt liên tục chỉ còn dạng Markdown
- Sửa lệch hàng câu gốc ↔ câu dịch khi nói dài: chốt hàng bằng Gemini Decision 1, gần realtime (~0.7s)

