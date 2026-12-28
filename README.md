# ARPG Survivor – Giai đoạn 1 (Lõi ARPG)

**20 màn chơi** (4 chương × 5 màn, mỗi màn 5 phút), **3 lớp nhân vật**: Pháp sư Nguyên tố (Lửa / Băng / Sét), Chiến Binh cận chiến (Vũ Khí / Tiếng Thét / Huyết Chiến) và Triệu hồi sư Hoang dã (Bầy Sói / Mãnh Thú / Bầy Chim & Côn Trùng), mỗi lớp 3 nhánh × 6 kỹ năng. Có đồ đạc 4 bậc, kho đồ, làng, rương chung, lưu game, xuất/nhập mã nhân vật. Chạy trên trình duyệt, HTML5 Canvas + JavaScript thuần, không cần build, không có thư viện ngoài. Đồ hoạ vẽ bằng hình khối: nhân vật có thân, tay, đầu và chân chạy theo nhịp bước.

## Chạy game

Cần Node.js 18 trở lên (chỉ dùng làm máy chủ tĩnh):

```bash
npm start
```

Mở `http://localhost:8080/`. Thêm `?debug` (`http://localhost:8080/?debug`) để bật sẵn bảng debug.

Không mở thẳng `index.html` bằng `file://`, vì trình duyệt chặn đọc file JSON. Máy chủ tĩnh nào cũng dùng được, ví dụ `python3 -m http.server`.

## Chạy online (GitHub Pages)

Workflow `.github/workflows/pages.yml` tự chạy `tools/test.mjs` rồi đưa game lên GitHub Pages mỗi khi có code mới trên `main`. Lần đầu cần bật Pages: **Settings → Pages → Source: GitHub Actions**. Sau đó game chạy ở `https://<tên-tài-khoản>.github.io/<tên-repo>/`.

Có thể chạy tay ở thẻ **Actions → Deploy GitHub Pages → Run workflow**.

Repo riêng tư chỉ dùng được GitHub Pages khi tài khoản có gói trả phí. Nhân vật lưu theo từng trình duyệt và từng tên miền, nên muốn chuyển nhân vật từ `localhost` lên bản online thì dùng Xuất mã / Nhập mã.

## Điều khiển

| Phím | Tác dụng |
|---|---|
| WASD / phím mũi tên | Di chuyển. Kỹ năng tự kích hoạt |
| Giữ chuột trái | Nhân vật đi về phía con trỏ, thả chuột thì dừng. Con trỏ sát nhân vật thì đứng yên. Đang bấm phím di chuyển thì phím được ưu tiên |
| B | Gọi boss sớm (khi đã giết đủ 800 quái) |
| Enter (ở làng) | Vào màn đang chọn |
| Tab, C hoặc nút **+** | Bảng nhân vật: thuộc tính + cây kỹ năng (thẻ Lửa / Băng / Sét). Game dừng hẳn khi bảng mở |
| I | Thẻ Đồ đạc (trang bị + kho đồ) |
| Shift + bấm "+" | Cộng 5 điểm thuộc tính một lần |
| Bấm đúp vào món đồ | Mặc / tháo; ở thẻ Rương thì chuyển giữa kho và rương |
| Esc | Đóng bảng |
| 1 / 2 / 3 / 4 | Cộng nhanh 1 điểm Sức mạnh / Nhanh nhẹn / Thể lực / Năng lượng (không mở bảng) |
| F2 hoặc \` | Ẩn/hiện bảng debug |
| Điện thoại | Cần ảo ở nửa trái màn hình, nút + ở bên phải |

## Cấu trúc

```
index.html, css/style.css
data/                 ← TOÀN BỘ số liệu, sửa không cần đụng code
  config.json         chỉ số nhân vật, thuộc tính, công thức, đóng băng, testMode, khoá lưu
  classes.json        2 lớp nhân vật: chỉ số khởi đầu, máu/mana/giáp riêng, các nhánh kỹ năng
  skills.json         6 nhánh × 6 kỹ năng (3 nhánh mỗi lớp), synergy, mốc mở (thật + thử nghiệm)
  monsters.json       quái thường, tinh anh, trùm nhỏ, boss; kháng Lửa/Băng/Sét/Độc của từng quái
  items.json          ô trang bị, bậc đồ, đồ gốc, dòng chỉ số, đồ độc nhất, đồ bộ, lỗ, giá lò chế, tỉ lệ rơi
  runes.json          10 loại rune: chỉ số khi ghép vào vũ khí / giáp, cấp rơi
  maps/1-1.json       màn gốc: kích thước, vật cản, nhịp sinh quái, sự kiện theo thời gian
  maps/campaign.json  danh sách 20 màn, chương, độ khó tăng dần, vật cản ngẫu nhiên
src/core/             lõi, không dùng DOM (chạy được trong Node)
  game.js             một lượt chơi: sinh quái, AI, kỹ năng, sát thương, đóng băng, rơi đồ, boss
  chapters.js         boss riêng của chương 2–4 (chạy theo bộ chiêu trong monsters.json)
  mutators.js         biến thể ngẫu nhiên của lượt chơi (bốc và gộp hiệu ứng)
  progression.js      nhân vật: cấp, điểm, kỹ năng, chỉ số từ đồ, tẩy điểm, hoàn tác
  items.js            sinh đồ ngẫu nhiên, yêu cầu để mặc, kho đồ / trang bị / rương
  save.js             lưu trên trình duyệt, mã sao lưu (xuất/nhập)
  bot.js              bot di chuyển, tự cộng điểm theo nhánh, tự mặc đồ
src/ui/sprites.js     hình nhân vật có chân chạy (quái vẽ sẵn thành sprite 8 khung × 2 hướng × 4 màu)
src/ui/               vẽ canvas, HUD, bảng nhân vật/đồ đạc/rương, cần ảo, debug, ghi log
tools/
  serve.mjs           máy chủ tĩnh
  sim.mjs             mô phỏng nhiều lượt chơi bằng bot
  balance.mjs         so sánh DPS 3 nhánh ở cùng cấp, cùng số điểm
  test.mjs            kiểm tra công thức và hệ thống
```

Đặt `"testMode": false` trong `config.json` để dùng mốc mở kỹ năng thật (Lửa 1/1/6/12/18/24, Băng và Sét 1/6/12/12/18/24) thay cho mốc nén (Lửa 1/1/2/4/6/8, Băng và Sét 1/2/4/4/6/8).

## Chọn nhân vật và lớp Chiến Binh

Mở game sẽ vào **màn chọn nhân vật** trước, sau đó mới tới làng (chọn màn, cộng điểm, đồ đạc).

- **Màn chọn nhân vật:** danh sách nhân vật đã tạo (lớp, cấp, số màn đã qua, vàng), có nút Chơi và Xoá.
- **Tạo nhân vật mới:** chọn lớp và đặt tên.
- **Mỗi nhân vật lưu riêng** cấp, điểm, kỹ năng, đồ và tiến độ 20 màn. Rương chung dùng cho mọi nhân vật.
- Ở làng có nút **Đổi / tạo nhân vật** để quay lại màn này.
- Dữ liệu cũ (một nhân vật, trước khi có lớp) tự chuyển thành nhân vật Pháp sư.
- **Nhập mã** sẽ thêm nhân vật vào danh sách (trùng nhân vật thì ghi đè); đồ trong rương của mã được thêm vào ô trống của rương chung.

**Chiến Binh** đánh cận chiến, gây sát thương vật lý tăng theo Sức mạnh (+1% mỗi điểm, trong khi Năng lượng chỉ cho pháp sư +0,5%).

Chỉ số cấp 1 so với pháp sư:

| | Chiến Binh | Pháp sư |
|---|---|---|
| Máu | 163 | 87 |
| Giáp | 15 | 0 |
| Mana | 41 | 92 |
| Hồi mana | 10%/giây | 5%/giây |
| Máu mỗi điểm Thể lực | +4 | +3 |
| Tốc độ di chuyển | 165 | 160 |

| Nhánh | Kỹ năng |
|---|---|
| Vũ Khí | Chém Bổ (vòng cung trước mặt) · Lốc Xoáy (xoay liên tục) · Thông Thạo Vũ Khí · Nhảy Đập (nhảy vào cụm quái, bất tử khi nhảy) · Ném Rìu (xuyên 2 quái) · Cuồng Sát (giết quái tăng sát thương, tối đa 10 tầng) |
| Tiếng Thét | Gầm Chiến (đẩy lùi, làm quái sợ; tự dùng khi bị vây hoặc máu thấp) · Thét Xung Trận (tăng sát thương) · Da Thép (giáp, kháng) · Dậm Đất (gây choáng) · Động Đất (vùng sát thương liên tục) · Ý Chí Bất Khuất (hồi máu) |
| Huyết Chiến | Đâm Xuyên (đường thẳng xuyên quái) · Hút Máu · Chém Liên Hoàn (lướt chém nhiều quái) · Cuồng Huyết (tăng mạnh sát thương, mất nửa giáp) · Thông Thạo Huyết (chí mạng) · Huyết Bạo (quái chết có thể nổ) |

Đồ có thêm: Kiếm Ngắn, Rìu Chiến, Đại Kiếm (cần Sức mạnh); các dòng "+% sát thương vật lý" và "+cấp kỹ năng Vũ Khí / Tiếng Thét / Huyết Chiến"; thêm 2 món độc nhất cho Chiến Binh (tổng 12 món).

**So sánh sát thương** bằng `node tools/balance.mjs --arena close`, trong đó mọi lớp đứng cùng khoảng cách gần, cùng cấp, cùng số điểm. Số liệu là trung bình 3 nhánh của mỗi lớp:

| Cấp | Đám đông (CB / PS) | Đơn mục tiêu (CB / PS) | Hạ tinh anh 600 máu (CB / PS) |
|---|---|---|---|
| 4 | 211 / 239 (−12%) | 75 / 50 (+50%) | 20 / 27 giây |
| 10 | 438 / 378 (+16%) | 171 / 121 (+41%) | 5,8 / 7,7 giây |
| 14 | 423 / 432 (−2%) | 239 / 177 (+36%) | 4,3 / 5,2 giây |

## Giao diện tối giản: trang mở đầu, trang nhân vật, trang đồ (bản 1.29)

Chỉ đổi giao diện, không đổi cách chơi, phím tắt hay dữ liệu lưu. Mã ở `src/main.js` (màn chọn nhân vật, làng), `src/ui/panel.js` (bảng Nhân vật, Đồ đạc), CSS ở cuối `css/style.css`.

**Màn chọn nhân vật** (mở khi chưa có nhân vật hoặc bấm "Đổi nhân vật" ở làng)
- Một thẻ nhân vật với nút **Tiếp tục**; "Đổi nhân vật" mở danh sách dòng gọn (ảnh nhỏ, tên, lớp, cấp, độ khó và màn đang chơi, menu ⋯ để xoá); "Tạo nhân vật mới" mở bước chọn lớp. Khi chưa có nhân vật nào thì vào thẳng bước tạo.

**Làng**
- Trên: ảnh nhân vật, tên, cấp, thanh kinh nghiệm, vàng và mảnh, nút Đổi nhân vật, ?, ⚙.
- Giữa: thẻ **Màn tiếp theo** (tên màn, độ khó, chương) với một nút **Vào màn** lớn; hai chip nhỏ **Biến thể** (bật/tắt) và **Vô Tận**.
- Dưới: 4 nút **Nhân vật** (kèm huy hiệu số điểm chưa dùng), **Đồ đạc**, **Rương chung**, **Lò chế**.
- **Ngăn "Đổi màn"** (bấm "đổi màn ▾" hoặc chip Vô Tận): độ khó, chương, 5 màn của chương và chế độ Vô Tận (chọn tầng, Vào Tầng). Bấm đúp một màn để vào ngay.
- Thanh bên cũ (6 chỉ số, số lượt chơi, nhánh) bỏ khỏi làng: chỉ số xem ở bảng Nhân vật, thống kê lượt chơi, hoàn thành, chết nằm trong menu ⚙.

**Bảng Nhân vật:** bố cục hai cột (trái: cấp, thanh kinh nghiệm, điểm còn lại và 4 thuộc tính có nút cộng; phải: đủ ba nhóm Tấn công, Phòng thủ, Tài nguyên). Không ẩn bớt chỉ số nào.

**Bảng Đồ đạc:** lưới trang bị và kho đồ như cũ, nhưng
- dải chi tiết món đang chọn có tên màu, độ hiếm, cấp đồ, nhãn tốt hơn / kém hơn món đang mặc, nút chính (**Mặc**, **Tháo**, **Bán**, **Cất vào rương**, **Lấy ra**, ghép rune) và nút **Thêm ▾** chứa thao tác ít dùng (Bán 1 viên, Tách mảnh, Khoá, Đánh dấu rác, Vứt bỏ);
- ba thanh công cụ xếp chồng trước đây (bán nhanh, tách mảnh hàng loạt, bộ lọc nhặt đồ, mua lại) gom vào ngăn **Dọn kho ▾** trên tiêu đề kho đồ, mặc định đóng (tự mở khi bật tách mảnh hàng loạt).
- Rương chung không có ngăn Dọn kho.

Số phần tử nhìn thấy cùng lúc ở làng giảm từ hơn 25 nút và ô thông tin xuống còn khoảng 10 nút. Có 8 test mới (nạp `main.js` và `panel.js` bằng trình duyệt giả).

## Đồ họa bản đồ: 4 vùng × 5 tâm trạng (bản 1.28)

Chỉ đổi hiển thị, không đổi cách chơi. Mọi thứ tự bật, không có công tắc. Mã vẽ nằm ở `src/ui/mapart.js`, số liệu ở `data/maps/campaign.json`.

**4 vùng** (`chapters[].theme`): bảng màu nền, trang trí rải trên đất, hạt bay và thời tiết riêng.

| Chương | Vùng | Nền và trang trí | Hạt bay | Thời tiết (màn Mưa bão) |
|---|---|---|---|---|
| 1 | Đồng hoang | cỏ ô-liu, cỏ, đá, hoa dại | lá bay | mưa |
| 2 | Vùng đất bỏ hoang | đất nứt vàng xám, gạch vụn, xương, vết máu | bụi | bụi gió |
| 3 | Rừng tro | tro than, khe nứt than hồng, than củi | tro | bão tro |
| 4 | Vực đầm lầy | bùn xanh đen, lau sậy, nấm phát sáng, rêu | đom đóm | mưa |

Riêng màn **3-3 Hồ Băng Đen** dùng vùng băng (đất xanh xám, nứt băng, bông tuyết), **4-3 Biển Linh Hồn** có nền xanh ngọc và hạt ma trơi xanh lam, **3-4 Đỉnh Sấm Sét** có sét loé (nhẹ, thưa 7–15 giây một lần).

**5 tâm trạng** (`campaign.moods`): mỗi chương dùng đủ cả 5, gán theo tên màn.

| Tâm trạng | Hiệu ứng | 1 | 2 | 3 | 4 |
|---|---|---|---|---|---|
| Sương sớm | sương dày, tông xanh nhạt | 1-2 | 2-1 | 3-3 | 4-1 |
| Chiều tà | tông cam | 1-1 | 2-2 | 3-1 | 4-3 |
| Đêm trăng | tối dần ra rìa, sáng quanh người | 1-3 | 2-4 | 3-2 | 4-2 |
| Mưa bão | tông xám xanh, thời tiết | 1-4 | 2-3 | 3-4 | 4-4 |
| Trăng máu | tông đỏ, tối rìa nhẹ (màn boss) | 1-5 | 2-5 | 3-5 | 4-5 |

**Nền:** vẽ sẵn thành các ô 512 px khi cần (đốm đất, nhiễu hạt, trang trí rải theo hạt giống của lượt chơi nên mỗi lượt một khác). Giữ tối đa 24 ô trong bộ nhớ, bỏ lưới kẻ cũ.

**Vật cản** có thêm kiểu và loại: bia mộ 6 kiểu (phiến, chữ thập, vỡ, thiên thần, gò cọc gỗ, bia nhọn), cây 5 kiểu theo vùng (khô, trụi, cháy than, đước), hồ có gợn nước (lá súng ở đầm, hố nhựa có ánh lửa ở rừng tro, băng nứt), và 4 loại mới **đá, tường đổ, đống xương, bụi lau**. Tất cả là vật cản đặc theo bán kính như bia và cây. **Số lượng được cân sao cho tổng diện tích vật cản mỗi chương bằng bản gốc** (có test giữ trong ±5%), nên độ khó không đổi. Bản đầu cộng thêm vật cản làm bot kẹt ở Địa ngục 2-4 (37 lượt); sau khi cân lại thì không còn màn nào phải thử lại.

**Khí quyển** (vẽ phủ lên màn hình): tông màu, vignette, ánh sáng đêm, sương trôi, khoảng 46 hạt bay, mưa / bụi / tro. Sương và hạt phát sáng dùng sprite vẽ sẵn nên không tạo gradient mới mỗi khung hình.

**Tự điều chỉnh chất lượng:** đo thời gian mỗi khung hình trung bình; trên 26 ms thì bỏ sương, ánh sáng đêm và giảm một nửa hạt, thời tiết; trên 40 ms chỉ còn tông màu và vignette; ổn định trở lại (dưới 19 ms trong 6 giây) thì tự tăng lại.

**Chi phí vẽ** (đếm lệnh canvas mỗi khung hình, canvas giả): 355–540 lệnh so với 400–420 của bản cũ, 2 gradient mỗi khung hình (bằng bản cũ).

## Thần Khí: 3 vũ khí Độc nhất siêu mạnh, có màu và hào quang (bản 1.27)

Mỗi lớp một vũ khí cố định (không có dòng ngẫu nhiên), yêu cầu cấp 50, 2 lỗ khảm rune. Điểm đồ (`itemScore`) cao khoảng **gấp 3** vũ khí tốt nhất mọi độ hiếm ở cấp đồ 99 (Pháp sư ×3,2, Chiến binh ×3,2, Triệu hồi sư ×3,0).

| | Trượng Tam Nguyên (Pháp sư) | Kiếm Huyết Nguyệt (Chiến binh) | Đồ Đằng Vạn Thú (Triệu hồi sư) |
|---|---|---|---|
| Đồ gốc | Gậy Hư Không | Kiếm Khổng Lồ | Vật Tổ Nguyên Thuỷ |
| Sát thương | +450% phép; +180% Lửa, Băng, Sấm mỗi loại | +450% vật lý; +250% sát thương vũ khí; +280 vật lý mỗi đòn | +540% sát thương triệu hồi; +250% máu thú |
| Kỹ năng | +6 mọi kỹ năng; +6 mỗi nhánh Lửa, Băng, Sấm | +5 mọi kỹ năng; +6 mỗi nhánh của lớp | +5 mọi kỹ năng; +6 mỗi nhánh Sói, Thú, Côn trùng |
| Khác | +300 mana, +150 Năng lượng, +35% hồi chiêu, +18% chí mạng, +30% kháng | +10% hút máu, +25 máu khi hạ quái, +18% chí mạng, +160 Sức mạnh, +120 Thể lực, +20% kháng | +8% hút máu, +200 Năng lượng, +260 mana, +30% hồi chiêu, +120 Thể lực, +25% kháng |
| Hiệu ứng đặc biệt | **Tam Nguyên Cộng Hưởng:** mỗi 6 giây, kỹ năng sát thương kế tiếp nổ thêm 3 vòng Lửa, Băng, Sấm (120% đòn đó, bán kính 240) | **Huyết Nguyệt:** chí mạng hồi 3% máu tối đa; cứ 5 đòn tung vầng trăng máu (150% đòn đó, bán kính 210, hồi chiêu 1,2 giây) | **Linh Hồn Vạn Thú:** mỗi 10 giây gọi bóng sói linh hồn 6 giây (khiêu khích, cắn lan, 300% Sói Đầu Đàn) |
| Màu và hào quang | tím `#8a6cff`; vòng ma thuật dưới chân, 3 cầu Lửa/Băng/Sấm bay quanh người với đuôi sao chổi, tia sét nhỏ | đỏ máu `#d6203a`; trăng máu sau lưng, lửa máu quanh chân, lưỡi kiếm đỏ rực | lục ngọc `#3fd16a` và vàng `#f5c542`; vòng đồ đằng, bóng sói và đại bàng bay quanh, đom đóm linh hồn |

