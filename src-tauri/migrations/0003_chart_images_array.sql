-- Migration 0003: thay 1 cột chart_image_path bằng JSON array chart_images.
--
-- Lý do: trader cần document đa khung (D1/H4, H1, M15, Markup) — 4 slot tối đa.
-- Dùng JSON array thay vì 4 cột riêng → linh hoạt cho mở rộng sau này (số slot có thể
-- đổi mà không cần thêm migration).
--
-- KHÔNG drop cột chart_image_path (cũ) — giữ lại làm legacy/backup; code mới chỉ
-- đọc/ghi vào chart_images. Sau vài version sẽ drop bằng migration riêng.
--
-- 4 slot labels (D1/H4, H1, M15, Markup) suy ra ở frontend từ INDEX trong array;
-- KHÔNG lưu label vào DB.

ALTER TABLE trades ADD COLUMN chart_images TEXT;

-- Backfill từ chart_image_path cũ: trade có ảnh → array 1 phần tử
UPDATE trades
SET chart_images = json_array(chart_image_path)
WHERE chart_image_path IS NOT NULL
  AND chart_image_path != ''
  AND chart_images IS NULL;

-- Trade không có ảnh → array rỗng
UPDATE trades
SET chart_images = '[]'
WHERE chart_images IS NULL;
