# TASK: Dựng lại video mẫu Sexy Move bằng Three.js (thay renderer SVG đã hỏng)

Repo: /home/tpine/Documents/13-12-2026/rubik-trainer
Video nguồn: videos-src/rubik-algo/ (Hyperframes 0.9.32, composition `index.html`, GSAP timeline `sexy-move`)
Video đích: videos/sexy-move.mp4 (ghi đè)

## Bối cảnh đã kiểm chứng (đọc kỹ, đừng lặp lại đường sai)
- Bản SVG hiện tại (index.html ~24KB) ĐÃ SỬA 3 LẦN VÀ THẤT BẠI cả 3: frame giữa beat (1.7s/3.1s/4.5s) vẫn exploded — sticker bay khỏi thân, thân đen biến mất.
- Nguyên nhân gốc: SVG 2D không có depth buffer; sort polygon theo centroid không đủ. ĐỪNG patch painter SVG nữa. Thay renderer bằng Three.js (WebGL depth buffer thật) ngay trong cùng composition.
- Thông số bản cũ đạt và GIỮ NGUYÊN: 1280x720, 30fps, 240 frames, 8.0s. sha256 bản cũ 470c512e156cf02097c8d3ca76a3c9aa98d207e42bfbcb831a58dd51b15fa85c (1,540,243 bytes) — bản mới phải KHÁC.
- `npx hyperframes check` và `npx hyperframes render --quality looks` chạy được (đã verify exit 0 nhiều lần). Node v26.8.2, hyperframes ở /home/tpine/.local/bin/hyperframes.
- Three.js ^0.187.0 đã có trong node_modules ở repo root (node_modules/three/build/three.module.js). GSAP đã có ở videos-src/rubik-algo/assets/gsap.min.js.

## Phạm vi
- CHỈ sửa trong videos-src/rubik-algo/ (index.html + thêm file three nếu cần, vd copy three.module.js vào assets/) và ghi đè videos/sexy-move.mp4.
- KHÔNG sửa src/, shared/, src/cube3d/, curriculum.ts. KHÔNG sửa package.json của app.
- Không dùng mạng/CDN. Copy three vào assets/ của composition và import local (module script hoặc importmap). Đọc videos-src/rubik-algo/AGENTS.md trước khi sửa composition.
- Không tự chia việc cho agent khác. In tiến độ ngắn sau từng mốc: "M1 xong...", "M2 xong...".

## Đặc tả bắt buộc
1. GIỮ cấu trúc 8s/4 beat như hiện tại:
   - 0.0-1.0 intro: tiêu đề "Sexy Move" + công thức R U R' U' (R đỏ, U vàng), khối solved ở giữa, khoảng trống >=16px giữa dòng công thức và đỉnh khối.
   - 1.0-2.4 R: token lớn "R" đỏ góc dưới phải; caption "Xoay mặt phải — cột trước đi lên trên"
   - 2.4-3.8 U: token "U" vàng; caption "Xoay mặt trên — hàng trước đi sang trái"
   - 3.8-5.2 R': token "R'"; caption "Xoay mặt phải ngược lại — cột trước đi xuống dưới"
   - 5.2-6.6 U': token "U'"; caption "Xoay mặt trên ngược lại — hàng trước đi sang phải"
   - 6.6-8.0 finale: dấu ✓ xanh + chữ "Lặp 6 lần sẽ trở lại như ban đầu"
   Các section HTML/CSS/GSAP hiện có giữ lại tối đa; chỉ thay phần vẽ khối SVG bằng canvas Three.js.