**Cách nhận**
- **Ngẫu nhiên:** rương boss ở Vực Thẳm và Vô Tận, 2% (`drops.mythic.chance`), chỉ rơi món đúng lớp, cần nhân vật cấp 50 trở lên.
- **Chắc chắn:** lần đầu qua tầng 10, 20, 30 của Vô Tận (`drops.mythic.milestones`). Qua lại tầng đã qua thì không có.
- Không nằm trong kho Độc nhất rơi ngẫu nhiên.

**Hiển thị:** tên đồ, ô kho đồ và thẻ chỉ số phát sáng theo màu riêng, có nhãn "★ Thần Khí" và mô tả hiệu ứng. Khi rơi trên đất có cột sáng cao, vòng sáng lan trên đất, đốm sáng bay lên và tên có khung. Hào quang vẽ hai lớp (sau và trước người) cho cả trong trận lẫn khung chân dung ở làng.

**Số liệu:** `items.json` → `uniques` (mục có `"mythic": true`: `stats`, `look`, `special`), `ilvlScaling.mythic` (giảm dần dưới cấp đồ 90, thấp nhất 55%), `drops.mythic`. Chỉ số của Thần Khí đã lưu trong kho được lấy lại theo số liệu hiện hành mỗi khi nạp.

**Ảnh hưởng tới độ khó.** Bot Bầy Sói đã luyện cầm Đồ Đằng Vạn Thú lên tới **tầng 24** của Vô Tận sau 107 lượt (không có Thần Khí: tầng 10 sau 166 lượt). Đây là mức tăng rất lớn, nên nếu thấy Vô Tận hoặc Vực Thẳm quá dễ thì tăng `hpGrowth` / `dmgGrowth` của Vô Tận, hoặc giảm số trên vũ khí.

## Sát thương thú triệu hồi gấp đôi (bản 1.26)

Sát thương cơ bản mỗi đòn (`skills.json` → `damage`, nhân đôi cả `min`, `max` và `perLevel` nên đúng gấp đôi ở mọi cấp):

| Thú | Cấp 1 (trước → nay) | Cấp 20 (trước → nay) |
|---|---|---|
| Sói | 5–8 → 10–16 | 32–35 → 63–69 |
| Sói Đầu Đàn | 14–20 → 28–40 | 90–96 → 180–192 |
| Gấu | 16–24 → 32–48 | 130–138 → 260–276 |
| Quạ | 4–7 → 8–14 | 34–37 → 69–74 |
| Gấu Thần Cổ Đại (tuyệt kỹ) | 250–350 → 500–700 | không đổi theo cấp |
| Phượng Hoàng Lửa (tuyệt kỹ) | 120–160 → 240–320 | không đổi theo cấp |

- Sói Tổ Hoang Nguyên và Sói Linh Hồn (bộ SSR) lấy sát thương từ Sói Đầu Đàn nên tự gấp đôi theo.
- **Không đổi:** các kỹ năng chủ động của nhánh thú (Cuồng Bạo Bầy Sói, Đập Đất, Đại Bàng, Bão Lông Vũ, Bầy Ong, Nanh Độc) và máu của thú.
- Sát thương thực tế còn cộng phần cố định từ Năng lượng (Sói chỉ nhận 35%, Quạ 15%) và nhân các % sát thương, nên tổng không hẳn gấp đôi ở cấp thấp.
- Bot Bầy Sói đã luyện lên tầng 10 của Vô Tận sau 166 lượt, gần như trước đây: bot chết nhiều vì chiêu của boss hơn là vì thiếu sát thương.

## Đổi Rune Huyết và Rune Thần (bản 1.25)

| Rune | Khảm vào vũ khí | Khảm vào mũ, áo, tay phụ |
|---|---|---|
| Huyết (bậc 5) | trước: +2 máu mỗi lần hạ quái. Nay: **+2% hút máu** | trước: +20 máu tối đa. Nay: **+2% hút máu** |
| Thần (bậc 9) | +1 mọi kỹ năng, thêm **+25% sát thương thú triệu hồi** | +10% kháng mọi nguyên tố, thêm **+25% sát thương thú triệu hồi** |

- Hút máu hồi cho người chơi từ mọi sát thương lên quái, kể cả sát thương do thú triệu hồi gây ra. Tổng hút máu bị chặn ở trần chung 20% (`caps.leech`), nên cần 10 viên Rune Huyết để chạm trần nếu không có nguồn hút máu nào khác.
- Rune đã khảm trước đây **tự lấy chỉ số mới khi nạp save** (hàm `upgradeLegacyItem`), nên đồ đã khảm Rune Huyết hoặc Rune Thần cũng đổi theo. Từ nay đổi `runes.json` thì áp dụng cho cả đồ đã khảm.

## Giáp và chỉ số gốc theo cấp đồ, Độc nhất mạnh hơn Đồ bộ (bản 1.24)

**Mũ, áo, găng, giày, thắt lưng** (`items.json` → `bases`)

- Mọi đồ gốc của 5 ô này có **giáp gốc cộng ít nhất một chỉ số gốc** (trước đây thắt lưng không có giáp, mũ vải, găng, dép chỉ có giáp). Ví dụ Mũ Sắt: giáp 8–12 và Thể lực 2–4; Đai Da: giáp 3–5 và Máu 10–15; Ủng Da: giáp 4–6, tốc chạy và Nhanh nhẹn.
- Thêm **6 đồ gốc bậc cao** (cấp 22) cho găng, đai, giày: Găng Sắt, Găng Thuật Sĩ, Đai Chiến, Đai Pháp Sư, Ủng Sắt, Ủng Gió. Trước đó ba ô này không có đồ nào trên cấp 6 nên giáp đứng yên suốt game.

**Giáp tăng theo cấp đồ** (`ilvlScaling.armor`)

- Giáp nhân hệ số `1 + 0,04 × (cấp đồ − yêu cầu cấp gốc)`, tối đa ×5 (trước đây chung đường tăng 0,5% mỗi cấp, tối đa ×1,5). Chỉ giáp có đường riêng này, các chỉ số khác giữ nguyên.
- Độc nhất nhân thêm ×1,6, đồ bộ và SSR ×1,1.
- Giáp trung bình của 5 ô đồ Hiếm: cấp 10 là 53 (trước 45), cấp 30 là 114 (85), cấp 60 là 202 (104), cấp 99 là 361 (121).
- Đồ đã rơi trước đây giữ nguyên giáp cũ (không tính ngược được giáp gốc từ chỉ số đã lưu).

