# Hệ thống Mô hình 3D Three.js (Template + JSON)

Thư mục này cho phép dựng mô hình 3D tương tác trực tiếp bằng **Three.js (0 KB tệp `.glb`)**, chạy song song với trình xem `<ModelViewer>` (`.glb`) có sẵn của dự án:

- Nếu di sản đã có tệp `.glb` trên máy chủ (`hasModel: true`), hệ thống vẫn ưu tiên hiển thị tệp `.glb` qua `<ModelViewer>` như cũ.
- Nếu di sản chưa có tệp `.glb` (`hasModel: false`) nhưng `slug` có trong `heritageModels.json`, nút **"Xem 3D"** sẽ tự động hiện và mở trình xem Three.js.

## Cách tự thêm di sản 3D mới (không cần tạo file `.ts`)

Chỉ cần mở tệp `heritageModels.json` và thêm 1 object mới vào mảng, chọn 1 trong 6 `template` có sẵn:

| Template | Phù hợp cho nhóm di sản | Tham số nổi bật trong `params` |
|---|---|---|
| `stele-pavilion` | Nhà bia, văn miếu, bia đá | `primaryColor`, `secondaryColor`, `roofColor`, `accentColor`, `inscriptionTitle` |
| `citadel-gate` | Cổng thành cổ, tường đá khối | `primaryColor`, `secondaryColor`, `accentColor`, `archCount` (`1` hoặc `3`) |
| `ancient-tower` | Tháp gạch cổ, tháp Chăm | `primaryColor`, `secondaryColor`, `accentColor`, `waterColor`, `tiers` (`2`–`4`), `hasPond` |
| `lake-tower` | Tháp giữa hồ, công trình trên đảo | `primaryColor`, `secondaryColor`, `roofColor`, `waterColor`, `accentColor` |
| `pagoda-tower` | Tháp chùa nhiều tầng bát giác | `primaryColor`, `secondaryColor`, `roofColor`, `accentColor`, `tiers` (`3`–`7`) |
| `communal-house` | Đình làng, đền gỗ mái cong | `primaryColor`, `secondaryColor`, `roofColor`, `accentColor` |

### Ví dụ thêm nhanh 1 di sản mới vào `heritageModels.json`:

```json
{
  "slug": "dinh-chem",
  "template": "communal-house",
  "title": "Đình Chèm – Hà Nội",
  "credit": "DiViet · Mô hình 3D dựng bằng Three.js (Template communal-house)",
  "techNote": "Tái hiện kiến trúc đình làng Bắc Bộ bằng Three.js + JSON (0 KB tệp .glb).",
  "detailLabel": "Cận cảnh hiên đình",
  "toggleLayer": { "hide": "Ẩn mái đình", "show": "Hiện mái đình" },
  "camera": {
    "full": { "position": [7.2, 4.0, 8.2], "target": [0, 2.0, 0] },
    "detail": { "position": [2.1, 1.9, 4.6], "target": [0, 1.55, 0] }
  },
  "params": {
    "skyColor": "#f4ede2",
    "primaryColor": "#5b3220",
    "secondaryColor": "#8e241b",
    "roofColor": "#a23c24",
    "accentColor": "#c9a252"
  }
}
```