2. Khối Three.js:
   - 26 cubie (bỏ tâm), mỗi cubie = BoxGeometry nhựa tối + sticker là PlaneGeometry (hoặc box mỏng) đặt sát mặt ngoài các mặt có sticker, màu WCA: U #FACC15, D #F8FAFC, F #16A34A, B #2563EB, R #DC2626, L #F97316.
   - Góc quay/quy ước trục PHẢI khớp shared/cubeEngine.ts (AXIS_CONVENTION) và cách src/cube3d/CubeSceneController.ts animate từng move. ĐỌC 2 file đó trước khi code, chép đúng convention (đặc biệt chiều R=+90 hay -90 quanh trục nào), không tự đoán dấu. Cũng đối chiếu videos-src/rubik-algo/cube-model.js và facelet-states.txt (5 trạng thái 54 mặt đã PASS ở phase trước) — trạng thái cuối sau R U R' U' phải khớp facelet-states.txt.
   - Camera cố định (không orbit, không chuyển động theo thời gian), thấy rõ 3 mặt U/F/R như bản cũ, nên dùng OrthographicCamera nếu dễ fit; ánh sáng ambient + directional.
   - Cubie trong lớp đang quay: gắn vào một pivot group, xoay pivot quanh trục layer đúng ±90° theo tiến độ eased của beat. Sticker của lớp quay có thể thêm viền vàng/emissive nhẹ để highlight, nhưng thân cubie phải là hộp đặc nhìn thấy rõ (đừng để thân đen chìm nền: nền khối dùng nhựa xám đậm vừa đủ + viền cạnh cubie rõ).
   - Pose là hàm thuần của t: poseAt(t) dựng lại từ cubies gốc + áp dụng các move đã xong trọn 90° + move đang chạy theo smoothstep. KHÔNG dùng Date.now/Math.random/đồng hồ nội bộ. GSAP timeline paused, onUpdate gọi renderThree(clock.t). Vẽ frame đầu drawThree(0) để tránh màn hình trắng.
3. Mũi tên chiều quay: vẽ 3D (TubeGeometry dọc cung tròn quanh trục layer + cone đầu mũi tên) HOẶC overlay 2D chiếu điểm 3D ra màn hình — cách nào cũng được, nhưng frame tĩnh phải đọc được: R cột trước đi LÊN, R' đi XUỐNG, U hàng trước sang TRÁI, U' sang PHẢI. Mũi tên chỉ hiện trong beat của nó, mờ dần ở đầu/cuối beat.
4. Rendering: thêm preserveDrawingBuffer nếu cần cho capture. Trước khi render full, chụp thử 1 frame (hyperframes snapshot hoặc render rồi trích frame 1.7s) để chắc canvas không trống/đen. Nếu Hyperframes không capture được WebGL (frame đen), dừng hướng đó và ghi nguyên văn lỗi vào báo cáo — không bịa kết quả.

## Các bước (ghi đĩa sau từng bước, bước nào xong báo mốc đó)
- M1: Đọc AGENTS.md trong videos-src/rubik-algo/, shared/cubeEngine.ts (AXIS_CONVENTION), src/cube3d/CubeSceneController.ts (animateMove), cube-model.js, facelet-states.txt. Chép three.module.js vào assets/ nếu dùng.
- M2: Trước khi sửa composition, chạy `npx hyperframes history begin --who opencode --label "Sexy Move three.js: thay renderer SVG"` trong videos-src/rubik-algo/; sau khi render + kiểm chứng xong chạy `npx hyperframes history end`. Thay block vẽ SVG trong index.html bằng Three.js (canvas nền trong suốt đặt giữa, trước các overlay text). Giữ nguyên các clip text/GSAP beat.
- M3: `cd videos-src/rubik-algo && npx hyperframes check` phải 0 errors. Trích JS nếu cần để `node --check`.
- M4: Render: `npx hyperframes render --quality looks --output ../../videos/sexy-move.mp4`. Gặp lỗi thì sửa trong phạm vi, tối đa 2 lần thử cùng một nguyên nhân; kẹt >180s không tiến triển thì DỪNG, ghi nguyên văn lỗi.
- M5: Tự kiểm chứng và in ra: ffprobe (width,height,r_frame_rate,nb_frames,duration,size), sha256sum mp4, trích frames vào thư mục MỚI bằng mktemp -d tại t=0.5,1.7,3.1,4.5,5.9,7.6 (ffmpeg -ss), liệt kê đường dẫn thư mục frames. Không dùng thư mục frames cũ của saq.
- M6: Báo cáo cuối gồm: có gì thay đổi (file nào), kết quả check/render (exit codes), bảng ffprobe, sha256 mới, đường dẫn thư mục frames tự trích, và xác nhận trạng thái cuối sau R U R' U' khớp facelet-states.txt bằng cách nào (so màu mặt sau cùng bằng mắt trên frame 7.6s hoặc bằng logic).

## Cấm
- Không patch lại painter SVG. Không sửa src/shared/curriculum. Không bịa số đo/thời gian. Không tuyên bố "đã sửa" nếu chưa render lại mp4 và chưa trích frame mới.