**Độc nhất mạnh hơn Đồ bộ**

| | Đồ bộ | Độc nhất |
|---|---|---|
| Tăng theo cấp đồ | 1,65% mỗi cấp, tối đa +165% | cộng sẵn 25%, rồi 2,2% mỗi cấp, tối đa +220% (`ilvlScaling.unique`) |
| +cấp kỹ năng theo cấp đồ | 60: +1, 90: +2 | 40: +1, 60: +2, 90: +3 (`uniqueSkillBonus`) |
| +cấp kỹ năng sẵn có | +3 (nhánh của bộ) | +4 cho mỗi dòng nhánh sẵn có, dòng mọi nhánh +1; món không có dòng kỹ năng được +1 mọi kỹ năng |
| Số dòng chỉ số | 5 (35% có 6) | 6 (35% có 7), dòng phụ tăng theo bảng của Độc nhất (`uniqueLines`) |
| Hệ số giáp | ×1,1 | ×1,6 |

- Điểm đồ (hàm `itemScore`, lấy nhánh tốt nhất của lớp) của Độc nhất cao hơn đồ bộ ở cả 5 ô với cả 3 lớp, tỉ lệ từ ×1,17 đến ×1,8 tuỳ ô. Có test giữ ngưỡng ≥ ×1,1 (`tools/test.mjs`).
- **12 Độc nhất mới** để mỗi ô trong 5 ô đều có món dùng được cho cả Pháp sư, Chiến binh, Triệu hồi sư (như Mão Đầu Đàn, Găng Máu Khô, Đai Chiến Tướng, Ủng Săn Máu, Ủng Gọi Bão, Giáp Chiến Tướng, Áo Choàng Băng Hoả). Tổng 26 món.
- Độc nhất rơi **ưu tiên món hợp lớp**: món của lớp khác chỉ còn 30% trọng số (`otherClassSkillWeight`), giống đồ bộ.
- Độc nhất đã có trong kho được **nâng một lần khi nạp** (cờ `uniqueV2`), kết quả ổn định theo mã đồ.

**Ảnh hưởng tới độ khó.** Bot Bầy Sói qua hết 20 màn Vực Thẳm sau 82 lượt, trước đó cần 236 lượt (kẹt hơn 190 lượt ở màn 3-1). Vô Tận lên tới tầng 10 (trước là tầng 5). Nếu thấy các độ khó cuối quá dễ thì tăng `hpMult` / `dmgMult` của Vực Thẳm hoặc `hpGrowth` của Vô Tận.

## Vực Thẳm, Vô Tận, biến thể và boss riêng từng chương (bản 1.23)

**1. Độ khó thứ 4: Vực Thẳm** (`config.json` → `difficulties`, mở sau khi qua hết 20 màn Địa ngục)

| | Địa ngục | Vực Thẳm |
|---|---|---|
| Máu quái | ×22 | ×40 |
| Sát thương quái | ×9,5 | ×11 |
| Máu boss thêm / sát thương boss | ×2,5 / ×7,5 | ×2 / ×9 (máu boss thực tế ×80 so với ×55) |
| Kháng nguyên tố của quái / trừ kháng người chơi | 35% / 50% | 45% / 60% |
| Kinh nghiệm, bậc đồ cao | ×3,5 / ×2 | ×5,5 / ×3 |
| SSR từ rương boss | 3% | 6% |

**2. Vô Tận** (`config.json` → `endless`, mở sau khi qua hết Vực Thẳm)

- Mỗi **tầng** là một màn (xoay vòng 20 màn nên gặp đủ boss các chương). Màn luôn dùng độ khó của màn cuối Vực Thẳm, rồi mỗi tầng tăng máu ×1,07, sát thương ×1,04, kháng quái +1% (tối đa 65%), kinh nghiệm ×1,04.
- Hạ boss thì qua tầng, lưu **tầng cao nhất** và thời gian cho từng nhân vật (`ch.endless`). Chết thì chơi lại đúng tầng đó. Không đụng tới tiến độ chiến dịch và số lần chết của màn.
- **Biến thể tăng dần**: tầng 1–2 chưa có, từ tầng 3 có 1, cứ 4 tầng thêm 1, tối đa 4.
- SSR từ rương boss 8%. Ở làng có khu **∞ Vô Tận** với nút − / + chọn tầng đã qua và nút Vào tầng.

**3. Biến thể ngẫu nhiên** (`config.json` → `mutators`)

- Công tắc **🎲 Biến thể ngẫu nhiên** ở làng (lưu theo nhân vật): mỗi lượt chơi thường bốc 1 biến thể (50%), 2 (35%) hoặc 3 (15%). Đổi lại cộng thưởng **kinh nghiệm và tỉ lệ rơi đồ** của biến thể, cộng dồn tối đa +100%.
- 11 biến thể: Quái Thần Tốc, Da Đá, Cuồng Nộ, Thuỷ Triều Quái, Tinh Anh Tràn Lan, Giáp Nguyên Tố, Cạn Nguồn Sống, Mana Cạn Kiệt, Mong Manh, Quái Nổ Tung, Quái Hồi Phục. Chỉ ảnh hưởng quái thường (boss và trùm nhỏ giữ nguyên), trừ Mong Manh và Mana Cạn Kiệt áp lên người chơi.
- Biến thể đang bật hiện ở góc phải trên màn hình. Bốc bằng RNG riêng của hạt giống nên **tắt biến thể thì diễn biến trận không đổi**.

**4. Quái và boss riêng của chương 2–4** (số liệu trong `monsters.json` và `campaign.json` → `chapters[]`)

| Chương | Quái mới | Boss |
|---|---|---|
| 2 | Oan Hồn (bay, bắn 3 cầu lạnh), Xương Chiến Binh (báo trước rồi lao tới) | **Vua Xương Bất Tử**: Bão Xương, Bia Mộ Đổ, Xung Phong, Gọi Hộ Vệ, Đập Nền |
| 3 | Sói Than Hồng (lao nhanh), Tiểu Quỷ Tro (bắn 2 cầu lửa) | **Cổ Thụ Tro Tàn**: Rễ Trồi, Hạt Tro, Mưa Lửa (để lại vết cháy), Húc Đổ, Giậm Rễ |
| 4 | Cóc Đầm Lầy (lao tới), Phù Thuỷ Đầm Lầy (bắn độc, thả vũng độc) | **Thuỷ Quái Vực Sâu**: Xúc Tu, Phun Độc, Thuỷ Triều, Lao Triều, Gọi Bầy Đầm |

- Chương 1 giữ nguyên Chúa Đầm Lầy. Quái mới được chia từ trọng số quái cũ (`spawnSplit`), boss đổi qua `eventSwap`, chữ sự kiện qua `eventText`, thông báo qua `extraEvents`.
- Mỗi boss là một **bộ chiêu** (`kit`): `order` (thứ tự), `moves` (chiêu: `ring`, `fan`, `rain`, `line`, `slam`, `wave`, `charge`, `summon`) và `phases` (ở 50% và 25% máu: tăng tốc, chỉnh chiêu, thêm chiêu phụ chạy định kỳ). Thêm boss mới chỉ cần thêm số liệu và một hàm vẽ trong `sprites.js` (`KIT_BOSS_PAINTERS`).
- Quái mới có AI `charger` (đi tới, báo trước bằng vạch đỏ, lao một đoạn) và `ranged` mở rộng (`shotCount`, `shotSpread`, `shotColor`, `pool`).

**Cân bằng.** Bản đầu làm bot kẹt ở Địa ngục 4-4 vì Cóc Đầm Lầy gây sát thương độc (không bị giáp giảm, lại bị trừ kháng). Nay cú húc của cóc là vật lý, và sát thương của Oan Hồn, Tiểu Quỷ Tro, Phù Thuỷ, các chiêu Mưa Lửa, Thuỷ Triều đã giảm. Bot Bầy Sói đã luyện (cấp 99, đủ đồ) đo ở Vực Thẳm: 1-5 thắng 12/12, 2-5 thắng 12/12, 3-5 thắng 14/16, 4-5 thắng 2/16 (màn cuối khó nhất); ở Vô Tận qua được tầng 5 và kẹt ở tầng 6. Địa ngục 4-5 thắng khoảng 5/10.

Công cụ mới: `node tools/sim.mjs --campaign --until abyss|endless --state file.json --timeout 250` chạy tiếp chiến dịch qua nhiều lần (lưu nhân vật), `--mutators` bật biến thể.

## Sói Linh Hồn gọi ngay và tồn tại đến khi chết (bản 1.22)

Hiệu ứng 5 món của bộ SSR Vua Muôn Thú (Thú Linh Hồn):

- **Gọi ngay** khi vào trận (trước đây phải đợi 25 giây và có quái trong 500 px).
- **Tồn tại đến khi hết máu**, không còn tự biến mất sau 12 giây. Chỉ có một Sói Linh Hồn một lúc.
- **Chết thì 15 giây sau gọi lại** (`items.json` → bộ `ssr_summoner` → `special["5"]`: `persistent`, `respawn`).
- Đặt `"persistent": false` để quay về kiểu cũ: mỗi `interval` giây gọi một con sống `duration` giây.
- Sói Linh Hồn vẫn nằm ngoài giới hạn số thú. Mã: `updateSpecials` trong `game.js`, `spawnSpiritWolf` trong `minions.js`.

## Thú triệu hồi không giới hạn, 2 Sói Đầu Đàn (bản 1.21)

- **Bỏ giới hạn tổng số thú** (trước là 10, có bộ SSR là 12). Thú tuyệt kỹ và Sói Linh Hồn không còn chiếm chỗ của thú thường.
- **Sói Đầu Đàn:** 1 → 2 con.
- Học đủ 4 kỹ năng gọi thú ở cấp 20 có 14 thú cùng lúc:

  | Thú | Số con |
  |---|---|
  | Sói | 4 |
  | Sói đầu đàn | 2 |
  | Gấu | 2 |
  | Quạ | 6 |

  Bộ SSR thêm 1 con mỗi loại, thành 18. Tuyệt kỹ thú và Sói Linh Hồn tính thêm ngoài số này.

Mô phỏng 60 màn:

| Bản build | Số lượt | Chết | Ghi chú |
|---|---|---|---|
| Bầy Sói | 60 | 0 | Bản 1.20: 69 lượt, 9 lần chết |
| Thú Dữ | 120 (hết lượt) | 61 | Kẹt ở Địa ngục 4-5. Chưa có số liệu cũ để so |

**Gấu Thần (tuyệt kỹ Thú Dữ): sát thương ×3** (`burst.dmgMult: 3`), giống Sói Tổ. Trước đây Gấu Thần thiếu hệ số này nên mỗi đòn chỉ mạnh bằng gấu thường.

| | Trước | Sau |
|---|---|---|
| Sát thương mỗi giây lên boss (cấp 60, không đồ) | 2.752 | 4.769 |
| Mô phỏng 60 màn, hạt giống 1 | 120 lượt (hết lượt), 61 lần chết, kẹt ở Địa ngục 4-5 | 67 lượt, 7 lần chết |
| Mô phỏng 60 màn, hạt giống 2 | | 70 lượt, 10 lần chết |

## Tăng sức mạnh Pháp sư / Triệu hồi sư, sửa cấp quái tính giáp (bản 1.20)

**Pháp sư** (`classes.json` → `mage.player`):
- **Khiên Mana:** 30% sát thương nhận vào trừ vào mana thay vì máu; 1 mana đỡ 2 máu. Hết mana thì máu chịu hết.
- **Kháng nguyên tố lớp:** +15% kháng mọi loại (lửa, băng, sét, độc), thêm 1% mỗi 10 điểm Năng lượng cộng thêm.

**Triệu hồi sư:**
- **Thú tăng theo độ khó:** máu và giáp thú ×2 ở Ác mộng, ×3 ở Địa ngục (`difficulties[].minionMult`).
- **Thú hút máu:** mọi thú hồi máu bằng 5% sát thương gây ra (`summoner.player.minionLeech`). Cộng dồn với Huyết Mạch Bầy Đàn của bộ SSR.

Bảng Thuộc tính có thêm dòng "Khiên Mana" (Pháp sư) và "Thú hút máu" (Triệu hồi sư).

**Sửa lỗi cấp quái trong công thức giáp:**
- Trước đây mọi màn đều tính quái cấp 1, nên giáp giữ nguyên tác dụng tới cuối game.
- Nay cấp quái theo thứ tự màn và độ khó: Bình thường 1–20, Ác mộng 21–40, Địa ngục 41–60 (`difficulties[].armorLevelOffset`).
- Ví dụ 300 giáp ở Địa ngục 4-5 giảm 300 / (300 + 50 + 600) = 32% sát thương, thay vì 75% như trước.

Mô phỏng 60 màn:

| Lớp | Số lượt | Chết | Trước khi tăng sức mạnh |
|---|---|---|---|
| Pháp sư Lửa | 73 | 13 | 120 lượt, kẹt ở Địa ngục 4-4 (62 lần chết) |
| Chiến Binh Vũ Khí | 60 | 0 | Ở Địa ngục 4-5 nhận 8.061 sát thương (4,5 lần máu), máu thấp nhất 62% nhờ hút máu |
| Triệu hồi sư Bầy Sói | 69 | 9 | 84 lượt (24 lần chết) |

## Chỉnh sửa theo góp ý (bản 1.20)

1. **Bảng nhân vật tách thành 2 thẻ:**
   - **Thuộc tính** (phím Tab / C): bên trái cộng điểm, bên phải bảng chỉ số.
   - **Kỹ năng** (phím K).
   - Mỗi thẻ có huy hiệu số điểm còn dư riêng.
2. **Tầm đánh Pháp sư và Triệu hồi sư còn 2/3:**
   - Áp dụng cho tầm bắn, tầm tìm mục tiêu và độ dài tia của mọi kỹ năng nhánh Lửa / Băng / Sét / Bầy Sói / Thú Dữ / Bầy Đàn.
   - Ví dụ Cầu Lửa 650 → 433, Sét Lan 450 → 300, Đại Bàng 550 → 367.
   - Tầm bộc phát của tuyệt kỹ Lửa / Sét / Phượng Hoàng cũng giảm.
   - Thú triệu hồi chỉ lao vào quái trong 253 px quanh người chơi (trước là 380).
3. **Nút "Tách mảnh"** cạnh nút "Sắp xếp" ở kho đồ:
   - Đang chọn một món thì tách món đó thành mảnh.
   - Chưa chọn món nào thì mở thanh tách mảnh hàng loạt.
   - Khung chi tiết món đồ cũng có nút "Tách mảnh (+N mảnh)".
4. **Tuyệt kỹ Triệu hồi sư** (Sói Tổ, Gấu Thần, Phượng Hoàng):
   - Thú tồn tại đến khi hết máu; chết thì 15 giây sau tự gọi lại (`persistent`, `respawn`).
   - Phượng Hoàng giờ là thú có máu (×15 quạ). Quái đánh được Phượng Hoàng.
   - Khi Phượng Hoàng chết, mọi thú khác được hồi sinh và hồi đầy máu.
5. **Nút "Tẩy điểm" nằm cùng dòng số điểm dư:**
   - Ở thẻ Thuộc tính: tẩy điểm thuộc tính, giữ kỹ năng.
   - Ở thẻ Kỹ năng: tẩy điểm kỹ năng, giữ thuộc tính.
   - Mỗi loại giá bằng ½ tẩy điểm toàn bộ. Chỉ dùng được ở làng.
6. **Boss và trùm nhỏ: sát thương ×2, ra chiêu nhiều hơn.**

   | | Trước | Sau |
   |---|---|---|
   | Chúa Đầm Lầy: chạm / Vồ / Phun độc mỗi viên / Sóng bùn | 15 / 35 / 12 / 25 | 30 / 70 / 24 / 50 |
   | Chúa Đầm Lầy: vũng độc | 5 vũng × 7/giây | 6 vũng × 14/giây |
   | Chúa Đầm Lầy: số loạt Phun độc | 3 | 4 |
   | Chúa Đầm Lầy: thời gian giữa 2 chiêu | 2,6 giây | 1,9 giây |
   | Chúa Đầm Lầy: Bão đầm lầy | 3 vũng mỗi 4 giây | 4 vũng mỗi 3 giây |
   | Kẻ Đào Mộ: chạm / Vung xẻng / Bia mộ / Độn thổ | 20 / 25 / 18 / 30 | 40 / 50 / 36 / 60 |
   | Kẻ Đào Mộ: số bia mộ | 3 | 4 |
   | Kẻ Đào Mộ: thời gian giữa 2 chiêu | 4 giây | 3 giây |

Mô phỏng 60 màn sau thay đổi:

| Lớp | Số lượt | Chết | Ghi chú |
|---|---|---|---|
| Pháp sư Lửa | 120 (hết lượt) | 62 | Kẹt ở Địa ngục 4-4 (18/20 màn). Chết chủ yếu vì boss: Phun độc 30, Sóng bùn 15, vũng độc 9 |
| Chiến Binh Vũ Khí | 60 | 0 | |
| Triệu hồi sư Bầy Sói | 84 | 24 | Qua đủ 60 màn |

## Tuyệt kỹ cấp 30 (bản 1.19)

**Luật học:**
- Mỗi nhánh có 1 tuyệt kỹ, nằm ở góc dưới phải cây kỹ năng, có viền vàng.
- Từ cấp 30, mỗi nhân vật chỉ học được **1 tuyệt kỹ duy nhất**, tốn 1 điểm. Các tuyệt kỹ còn lại hiện "Đã chọn tuyệt kỹ khác".
- Tuyệt kỹ luôn ở cấp 1 và không nhận +cấp từ đồ.

**Cách hoạt động:** tất cả là **nội tại**, gồm 2 phần:
- **Thường trực:** hiệu ứng luôn có.
- **Bộc phát:** tự kích hoạt khi đủ điều kiện, sau đó hồi 45 giây. Sát thương bộc phát được nhân hệ số như kỹ năng thường, cộng **+4% mỗi điểm** đã cộng trong cùng nhánh.
- Ô tuyệt kỹ nằm bên phải 4 ô kỹ năng trên HUD, có vòng hồi chiêu. Khi bộc phát có chữ lớn giữa màn.

| Lớp | Tuyệt kỹ | Thường trực | Bộc phát |
|---|---|---|---|
| Pháp sư · Lửa | Thiên Hoả Giáng Thế | +20% sát thương lửa | Boss / trùm nhỏ hoặc ≥12 quái: 16 thiên thạch trong 4 giây (300–400), để lại đất cháy |
| Pháp sư · Băng | Kỷ Băng Hà | Quái bị chậm / đóng băng nhận thêm 15% | ≥15 quái hoặc máu <50%: đóng băng quái quanh màn 3 giây (tinh anh / trùm nhỏ ½, boss chậm 60%), rồi băng vỡ (250–300) |
| Pháp sư · Sét | Thần Lôi Phán Xử | 10% đòn sét gọi tia sét phụ (50%) | Boss / trùm nhỏ hoặc ≥12 quái: 8 giây, mỗi 0,4 giây sét đánh quái máu cao nhất (150–220), nảy 4 quái, boss ×2 |
| Chiến Binh · Vũ Khí | Bão Lưỡi Thép | +15% sát thương vật lý | ≥10 quái sát người: 6 giây lốc kiếm 160 px, hút quái, chém mỗi 0,25 giây, không bị chậm |
| Chiến Binh · Thét | Chiến Thần Nộ Hống | Nhận ít hơn 10% sát thương | Máu <40%: choáng quái trong 400 px 2 giây (boss 0,8); 10 giây nhận 50% sát thương, giáp ×2, phản 30% đòn cận chiến |
| Chiến Binh · Huyết | Huyết Thần Thức Tỉnh | +3% hút máu, vượt trần | Máu <50%: 10 giây +60% sát thương, +15% hút máu, quái chết nổ như Huyết Bạo; hết thời gian hồi 30% máu |
| Triệu hồi sư · Bầy Sói | Sói Tổ Hoang Nguyên | Sói +20% máu và sát thương | Boss / trùm nhỏ hoặc ≥12 quái: Sói Tổ 20 giây (máu ×5 sói đầu đàn); cứ 4 giây hú: +50% sát thương, hồi 20% máu, gọi lại sói chết |
| Triệu hồi sư · Thú Dữ | Gấu Thần Cổ Đại | Gấu +25% máu và giáp | Máu <50% hoặc ≥15 quái: Gấu Thần 20 giây, khiêu khích, nhận 50% sát thương, cứ 3 giây đập đất 200 px (250–350), choáng 1 giây |
| Triệu hồi sư · Bầy Đàn | Phượng Hoàng Lửa | Thú bay +20% sát thương | Có quái gần: phượng hoàng 15 giây, mỗi giây đốt 5 quái (120–160); khi biến mất gọi lại và hồi đầy máu mọi thú |

**Tẩy điểm kỹ năng:**
- Nút mới ở làng (⚙ Khác): trả lại toàn bộ điểm kỹ năng, kể cả tuyệt kỹ; giữ điểm thuộc tính.
- Giá bằng ½ nút "Tẩy điểm" (`items.respecSkillsMult`).
- Đây là cách duy nhất để chọn lại tuyệt kỹ.

Bot mô phỏng học tuyệt kỹ của nhánh chính ở cấp 30.

Mô phỏng 60 màn sau thay đổi:

| Lớp | Số lượt | Chết |
|---|---|---|
| Pháp sư Lửa | 60 | 0 |
| Chiến Binh Vũ Khí | 60 | 0 |
| Triệu hồi sư Bầy Sói | 74 | 14 |

## Cấp kỹ năng từ đồ cho cuối game, đồ bộ mạnh hơn (bản 1.18)

**Dòng +cấp nhánh** (Lửa, Vũ Khí, Bầy Sói…; vũ khí, dây chuyền, tay phụ, mũ):

| Cấp đồ | 6 | 14 | 30 | **50** | **75** |
|---|---|---|---|---|---|
| Giá trị | +1 | +2 | +3 | **+3–4** | **+4–5** |

- **Ưu tiên đúng lớp:** khi rơi đồ, dòng +cấp nhánh của lớp khác chỉ còn 30% tỉ trọng (`ilvlScaling.otherClassSkillWeight`).
- **Dòng mới "+cấp mọi kỹ năng"** (của Thiên Tài): chỉ trên dây chuyền và vũ khí, tỉ trọng ½. Cấp đồ 40 cho +1, cấp đồ 70 cho +2.
- **Độc nhất / đồ bộ / SSR cấp cao:** mọi dòng +cấp kỹ năng trên món được +1 khi cấp đồ từ 60, +2 khi từ 90 (`ilvlScaling.skillBonus`).
- **Trần cấp hiệu lực:** cấp tối đa +15, tức cấp 35 (`config.skillLevels.capAboveMax`).
- **Vượt cấp:** mỗi cấp hiệu lực trên cấp tối đa (20) cho kỹ năng đó thêm **+3% sát thương** (`overMaxDmgPct`). Mô tả kỹ năng có dòng "Vượt cấp".

**Đồ bộ** (cả đồ bộ thường và SSR; `items.setLines`):
- Mỗi món có **ít nhất +3 cấp kỹ năng** hợp với nhân vật.
  - Đồ bộ thường: +3 vào nhánh của bộ.
  - SSR: +3 vào nhánh chính của nhân vật khi bộ đúng lớp; không thì vào một nhánh ngẫu nhiên của lớp đó.
  - Cộng thêm +1 / +2 theo cấp đồ như trên.
- Mỗi món có **5 dòng**, 35% có **6 dòng**. Các dòng thêm được tung như đồ hiếm, không trùng dòng sẵn có và không phải dòng +cấp kỹ năng.
- Đồ bộ hợp lớp nhân vật rơi nhiều hơn (70%).
- Đồ bộ đã lưu từ trước được nâng cấp khi tải game. Kết quả cố định theo mã món đồ.

Mô phỏng 60 màn sau thay đổi:

| Lớp | Số lượt | Ghi chú |
|---|---|---|
| Pháp sư Lửa | 60 | Không chết lần nào |
| Chiến Binh Vũ Khí | 60 | Không chết lần nào |
| Triệu hồi sư Bầy Sói | 70 | Hạt giống 1 và 2 đều vậy |

## Trùm nhỏ và boss ra chiêu nhiều hơn (bản 1.17)

Số dưới đây là số gốc (Bình thường, màn 1-1); trong game nhân theo màn và độ khó.

**Kẻ Đào Mộ (trùm nhỏ):** chạm người 10 → **20**. Cứ 4 giây ra một chiêu, xoay vòng:

| Chiêu | Báo trước | Tác dụng |
|---|---|---|
| Vung xẻng | 0,6 giây, quạt đỏ trước mặt | Nửa vòng bán kính 120 px, **25** sát thương, đẩy lùi. Người chơi ở xa thì dùng Ném bia mộ thay |
| Ném bia mộ | 0,8 giây, 3 vòng xám dưới đất | 3 bia rơi quanh người chơi, mỗi bia **18** |
| Độn thổ | Chui xuống 1,2 giây (không trúng đòn), rồi vòng nứt đất 0,8 giây | Trồi lên dưới chân người chơi, bán kính 90 px, **30** |

Gọi xác vẫn giữ: 5 xác sống mỗi 6 giây. Dưới 50% máu: gọi mỗi 4 giây, trộn thêm kẻ ném xương, ra chiêu nhanh hơn 20%.

**Chúa Đầm Lầy (boss):**
- Chạm 8 → **15**. Vồ 20 → **35**. Vũng độc 3 × 4/giây → **5 × 7/giây** (trước đây vũng độc không nhân theo màn / độ khó; giờ đã nhân).
- Thời gian giữa 2 chiêu 3,5 → **2,6 giây** (giai đoạn 2: 2,1).
- Xoay vòng 4 chiêu: Vồ → Vũng độc → **Phun độc** (ngửa đầu 0,5 giây, 3 loạt × 5 viên đạn độc hình quạt, mỗi viên **12**) → **Sóng bùn** (đất rung 0,8 giây, vòng sóng loang tới 380 px, có 1 khe hở để né; trúng **25** và chậm 40% trong 2 giây).
- Dưới 50% máu: **Vồ đôi** (lao 2 lần, lần sau báo trước 0,5 giây), gọi dơi như cũ.
- Dưới 25% máu: **Bão đầm lầy**, cứ 4 giây 3 vũng độc rơi ngẫu nhiên quanh boss.
- Nổi điên lúc 5:00: sát thương ×2 (giữ nguyên).

**Giữ cân bằng cho Chiến Binh:**
- **Kiên Cường:** Chiến Binh nhận **70%** sát thương từ boss và trùm nhỏ (`classes.json` → `warrior.player.bossDmgTaken`).
- Boss và trùm nhỏ ở **Địa ngục** dùng hệ số sát thương **×7,5** thay vì ×9,5 của quái thường (`difficulties[hell].bossDmgMult`).

Bot mô phỏng né thêm bia mộ và chỗ trồi lên.

**Máu thú triệu hồi (Triệu hồi sư):** máu gốc gấp đôi ở mọi cấp kỹ năng; **đủ cấp 20** thì gấp 4 so với bản cũ (`skills.json` → `minion.hp` và `minion.hpMaxLevelMult: 2`). Áp dụng cho Sói, Sói đầu đàn, Gấu, Quạ; Sói Linh Hồn (×3 sói đầu đàn) tăng theo.

| Thú | Cấp 1 | Cấp 10 | Cấp 19 | Cấp 20 |
|---|---|---|---|---|
| Sói | 60 → **120** | 195 → **390** | 330 → **660** | 345 → **1.380** |
| Sói đầu đàn | 130 → **260** | 355 → **710** | 580 → **1.160** | 605 → **2.420** |
| Gấu | 220 → **440** | 625 → **1.250** | 1.030 → **2.060** | 1.075 → **4.300** |
| Quạ | 25 → **50** | 79 → **158** | 133 → **266** | 139 → **556** |

Mô phỏng Bầy Sói (hạt giống 2): bản cũ kẹt ở Địa ngục 4-5 (47 lần chết, hết 120 lượt, 19/20 màn); bản mới qua đủ 60 màn trong 60 lượt, không chết lần nào.

## Quái mạnh dần trong màn (bản 1.16)

- Quái thường và tinh anh **mới sinh ra** được **+1% máu sau mỗi 5 giây** trong màn (cộng dồn tuyến tính): phút 1 ×1,12, phút 3 ×1,36, phút 5 ×1,6. Quái đã có trên màn không đổi.
- Kinh nghiệm tăng gấp đôi tốc độ đó: **+2% sau mỗi 5 giây** (phút 5 ×2,2), để đánh lâu hơn vẫn có lợi.
- **Boss và trùm nhỏ không tính**, vì máu của chúng đã được chỉnh riêng ở bản 1.15.
- Tính theo đồng hồ của màn: gọi boss sớm làm đồng hồ nhảy tới lúc quái rút lui, nên quái sinh sau đó theo mức của thời điểm đó.
- HUD hiện "Đã giết: … · quái +x% máu".
- Số liệu: `config.json` → `run.ramp` (`interval` 5 giây, `hpPct` 0,01, `xpPct` 0,02).

## Sát thương vũ khí và cân bằng lại độ khó (bản 1.15)

**Sát thương cơ bản của vũ khí** (`items.json` → `bases[].damage`, `weaponKind`):

| Nhóm | Vũ khí | Sát thương cơ bản | Cộng vào |
|---|---|---|---|
| Cận chiến | Kiếm Ngắn / Rìu Chiến / Đại Kiếm / Dao Phay / Kiếm Titan | 2–5 / 4–9 / 7–14 / 12–22 / 18–32 | Kỹ năng vật lý |
| Phép | Đũa / Gậy / Gậy Lớn / Gậy Bóng Tối / Gậy Hư Không | 1–3 / 2–5 / 4–8 / 7–13 / 11–19 | Kỹ năng phép |
| Vật tổ | Trượng Thú / Cột Vật Tổ / Vật Tổ Nguyên Thuỷ | 2–6 / 6–12 / 14–26 | Đòn của thú |

- Mỗi đòn ra một số ngẫu nhiên trong khoảng, cộng vào sát thương gốc của kỹ năng, nhân hệ số cộng thẳng của kỹ năng (`flatScale`), rồi mới nhân %. Vùng sát thương theo giây nhận trung bình.
- Nhân theo sức mạnh cấp đồ của món vũ khí. Vũ khí chưa đủ yêu cầu thì không tính.

**Dòng chỉ có trên vũ khí cận chiến** (affix có `weaponKinds: ["melee"]`):
- **+% sát thương vũ khí** (10–20% đến 81–110%): chỉ tăng sát thương cơ bản của chính cây vũ khí. Dòng này không tăng theo cấp đồ.
- **+sát thương vật lý mỗi đòn** (+1–3 đến +20–28): cộng chung với sát thương vũ khí.
- **+sát thương lửa / băng mỗi đòn** và **+sát thương sét** (sét dao động mạnh, ngẫu nhiên từ 1/4 tới giá trị ghi trên đồ). Đây là đòn nguyên tố riêng đi kèm mỗi đòn kỹ năng vật lý (kể cả Rìu Ném):
  - bị trừ kháng nguyên tố của quái;
  - đòn băng tính vào đóng băng;
  - đòn sét được +60% sát thương lên tinh anh;
  - nhân hệ số kỹ năng cộng % nguyên tố trên đồ.
  
  Phản gai, độc, sóng chém, vùng theo giây không nhận phần này.
- Khung nổi của vũ khí ghi "Sát thương vũ khí x–y (vật lý / phép / thú)" có so sánh ▲ / ▼; bảng chỉ số nhóm Tấn công có dòng "Vũ khí" và "Mỗi đòn".

**Cân bằng lại độ khó** (dựa trên công cụ mô phỏng đã sửa ở bản 1.13; trước đó bot không bán đồ nên yếu hơn người chơi thật):

| | Trước | Bản 1.15 |
|---|---|---|
| Máu boss / trùm nhỏ: Bình thường / Ác mộng / Địa ngục | ×2,5 / ×2 / ×2,5 | **×7 / ×3,5 / ×2,5** |
| Sát thương quái tăng mỗi màn | +6% | **+7%** |
| Sát thương quái Ác mộng / Địa ngục | ×3,5 / ×7,5 | **×4,5 / ×9,5** |
| Chiến Binh: tổng giáp / hút máu tối đa | ×1,5 / 30% | **×1,25 / 25%** |

Mục tiêu: boss chết sau khoảng 15–30 giây (Bình thường), 30–45 giây (Ác mộng), 45–60 giây (Địa ngục); ở Địa ngục mỗi lớp chết khoảng 8–15 lần.

## Ngoại hình theo đồ đang mặc (bản 1.14, bản rút gọn)

Mã nguồn: `src/ui/look.js` (chọn kiểu), `drawWeapon` / `drawSSRAura` trong `src/ui/sprites.js` (vẽ).
- **Vũ khí trên tay** đổi hình theo loại vũ khí đang mặc: đũa, gậy (gậy / gậy lớn / gậy bóng tối / gậy hư không), vật tổ (trượng thú / cột vật tổ / vật tổ nguyên thuỷ), kiếm ngắn, rìu (rìu chiến / dao phay), đại kiếm (đại kiếm / kiếm titan). Tay không thì dùng vũ khí mặc định của lớp. Vũ khí từ đồ xanh trở lên phát sáng theo màu độ hiếm.
- **Màu áo** theo độ hiếm của áo đang mặc: Ma thuật xanh dương, Hiếm vàng, Độc nhất cam, Đồ bộ xanh lá, SSR đỏ cam. Đồ thường hoặc không mặc áo giữ màu gốc. Pháp sư đổi màu áo choàng và mũ, Chiến Binh đổi màu áo choàng và đai, Triệu hồi sư đổi màu áo trong.
- **Hào quang khi mặc đủ 5 món SSR:** Pháp sư có 3 quả cầu lửa / băng / sét bay quanh; Chiến Binh có áo choàng lửa bập bùng sau lưng; Triệu hồi sư có linh hồn sói mờ đi theo.
- Ảnh chân dung ở màn chọn nhân vật và ở làng cũng hiện đúng đồ đang mặc.
- Găng, đai, giày, nhẫn, dây chuyền, mũ và tay phụ chưa vẽ riêng (để dành cho bản đầy đủ).

## Đồ Thần thoại (SSR) và tỉ lệ rơi đồ ×1,4 (bản 1.13)

**Bậc Thần thoại (SSR)** (`items.json` → `rarities.ssr`, `drops.ssr`, các bộ có `"rarity": "ssr"`):
- Mỗi lớp một bộ 5 món. **Yêu cầu cấp 60** (cố định, không tăng theo cấp đồ), 1 lỗ để ghép rune, không phân giải được, bán giá cao.
- Chỉ số tăng theo cấp đồ như đồ bộ (+1,65% mỗi cấp trên 60, tối đa +165%).
- Rơi trong **rương thưởng boss** ở **Ác mộng 1%**, **Địa ngục 3%**, khi nhân vật từ cấp 60. 70% là bộ của lớp đang chơi.
- Ô đồ có viền cam sáng, trên đất có cột sáng lớn. Khung nổi ghi thưởng 2/3 món và hiệu ứng 4/5 món (sáng lên khi đã kích hoạt).

| Bộ | Lớp | 2 món | 3 món | 4 món | 5 món |
|---|---|---|---|---|---|
| Thiên Mệnh Nguyên Tố | Pháp sư | +25% sát thương phép | +1 mọi kỹ năng, +15% kháng | **Cộng hưởng Nguyên tố:** mỗi nguyên tố đã đánh trúng trong 4 giây +12% sát thương (tối đa +36%) | **Thiên Tai:** mỗi 10 giây thiên thạch lửa-băng-sét rơi vào cụm quái, 300% sát thương kỹ năng mạnh nhất |
| Chiến Thần Bất Diệt | Chiến Binh | +30% sát thương vật lý | +1 mọi kỹ năng, +20% tổng giáp | **Bất Diệt:** máu về 0 thì hồi 50% máu, bất tử 2 giây (hồi chiêu 90 giây) | **Thần Kiếm:** đòn chí mạng tạo sóng chém bán kính 120 px, 150% sát thương đòn đó |
| Vua Muôn Thú | Triệu hồi sư | +30% sát thương thú | +1 mọi kỹ năng, +1 con mỗi loại thú | **Huyết Mạch Bầy Đàn:** thú hút 5% sát thương thành máu; thú chết thì thú khác +20% sát thương 8 giây | **Thú Linh Hồn:** gọi ngay Sói Linh Hồn khổng lồ, tồn tại đến khi chết, chết thì 15 giây sau gọi lại (khiêu khích, cắn lan rộng, 300% sói đầu đàn) |

Món: Pháp sư (mũ, áo, gậy, nhẫn, dây chuyền); Chiến Binh (mũ, giáp, đại kiếm, găng, đai); Triệu hồi sư (mũ, áo, vật tổ, bùa tay phụ, ủng). Chỉ số mới: `hpRegenPct`, `armorPct`, `summonCritPct`, `summonExtra`.

**Tỉ lệ rơi của quái thường ×1,4** (bù cho màn 5 phút ít quái hơn): đồ 0,4% → 0,56%, vàng 2% → 2,8%, rune 0,25% → 0,35%.

## Màn 5 phút, đồ theo cấp nhân vật, gọi boss sớm (bản 1.12)

- **Mỗi màn 5 phút** (`run.duration` 300). Lịch trong `maps/1-1.json` nén ×5/7, mật độ quái giữ nguyên:

  | Sự kiện | Trước | Giờ |
  |---|---|---|
  | Tinh anh | 1:25, 2:25, 4:10, 4:55, 5:35 | 1:01, 1:44, 2:59, 3:31, 3:59 |
  | Trùm nhỏ | 3:30 | 2:30 |
  | Quái rút lui | 5:55 | 4:14 |
  | Boss | 6:15 | 4:28 |
  | Cuồng nộ | 7:00 | 5:00 |

- Kinh nghiệm mỗi quái **×1,4** (`xp.killMult`) để tốc độ lên cấp theo thời gian chơi thật giữ như cũ. Một màn còn khoảng 1.500 quái (trước khoảng 2.100).
- **Đồ rơi theo cấp nhân vật:** cấp đồ = cấp nhân vật (+2 tinh anh, +3 trùm nhỏ, +5 boss, +6 rương thưởng). Lên cấp giữa màn thì đồ rơi mạnh lên ngay. Cấp bản đồ, số phút đã chơi và cấp đồ cộng thêm của độ khó không còn ảnh hưởng tới cấp đồ. Độ khó cao vẫn tăng tỉ lệ ra đồ hiếm / độc nhất.
- **Gọi boss sớm:** giết đủ **800 quái** (`run.callBossKills`) thì hiện nút "☠ Gọi boss" (phím **B**). Bấm vào, đồng hồ màn nhảy tới lúc quái rút lui, tinh anh / trùm nhỏ chưa xuất hiện bị bỏ qua, boss ra sau khoảng 14 giây. Trên HUD hiện "Đã giết: x / 800" cho tới khi đủ.

## Cân chỉnh sau khi tăng sức mạnh quái (bản 1.11)

- **Bình thường:** máu boss và trùm nhỏ ×1,5 → **×2,5** (`difficulties[normal].bossHpMult`), để boss không chết sau vài giây. Quái thường giữ nguyên.
- **Chiến Binh bền hơn** (`classes.json` → `warrior.player`):
  - Tổng giáp **×1,5** (`armorMult`): giáp gốc, giáp từ đồ và từ bị động đều được nhân.
  - Hút máu tối đa **30%** (`leechCap`). Các lớp khác vẫn tối đa 20%.
- Lý do: sau bản 1.10, bot Chiến Binh kẹt ở Địa ngục 4-3 dù đã cấp 99, vì đánh cận chiến phải đứng sát boss nhiều máu.
- Triệu hồi sư giữ nguyên.

## Quái mạnh hơn và dòng hút máu trên đồ (bản 1.10)

Để hợp với việc đồ tăng sức mạnh theo cấp đồ (bản 1.9):
- **Theo màn** (`campaign.json`): máu quái **+12%** mỗi màn (trước +10%), sát thương **+6%** (trước +5%). Màn 20: máu ×8,6, sát thương ×3,0. Màn 1-1 không đổi.
- **Theo độ khó** (`config.json` → `difficulties`): Ác mộng máu ×7, sát thương ×3,5 (trước ×5 / ×3); Địa ngục máu ×22, sát thương ×7,5 (trước ×14 / ×6).
- **Boss và trùm nhỏ** thêm máu riêng: ×1,5 Bình thường, ×2 Ác mộng, ×2,5 Địa ngục (`bossHpMult`).
- Tinh anh và mật độ quái giữ nguyên.

**Dòng đồ "Hút % sát thương thành máu"** (`leechPct`, tên "của Ma Cà Rồng"):
- Có trên vũ khí, nhẫn, dây chuyền, găng; mọi lớp đều dùng được.
- Bậc: 1–2% (cấp đồ 4), 2–3% (12), 3–4% (25), 4–5% (40), 5–6% (60). Không tăng theo cấp đồ.
- Cộng dồn với bị động Hút Máu của Chiến Binh, tối đa **20%** (`config.json` → `caps.leech`). Vật triệu hồi gây sát thương cũng hút máu cho người chơi.
- Bảng chỉ số hiện dòng "Hút máu" khi có.

## Chỉ số đồ theo cấp đồ, rune gộp chồng, khung nổi (bản 1.9)

**Chỉ số đồ tăng theo cấp đồ** (`items.json` → `ilvlScaling`):
- Chỉ số × (1 + hệ số × số cấp đồ vượt yêu cầu cấp gốc của món).

  | Loại đồ | Mỗi cấp vượt | Tối đa |
  |---|---|---|
  | Thường, Ma thuật, Hiếm | +0,5% | +50% |
  | Độc nhất, Đồ bộ | +1,65% | +165% |

  Ví dụ Vương Miện Tro Tàn (cần cấp 6, +20% lửa): rơi ở cấp đồ 46 → +66% → +33% lửa; cấp đồ 80 → +122% → +44% lửa.
- Không tăng: +cấp kỹ năng, giảm số đòn đóng băng, % hồi chiêu, % tốc chạy.
- Món được tăng sức mạnh thì **yêu cầu cấp = cấp đồ − 10** (nếu cao hơn yêu cầu gốc).
- Đồ ma thuật / hiếm: bậc chỉ số cao nhất đã mở có tỉ trọng 3, bậc kế 2, còn lại 1 (trước đây chia đều).
- Thưởng đồ bộ (đủ 2 / 3 món) nhân theo sức mạnh trung bình của các món trong bộ đang mặc.
- Lò chế (đổi dòng, nâng bậc) dùng cùng công thức. Đồ độc nhất / đồ bộ trong save cũ được tính lại theo cấp đồ đã lưu; đồ ma thuật / hiếm cũ giữ nguyên.
- Thẻ đồ ghi "cấp đồ 80 · sức mạnh +122%".

**Rune gộp chồng:**
- Rune cùng loại nằm chung một ô (số ×N ở góc), trong kho đồ, rương chung và túi tạm, không giới hạn số viên.
- Nhặt rune đã có ô thì gộp vào, không cần ô trống. Ghép vào đồ / ghép 3 → 1 trừ dần trong ô; rune mới gộp vào ô có sẵn.
- Ở làng: "Bán 1 viên" hoặc "Bán cả ô". Chuyển rương chuyển cả ô. Save cũ tự gộp các ô rune rời.

**Khung nổi và thẻ gọn:**
- Rê chuột vào đồ (kho, trang bị, rương) hiện khung nổi: tên, loại, cấp đồ, yêu cầu, chỉ số; so sánh với món đang mặc nằm ngay trên từng dòng (▲ / ▼), dòng "mất:" cho chỉ số món đang mặc có mà món này không có. Nhẫn so với chiếc kém hơn. Trên điện thoại: chạm để xem.
- Bấm chọn món: khung bên phải chỉ còn tên và các nút (Mặc, Bán, Khoá…), cùng bán nhanh / bộ lọc nhặt.
- Kỹ năng (khung chi tiết và khung nổi ở các ô kỹ năng đã gắn): một cột; dòng đổi khi lên cấp ghi "hiện tại → cấp sau", các dòng không đổi gộp một dòng; synergy và cộng thẳng rút gọn (rê vào để xem đầy đủ).
- Thuộc tính: một dòng ngắn, chỉ phần có ích cho lớp đang chơi; rê vào ⓘ để xem giải thích đầy đủ. Chỉ số chia 3 nhóm Tấn công / Phòng thủ / Tài nguyên; rê vào từng chỉ số để xem công thức.

## Bình máu / mana (bản 1.8)

- Mỗi bình máu hồi **20 máu**, mỗi bình mana hồi **20 mana**, giống nhau ở mọi cấp (trước đây hồi 30% máu / 40% mana tối đa).
- Tỉ lệ rơi giữ nguyên: 2% mỗi quái thường, tinh anh luôn rơi 1 bình máu.
- Số liệu: `config.json` → `drops.hpPotion.heal`, `drops.manaPotion.restore`.

## Làng gọn và màn chọn nhân vật (bản 1.8)

Chỉ đổi bố cục, mọi chức năng cũ giữ nguyên.

- **Mở game vào thẳng làng** của nhân vật chơi gần nhất. Chưa có nhân vật thì vào màn tạo nhân vật.
- **Màn chọn nhân vật**: một hàng thẻ (chân dung, tên, lớp, cấp, màn đang tới). Bấm thẻ là vào làng; xoá nhân vật nằm trong menu ⋯ của thẻ. Thẻ "+ Tạo mới" mở 3 thẻ lớp và ô tên có gợi ý sẵn theo lớp (Enter để tạo).
- **Làng một màn hình, không cuộn**:
  - Trên cùng: độ khó dạng nút gạt 3 nấc, nút **?** (cách chơi) và **⚙** (khác).
  - Cột trái: thẻ nhân vật (chân dung, cấp, kinh nghiệm, vàng, mảnh, thuộc tính) và 4 nút Nhân vật (số điểm chưa cộng) / Đồ đạc / Rương chung / Lò chế, nút ⇄ đổi nhân vật.
  - Giữa: thẻ 4 chương, 5 màn của chương đang xem nối thành đường đi (✓ đã qua, ● đang mở, 👑 màn cuối chương, 🔒 chưa mở), thông tin màn đang chọn (máu / sát thương quái, số lần qua, kỷ lục) và nút lớn **Vào màn** (phím Enter). Bấm đúp vào màn để vào ngay.
  - Menu ⚙ Khác: bán nhanh đồ thường, quản lý đồ, tẩy điểm, xuất / nhập mã, bảng kỷ lục, log chơi thử và góp ý.
- **Hộp thoại kết quả trận** hiện sau mỗi lượt: thời gian, cấp, số quái, rương thưởng, màn / độ khó mới mở, kỷ lục, túi tạm (giữ / bán). Nút **Chơi tiếp** (Enter) vào ngay màn kế, nút **Về làng** (Esc) đóng hộp thoại. Túi tạm còn đồ thì làng có nút "Túi tạm" để mở lại.
- Trên điện thoại: thẻ nhân vật thu gọn ở trên, 4 nút xếp một hàng, bản đồ và nút Vào màn ở dưới.

## Rương thưởng boss và quản lý đồ (bản 1.7)

**Rương thưởng khi hạ boss cuối màn:**
- Boss chết thì đồ rơi như cũ, cộng thêm một **rương thưởng** phát sáng. Màn chưa kết thúc ngay.
- Ngay khi boss chết: mọi quái còn lại biến mất, không sinh thêm quái, đồng hồ dừng (kỷ lục tính lúc hạ boss), người chơi bất tử.
- Chạm vào rương thì rương mở: phun phần thưởng ra, rồi **mọi đồ, vàng, ngọc trên đất tự bay vào người**. Hiện "Kết thúc màn sau 5 giây", hết giờ thì sang bảng kết quả.
- Không nhặt rương sau 30 giây thì rương tự mở. Bỏ lượt sau khi đã hạ boss vẫn tính thắng và nhận đủ đồ.
- Trong rương: chắc chắn 1 món hiếm trở lên, thêm 1 món ma thuật trở lên, 25% có thêm 1 món độc nhất hoặc đồ bộ, 30% có 1 rune, vàng ×5, 4–10 mảnh lò chế. Lần đầu qua màn (ở độ khó đó) được thêm 1 món hiếm. Cấp đồ +6. Số liệu: `items.json` → `drops.chest`.
- **Kho đầy**: đồ không vừa vào **túi tạm**. Ở làng có mục "Túi tạm" để Giữ (vào kho đồ, đầy thì vào rương chung) hoặc Bán từng món / tất cả. Túi tạm được lưu, không mất đồ.
- Bảng kết quả liệt kê đồ trong rương và số mảnh.

**Quản lý đồ (bảng Đồ đạc):**
1. **Mũi tên so sánh** trên ô đồ: ↑ tốt hơn đồ đang mặc, ↓ kém hơn, ✕ đồ của lớp khác hoặc chưa đủ yêu cầu (chấm điểm theo nhánh nhiều điểm nhất của nhân vật).
2. **Khoá đồ** 🔒: nút "Khoá" trong chi tiết món. Đồ khoá không bị bán / phân giải hàng loạt, không vứt được.
3. **Bán nhanh** (ở làng): Đồ thường, Đồ ma thuật, Kém hơn đồ đang mặc, Đồ của lớp khác. Hộp xác nhận liệt kê từng món và tổng vàng. Mặc định không đụng tới độc nhất, đồ bộ, rune, trừ khi tick "Tính cả độc nhất, đồ bộ, rune".
4. **Phân giải nhanh** ở Lò chế với cùng các bộ lọc (thêm "Đã đánh dấu rác"), ra mảnh.
5. **Ctrl + bấm** (Cmd trên Mac) vào một món: ở làng bán ngay; trong màn đánh dấu rác 🗑. Đồ đánh dấu rác **tự bán khi về làng**.
6. **Mua lại**: 10 món bán gần nhất, mua lại đúng giá đã bán.
7. **Bộ lọc nhặt đồ**: đồ thường Nhặt / Tự bán khi nhặt / Không nhặt; không nhặt đồ ma thuật dưới cấp đồ X. Vàng, rune và đồ hiếm trở lên luôn được nhặt. Đồ bị bỏ qua vẽ mờ trên đất.
8. **Kho đầy giữa màn**: tick "Kho đầy: tự bán món rác rẻ nhất" thì game bán món đồ thường / đánh dấu rác rẻ nhất (chưa khoá) để nhặt món mới.
9. **Sắp xếp** kho đồ: theo thứ tự ô trang bị, rồi độ hiếm (đồ bộ, độc nhất, hiếm, ma thuật, thường), rồi cấp đồ; rune ở cuối.

Bộ lọc, khoá, đánh dấu rác, danh sách mua lại và túi tạm đều được lưu và đi theo mã xuất nhân vật. Mã nguồn: `src/core/loot.js`.

## Triệu hồi sư Hoang dã (bản 1.7)

Lớp thứ ba: gọi bầy thú đánh thay mình. Chỉ số chính là **Năng lượng**.

- Khởi đầu: Sức mạnh 15, Nhanh nhẹn 20, Thể lực 20, Năng lượng 25. Máu và mana ở mức giữa Pháp sư và Chiến Binh.
- **Sức mạnh vật triệu hồi**: mỗi điểm Năng lượng cộng thêm cho thú +1 sát thương mỗi đòn (nhân `flatScale` của kỹ năng) và +1% máu. Thú dùng chỉ số "+% sát thương vật triệu hồi" (Năng lượng +0,5% mỗi điểm, đồ, bị động), không dùng %vật lý của Sức mạnh.
- **Quái nhắm mục tiêu gần nhất**: người chơi hoặc thú mặt đất, tuỳ cái nào gần hơn. Gấu **khiêu khích** quái trong 170 px. Boss và quái ném xương vẫn nhắm người chơi. Chim bay không bị quái đánh.
- Thú đi theo người chơi, tự chọn quái gần trong vùng 253 px quanh người chơi. Bị bỏ xa quá 600 px thì dịch chuyển về. Thú chết thì kỹ năng tự gọi lại khi hết hồi chiêu. Không giới hạn tổng số thú (đặt `summons.maxTotal` trong `config.json` nếu muốn giới hạn lại).
- Sát thương thú ngang các lớp khác (theo yêu cầu "giữ nguyên"), không giảm 10–15%.

| Nhánh | Kỹ năng (cấp mở) |
|---|---|
| Bầy Sói | Gọi Sói (1, thêm sói ở cấp kỹ năng 4/8/12, tối đa 4) · Tiếng Hú Bầy Đàn (6, thú đánh và chạy nhanh hơn) · Thông Thạo Thú (12, bị động: +sát thương, +máu thú) · Sói Đầu Đàn (12, cắn lan, sói thường +15%) · Cuồng Bạo Bầy Sói (18, cả bầy lao vào cụm quái) · Nanh Độc (24, bị động: độc cộng dồn 5 tầng) |
| Mãnh Thú | Gọi Gấu (1, khiêu khích, vả vùng; thêm 1 gấu ở cấp 10) · Vỏ Gai (6, bị động: phản sát thương) · Da Dày (12, bị động: máu, giáp, kháng của thú) · Đập Đất (12, gấu đập đất gây choáng) · Hồi Sinh Hoang Dã (18, hồi máu thú và bạn) · Thú Bất Tử (24, bị động: thú chết có tỉ lệ sống lại với 50% máu) |
| Bầy Chim & Côn Trùng | Đàn Quạ (1, 3 con, thêm ở cấp 5/10/15) · Bầy Ong (6, đám ong bay theo quái, sát thương theo giây) · Thông Thạo Hoang Dã (12, bị động: +sát thương thú bay, +chí mạng thú) · Đại Bàng (12, bổ nhào vào tinh anh / quái nhiều máu nhất) · Linh Hồn Thú (18, bị động: mỗi thú đang sống tăng hồi mana và +1% kháng) · Bão Lông Vũ (24, quét một vệt dài 520 px) |

Đồ mới: Trượng Thú, Cột Vật Tổ, Vật Tổ Nguyên Thuỷ (vũ khí, +% sát thương vật triệu hồi), Bùa Xương, Bùa Linh Hồn (tay phụ, +% máu vật triệu hồi); các dòng "+% sát thương / máu vật triệu hồi", "+cấp kỹ năng Bầy Sói / Mãnh Thú / Bầy Chim & Côn Trùng"; 2 món độc nhất (Nanh Sói Trưởng, Bùa Linh Thú) và 3 bộ đồ (Tiếng Gọi Bầy Đàn, Ý Chí Mãnh Thú, Đôi Cánh Hoang Dã).

Hình vẽ: Triệu hồi sư mặc áo choàng lông, mũ da sói có gạc hươu, cầm gậy vật tổ. Sói, sói đầu đàn (trắng, mắt đỏ), gấu có chân chạy; quạ và đại bàng vỗ cánh; ong là đám chấm vàng. Thú của mình có vòng xanh dưới chân và thanh máu nhỏ khi bị thương.

**Cân bằng** (`balance.mjs --arena close`, trung bình 3 nhánh mỗi lớp, sát thương mỗi giây):

| Cấp | Đám đông (PS / CB / TH) | Đơn mục tiêu (PS / CB / TH) | Hạ tinh anh 600 máu (PS / CB / TH) |
|---|---|---|---|
| 4 | 290 / 255 / 151 | 74 / 94 / 77 | 14 / 16 / 18 giây |
| 10 | 523 / 523 / 356 | 227 / 256 / 199 | 4,0 / 4,3 / 5,4 giây |
| 20 | 693 / 572 / 538 | 694 / 535 / 525 | 1,7 / 2,1 / 2,1 giây |

Đám đông của Triệu hồi sư thấp hơn ở cấp thấp vì thú phải chạy tới quái và bài đo dùng quái 36 máu (đòn lớn bị thừa sát thương). Bù lại thú đỡ đòn cho người chơi. Mô phỏng cả 60 màn có đồ (`sim.mjs --campaign --items`): Bầy Sói, Mãnh Thú, Bầy Chim đều qua hết Bình thường, Ác mộng, Địa ngục ngay lần đầu (cấp 85–86), giống Pháp sư Lửa (cấp 86). Chiến Binh Vũ Khí cần 71 lượt (cấp 94).

## Sát thương cộng thẳng từ Sức mạnh / Năng lượng và máu quái +10% mỗi màn (bản 1.5–1.6)

**Cộng thẳng mỗi đòn:**
- Mỗi điểm **Sức mạnh cộng thêm** cho +1 sát thương mỗi đòn của kỹ năng vật lý. Mỗi điểm **Năng lượng cộng thêm** cho +1 sát thương mỗi đòn của kỹ năng phép, hoặc của vật triệu hồi với Triệu hồi sư. (Bản 1.5–1.6 là +2; bản 1.7 giảm về +1 cho mọi lớp vì game quá dễ: mọi lối chơi qua hết 60 màn gần như ngay lần đầu.)
  - "Cộng thêm" là phần vượt mức khởi đầu của lớp, tính cả điểm tự cộng lẫn điểm từ đồ.
  - Phần cộng thẳng được cộng vào sát thương gốc trước khi nhân hệ số %.
- Số liệu: `config.json` → `attributes.str.physFlatPerPoint`, `attributes.ene.spellFlatPerPoint`.
- **Hệ số `flatScale` của từng kỹ năng** (`skills.json`): kỹ năng đánh nhanh hoặc nhiều đòn nhỏ chỉ nhận một phần, để phần cộng thẳng không lấn át sát thương gốc:

  | Kỹ năng | Hệ số |
  |---|---|
  | Đòn đơn, đòn chính (Cầu Lửa, Tia Băng, Tia Chớp, Sét Lan, Mưa Thiên Thạch, Vòng Sương Giá, Bão Sấm, Nhảy Đập, Ném Rìu, Dậm Đất, Đâm Xuyên…) | 100% |
  | Chém Bổ | 60% |
  | Tia Điện Tích | 35% |
  | Lốc Xoáy | 35% |
  | Vòng Than | 25% |
  | Mảnh Cầu Băng Xoay | 10% |

  Vùng gây sát thương theo giây (Bão Tuyết, Tường Lửa, Động Đất, vết cháy thiên thạch) nhận phần cộng thẳng tính theo giây. Mô tả kỹ năng trong bảng ghi rõ tỉ lệ nhận.
- Bảng nhân vật hiện dòng "Sát thương vật lý / phép mỗi đòn".
- So sánh hai lớp ở bản 1.6, khi còn +2 mỗi điểm (`balance.mjs --arena close`, trung bình 3 nhánh mỗi lớp, Chiến Binh / Pháp sư; số mới của bản 1.7 ở mục Triệu hồi sư):

  | Cấp | Một mục tiêu | Đám đông | Hạ tinh anh 600 máu |
  |---|---|---|---|
  | 4 | 110 / 92 | 256 / 311 | 18,1 / 11,1 giây |
  | 10 | 331 / 318 | 526 / 539 | 3,3 / 2,9 giây |
  | 14 | 480 / 502 | 524 / 597 | 2,3 / 1,9 giây |

  Hai lớp giờ gần ngang nhau. Chiến Binh không còn sát thương cao hơn rõ rệt như trước (trước khi có phần cộng thẳng, hơn khoảng 40%). Muốn Chiến Binh nhỉnh hơn thì giảm `spellFlatPerPoint` hoặc tăng `physFlatPerPoint`.

**Máu quái +10% mỗi màn** (`campaign.json`):
- `hpStep` = 0,10: máu quái ×1,1 mỗi màn, cộng dồn. Màn 10 ×2,36, màn 20 ×6,12.
- `dmgStep` = 0,05: sát thương quái giữ +5% mỗi màn, màn 20 ×2,53.
- Áp dụng cho mọi quái, kể cả trùm nhỏ và boss, và nhân chồng lên hệ số của độ khó (Ác mộng, Địa ngục).
- Ô chọn màn hiện riêng mức tăng máu và mức tăng sát thương.

## Thời lượng màn và kinh nghiệm (bản 1.4)

- **Mỗi màn 7 phút** (`config.json` → `run.duration`; bản 1.12 rút xuống 5 phút, xem mục bản 1.12). Mọi mốc thời gian trong `maps/1-1.json` rút về khoảng 70%:
  - Tinh anh: 1:25, 2:25, 4:10, 4:55, 5:35.
  - Trùm nhỏ: 3:30.
  - Quái rút đi: 5:55.
  - Boss: 6:15.
  - Boss nổi điên: 7:00.
- **Kinh nghiệm ×2** cho mọi quái (`monsters.json`):

  | Quái | Kinh nghiệm |
  |---|---|
  | Xác sống | 4 |
  | Dơi | 2 |
  | Kẻ ném xương | 10 |
  | Tinh anh | 80 |
  | Trùm nhỏ | 400 |
  | Boss | 800 |

- **Cấp đồ rơi tăng 1,4 mỗi phút** (trước là 1) để đồ rơi cuối màn vẫn có cấp tương đương.
- **Kết quả mô phỏng:**
  - Một lượt màn 1-1 kết thúc khoảng 6:25 với cấp 12–13, so với cấp ~11 sau 10 phút trước đây.
  - Bot chơi hết 20 màn Bình thường đạt cấp 45 (trước khoảng 39–41).

## Rune, đồ bộ, lò chế

- **Lỗ:** đồ rơi ra có thể có 1–3 lỗ (vũ khí, áo: tối đa 3; mũ, tay phụ: tối đa 2). Đồ Thường hay có lỗ nhất (35%), Ma thuật 15%, Hiếm 10%. Đồ Độc nhất và đồ bộ không có lỗ.
- **10 loại rune** (`data/runes.json`), từ Rune Tro (bậc 1) đến Rune Vĩnh Hằng (bậc 10).
  - Rune ghép vào vũ khí cho một chỉ số; ghép vào mũ, áo hoặc tay phụ cho chỉ số khác. Ví dụ Rune Tro: vũ khí +10% sát thương lửa, giáp +12% kháng lửa.
  - Rune bậc cao chỉ rơi ở cấp đồ cao. Quái thường rơi rune 0,25%, tinh anh 12%, trùm nhỏ 50%, boss luôn rơi.
- **6 bộ đồ, mỗi bộ 3 món**, mỗi nhánh kỹ năng một bộ. Mặc đủ 2 món và đủ 3 món được thêm thưởng (ví dụ +1 cấp kỹ năng của nhánh). Thẻ đồ hiện các món đang mặc và các mức thưởng của bộ.
- **Lò chế** (thẻ trong bảng, chỉ có ở làng). Nguyên liệu là **mảnh**, có được khi phân giải đồ. Món càng hiếm, càng cao cấp thì ra càng nhiều mảnh.
  - Nâng bậc: Thường → Ma thuật (5 mảnh), Ma thuật → Hiếm (15 mảnh).
  - Đổi dòng chỉ số của đồ Ma thuật hoặc Hiếm: 6 mảnh + 15 vàng × cấp đồ.
  - Đục thêm 1 lỗ: 10 mảnh.
  - Gỡ hết rune: 60 vàng, rune bị mất.
  - Ghép 3 rune cùng loại thành 1 rune bậc cao hơn: 40 vàng × bậc.
- Giá và tỉ lệ nằm trong `items.json` (`crafting`, `socketChance`, `sets`).

## Độ khó Ác mộng / Địa ngục và bảng kỷ lục

- **4 mức độ khó**, mỗi mức có đủ 20 màn và tiến độ riêng. Qua hết 20 màn Bình thường thì mở Ác mộng; qua hết Ác mộng thì mở Địa ngục; qua hết Địa ngục thì mở Vực Thẳm; qua hết Vực Thẳm thì mở chế độ Vô Tận.

  | | Bình thường | Ác mộng | Địa ngục |
  |---|---|---|---|
  | Máu quái | ×1 | ×5 | ×14 |
  | Sát thương quái | ×1 | ×3 | ×6 |
  | Kháng nguyên tố của quái | 0 | +20% | +35% |
  | Kháng vật lý của quái | 0 | +10% | +17,5% |
  | Trừ kháng của người chơi | 0 | −25% | −50% |
  | Kinh nghiệm | ×1 | ×2 | ×3,5 |
  | Cấp đồ rơi | +0 | +18 | +32 |
  | Đồ Hiếm / Độc nhất | ×1 | ×1,5 | ×2 |

  Số liệu nằm trong `config.json` (`difficulties`).
- **Bậc chỉ số mới:** đồ cấp cao có thêm bậc chỉ số 4–5 (cần cấp 25 / 40), +3 cấp kỹ năng (cần cấp 30), và 10 đồ gốc cấp cao (cần cấp 22–35).
- **Bảng kỷ lục:** mỗi lần hạ boss sẽ ghi thời gian, và lưu thời gian nhanh nhất theo từng màn, từng độ khó. Thời gian kỷ lục hiện trên ô màn. Mục "Bảng kỷ lục" ở làng liệt kê thời gian nhanh nhất của mọi nhân vật trên trình duyệt này. Bảng xếp hạng chung với người chơi khác cần có server, chưa có.
- **Mô phỏng cả 3 độ khó** (bot có né đòn, tự mặc đồ, tự ghép rune):

  ```bash
  node tools/sim.mjs --campaign --build weapon --items
  ```

  | Nhánh | Kết quả |
  |---|---|
  | Lửa | Qua hết 60 màn sau 61 lượt, cấp 77 |
  | Chiến Binh (Vũ Khí) | Qua hết sau 112 lượt, chạm cấp 99; cuối Địa ngục rất khó (4-4: 20 lần thử, 4-5: 13 lần) |
  | Băng | Vấp ở Địa ngục 4-1 |

## 20 màn chơi

Danh sách màn nằm trong `data/maps/campaign.json`. Mỗi màn = màn gốc `1-1.json` + thay đổi của chương (màu nền, kiểu vật cản) + thay đổi riêng của màn (nếu có).

- **Độ khó tăng dần, cộng dồn:** máu quái +10% mỗi màn (`hpStep`), sát thương quái +5% mỗi màn (`dmgStep`). Muốn một màn có hệ số riêng thì ghi `"hpMult"` / `"dmgMult"` vào màn đó.
- **Phần thưởng tăng theo:** kinh nghiệm của quái +5% mỗi màn (`rewardStep`), cấp đồ rơi +1 mỗi màn (`itemLevelPerMap`).
- **Mở khoá theo thứ tự:** hạ boss màn hiện tại thì mở màn sau.
  - Màn đã mở có thể chơi lại bất kỳ lúc nào.
  - Tiến độ lưu cùng nhân vật và đi kèm mã xuất/nhập.
- **Vật cản ngẫu nhiên mỗi lượt:** vị trí của bia mộ, cây và đầm lầy khác nhau mỗi lần vào màn, số lượng dao động ±30% (`randomObstacles`). Vùng xuất phát luôn trống.
- **4 chương có màu nền và tỉ lệ vật cản khác nhau:**
  - Chương 2 nhiều bia mộ.
  - Chương 3 nhiều cây.
  - Chương 4 nhiều đầm lầy.
- **Thêm hoặc sửa màn mà không cần code:** thêm một dòng vào mảng `maps`. Có thể ghi đè bất kỳ phần nào của màn gốc (`phases`, `events`, `obstacles`…), hoặc dùng `"template": "<tên file>"` để lấy một màn gốc khác trong `data/maps/`.

Mô phỏng một nhân vật chơi lần lượt cả 20 màn (thua thì chơi lại; cấp và đồ giữ nguyên giữa các lượt):

```bash
node tools/sim.mjs --campaign --build cold --items
```

| Bot | Kết quả |
|---|---|
| Có né đòn, cả 3 nhánh | Qua 20/20 màn ngay lần đầu, kết thúc ở cấp 38–39 |
| Không né đòn (Lửa) | Qua dễ tới hết chương 3; chương 4 bắt đầu khó (4-1 mất 14 lần thử, 4-3 mất 18 lần); sau 60 lượt vẫn chưa qua 4-4 |

## Hệ thống Giai đoạn 1

- **3 nhánh kỹ năng**, mỗi nhánh 6 kỹ năng, đúng bảng trong tài liệu. Vẫn tối đa 4 ô chủ động, lấy từ nhánh nào cũng được (build lai).
- **Đóng băng:** 3 đòn băng liên tiếp (cách nhau không quá 2 giây) đóng băng quái 1 giây; tinh anh và trùm nhỏ 0,5 giây; boss miễn nhiễm. Sau khi tan băng, quái được miễn đóng băng 1 giây.
- **Kháng nguyên tố của quái:** mỗi quái có kháng Lửa/Băng/Sét/Độc trong `monsters.json` (chương 1 đều bằng 0). Giới hạn từ −50% đến 75%.
- **Đồ đạc:** 4 bậc (Thường, Ma thuật 1–2 dòng, Hiếm 3–4 dòng, Độc nhất), 20 đồ gốc, 25 loại dòng chỉ số, 10 món độc nhất (6 chung/Lửa, 2 Băng, 2 Sét).
  - Có dòng +% sát thương băng/sét và +cấp kỹ năng Băng/Sét.
  - Đồ có yêu cầu cấp; một số đồ gốc cần thêm Sức mạnh.
  - Cấp của đồ rơi = cấp nhân vật (+2 với tinh anh, +3 với trùm nhỏ, +5 với boss, +6 rương thưởng). Trước bản 1.12: cấp bản đồ + số phút đã chơi.
  - +cấp kỹ năng từ đồ chỉ cộng cho kỹ năng đã học. Synergy chỉ tính điểm cộng thật, giống Diablo 2.
- **Kho đồ 30 ô, 10 ô trang bị:** khi chọn một món sẽ thấy so sánh với món đang mặc (chỉ số tăng/giảm). Món không đủ yêu cầu hiện nền đỏ và không mặc được.
- **Làng:** bán đồ lấy vàng (có nút bán nhanh mọi món Thường), tẩy điểm (40 vàng × cấp), rương chung 50 ô.
- **Lưu game:** tự lưu trên trình duyệt khi đóng bảng, nhặt đồ, lên cấp, kết thúc lượt và trước khi đóng tab.
- **Xuất / nhập mã nhân vật:** mã dạng `ARPG1.<dữ liệu>.<mã kiểm tra>`, gồm nhân vật và rương chung. Mã bị sửa hoặc chép thiếu sẽ bị từ chối.

## Cân bằng 3 nhánh

```bash
node tools/balance.mjs --level 10
```

Công cụ đặt 3 nhân vật cùng cấp, cùng số điểm (thuộc tính chia giống nhau, mỗi nhánh học đủ kỹ năng của mình rồi dồn vào kỹ năng chính), không mặc đồ, đứng yên và bất tử. Có 3 bài đo, đều chỉ tính sát thương thực (không tính phần thừa khi quái đã hết máu):

1. **Đám đông:** luôn có 40 quái đứng yên.
2. **Đơn mục tiêu:** 1 boss.
3. **Tinh anh:** số giây để hạ 1 tinh anh Vỏ Đá 600 máu.

Kết quả hiện tại, tính chênh lệch so với trung bình 3 nhánh:

| Cấp | Đám đông | Đơn mục tiêu |
|---|---|---|
| 4 | ±10% | ±9% |
| 6 | ±10% | ±20% |
| 10 | ±15% | ±15% |
| 14 | ±20% | ±20% |

Mô phỏng cả lượt 10 phút có nhặt và tự mặc đồ (`--items`): Lửa, Băng, Sét và build lai Băng+Lửa đều hạ boss 3/3 lượt.

**Sét khắc chế tinh anh:**

- Mọi sát thương sét gây thêm **+60%** lên tinh anh và trùm nhỏ. Boss và quái thường không được cộng, nên các mức DPS ở trên giữ nguyên.
- Đồ có thêm dòng chỉ số "+% sát thương sét lên tinh anh" (10–20% từ cấp đồ 3, 21–35% từ cấp đồ 10) để cộng tiếp.
- Mức +60% đặt trong `config.json` (`eliteDmgBonus`).

Thời gian hạ một tinh anh Vỏ Đá 600 máu:

| Cấp | Lửa | Băng | Sét |
|---|---|---|---|
| 10 | 8,6 giây | 9,0 giây | 6,7 giây |
| 6 | 20 giây | 20 giây | 15 giây |

## Chế độ debug

Bảng debug có:

- Nhảy đến phút bất kỳ.
- +1 cấp, +5 điểm thuộc tính, +1 điểm kỹ năng, +500 vàng.
- Rơi 5 đồ, rơi 1 món độc nhất.
- Bất tử, hiện FPS/DPS, bật/tắt số sát thương, tăng tốc ×2/×4.
- Sinh 300 quái, giết hết quái.
- Bot tự chơi (chọn nhánh Lửa / Băng / Sét / lai).
- Bỏ lượt.

Lượt nào có dùng debug sẽ được đánh dấu `debugUsed: true` trong log.

## Ghi nhận buổi chơi thử

Mỗi lượt tự ghi vào `localStorage`:

- Kết quả, thời gian sống, cấp đầu/cuối, số quái đã giết, nguyên nhân chết.
- Điểm đã cộng vào đâu, số lần và tổng thời gian mở bảng, thời điểm lên cấp.
- Máu boss còn lại, sát thương nhận theo từng nguồn, số giây thiếu mana.
- Phần bổ sung ở Giai đoạn 1: đồ nhặt được, vàng, số lần đóng băng, sát thương gây ra theo nguyên tố, 4 ô kỹ năng lúc kết thúc.

**Xuất log (JSON)** tải toàn bộ log và góp ý về máy.

## Mô phỏng và kiểm tra

```bash
node tools/test.mjs
```

```bash
node tools/sim.mjs --runs 4 --build cold --items --verbose
```

Tuỳ chọn của `sim.mjs`:

- `--map 2-3`: chọn màn.
- `--campaign`: chơi lần lượt các màn qua cả 3 độ khó (`--until nightmare` để dừng sớm).
- `--difficulty nightmare`: chọn độ khó khi chạy một màn.

- `--build fire|fire_ring|cold|lightning|hybrid|weapon|shout|blood|pack|beast|swarm` (weapon/shout/blood là Chiến Binh, pack/beast/swarm là Triệu hồi sư)
- `--items`: bot nhặt và tự mặc đồ.
- `--persist`: giữ cấp giữa các lượt.
- `--no-dodge`: bot không né đạn, vũng độc hay cú vồ.
- `--god`, `--seed N`.

## Những chỗ tài liệu chưa nói rõ: lựa chọn đang dùng

Tất cả đều nằm trong JSON, đổi được ngay.

**Giai đoạn 1**

- **Khởi đầu:** nhân vật mới không có kỹ năng sẵn mà có 1 điểm kỹ năng để chọn kỹ năng cấp 1 của nhánh nào cũng được. Chưa học kỹ năng chủ động nào thì không vào được bản đồ.
- **Số liệu Băng/Sét** (sát thương, hồi chiêu, mana, bán kính) do mình đặt, rồi chỉnh bằng `balance.mjs` để 3 nhánh tốn khoảng 9–10 mana/giây khi dùng đủ 4 ô. Riêng các con số có trong tài liệu thì giữ nguyên: 40% / 2 giây, 140 px / 50% / 3 giây, 4 giây, 400 px, lan 4 quái +1 mỗi 5 cấp, 15% / 5%, 2,5 giây, +7% / +8%.
- **Synergy:** Tia Băng ← Cầu Băng Xoay; Vòng Sương Giá ← Bão Tuyết; Bão Tuyết ← Vòng Sương Giá + Cầu Băng Xoay; Cầu Băng Xoay ← Tia Băng; Tia Điện Tích ← Sét Lan; Tia Chớp ← Tia Điện Tích + Sét Lan; Sét Lan ← Tia Điện Tích + Tia Chớp; Bão Sấm ← Sét Lan.
- **Vỡ Vụn:** quái đang đóng băng nhận thêm 20% sát thương (+3% mỗi cấp). Quái chết khi đang đóng băng vỡ ra 6 mảnh băng, mỗi mảnh gây 10% máu tối đa của nó.
- **Trường Tĩnh Điện** không chí mạng, không tăng theo hệ số sát thương, nhưng vẫn bị kháng sét của quái giảm. Bán kính 180 px (+6 mỗi cấp).
- **Cầu Lửa** giữ đúng số trong tài liệu. Riêng vết cháy của Mưa Thiên Thạch (số do mình đặt) giảm từ 10 xuống 6 sát thương/giây (+2 mỗi cấp) để Lửa không vượt quá xa ở đơn mục tiêu.
- **Đồ:**
  - Tỉ lệ rơi đồ từ quái thường 0,4%, vàng 2%. Tinh anh rơi 1 món tối thiểu Ma thuật, trùm nhỏ 2 món, boss 3 món (món đầu tối thiểu Hiếm).
  - Một lượt 1-1 thường cho khoảng 10–20 món và 1.000 vàng.
  - Kho đầy thì đồ nằm lại trên đất.
  - Trong trận có thể vứt bỏ đồ; chỉ bán được ở làng.
- **Hoàn tác** chỉ áp dụng cho điểm thuộc tính/kỹ năng, không hoàn tác thay đồ.

**Từ Giai đoạn 0 (vẫn giữ)**

- **Vòng Than** chiếm 1 ô chủ động, tốn 0,5 mana mỗi lần đốt.
- **Hoả Ngục Bùng Nổ:** 10% ở cấp 1, +1% mỗi cấp sau, bán kính 90 px.
- **Tường Lửa** đặt cách người chơi 60–140 px, vuông góc với hướng tới cụm quái đông nhất.
- **Chí mạng** áp dụng cho mọi đòn của kỹ năng, trừ % máu (Trường Tĩnh Điện, Hoả Ngục, Vỡ Vụn).
- **Tinh anh Cường hoá Lửa** nổ sau 0,35 giây có vòng báo trước.
- **Đòn của quái:**
  - Kẻ ném xương chạm gây 2 sát thương, boss chạm gây 8.
  - Cú Vồ gây 20, xen kẽ với Vũng độc mỗi 3,5 giây.
- **Sinh quái:** đàn dơi trừ đúng số con vào ngân sách sinh quái. Quái sinh ra luôn ở ngoài màn hình, và quái bị bỏ xa quá 1.400 px được đưa lại gần.
- **Từ 5:55 quái rút đi** và không cho kinh nghiệm.
- **Boss:** kinh nghiệm của boss cộng thẳng khi boss chết, ngọc còn trong bán kính 700 px được hút về.
- **"Hòm thưởng không chết"** hiện khi hoàn thành 1-1 mà nhân vật chưa chết lần nào ở bản đồ này (chưa có phần thưởng đồ riêng).
- **Hoàn tác** tính máu/mana tương đối với lúc mở bảng.
- **Chuyển sang tab khác:** game tự mở bảng để dừng trận.
