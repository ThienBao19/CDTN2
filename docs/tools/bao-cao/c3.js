const { chapterTitle, h2, p, bullets, tbl } = require('./lib');
const MEMBERS = require('./members');

// Cùng thứ tự với members.js
const ROLES = [
  ['Nhóm trưởng', 'Backend/API, CSDL, kiểm thử tự động, triển khai Docker, logo và tên ứng dụng, tài liệu, điều phối'],
  ['Thành viên', 'Giao diện nhân viên y tế (desktop/mobile); thống kê quản trị (API, trang thống kê, xuất CSV)'],
  ['Thành viên', 'Giao diện người nhà (desktop/mobile), trang chủ'],
  ['Thành viên', 'Giao diện quản trị và đăng nhập; thời gian dự kiến từng giai đoạn và thông báo quá giờ'],
];

module.exports = () => [
  chapterTitle('Kế hoạch dự án'),
  h2('3.1. Mô hình quản lý'),
  p('Nhóm áp dụng Scrum rút gọn: product backlog gồm các user story gắn mã yêu cầu (FR/NFR), mỗi sprint chọn một nhóm story có thể giao trọn vẹn, cuối sprint chạy lại toàn bộ kiểm thử tự động, cập nhật kết quả vào file Excel và nhật ký thực hiện đề tài. Mã nguồn quản lý trên GitHub, mỗi thay đổi đi qua một nhánh riêng (đặt tên theo người làm và ngày) và một pull request vào main.'),
  ...bullets([
    '**Product backlog và kế hoạch sprint:** docs/quan-ly/Quan-ly-du-an.xlsx (18 hạng mục, có story point, tiêu chí chấp nhận, test case liên quan).',
    '**Nhật ký thực hiện đề tài:** sheet “Nhật ký buổi học” (10 buổi) và “Nhật ký công việc” (từng việc kèm mã commit).',
    '**Kết quả kiểm thử và Bug log:** docs/kiem-thu/Ket-qua-kiem-thu.xlsx.',
    '**Mã nguồn:** https://github.com/ThienBao19/CDTN2',
  ]),
  h2('3.2. Kế hoạch sprint'),
  ...tbl('Các sprint và kết quả', ['Sprint', 'Buổi', 'Mục tiêu', 'Kết quả chính'], [
    ['Sprint 0', '1–5', 'Khởi tạo dự án, thiết kế CSDL/API, môi trường phát triển', 'Monorepo, schema 11 bảng, Docker PostgreSQL, seed'],
    ['Sprint 1', '6', 'Luồng cốt lõi: xác thực, ca mổ, trạng thái, liên kết người nhà', '25 unit + 30 e2e test, chạy được luồng người nhà trên trình duyệt'],
    ['Sprint 2', '7 (giữa kỳ 2)', 'Thông báo, cập nhật thời gian thực, trang quản trị', 'SSE realtime 113 ms, FCM, nhật ký truy cập'],
    ['Sprint 3', '8–9', 'Kiểm thử, sửa lỗi, thử tải, triển khai Docker, sao lưu', '12 lỗi đã sửa, 500 người nhà 0 lỗi, Docker + nginx'],
    ['Sprint 4', '9–10', 'Minh chứng, báo cáo, slide; đổi cách người nhà vào xem', '19 kịch bản giao diện tự động, ảnh minh chứng, báo cáo; người nhà vào xem không cần tài khoản'],
    ['Sprint 5', '08/11–05/12', 'Giao diện desktop/mobile, thống kê, thời gian dự kiến, nhận diện thương hiệu, kiểm thử lại', 'Giao diện mới cho cả 3 vai trò; trang thống kê; thông báo quá giờ; tên và logo Bệnh Viện Đồng Nai; kiểm thử lại 25/11, sửa BUG-19 ngày 05/12'],
  ], [1.2, 1.3, 4, 4]),
  h2('3.3. Phân công'),
  ...tbl('Phân công nhóm', ['Thành viên', 'MSSV', 'Vai trò', 'Phụ trách chính'], MEMBERS.map(([name, id], i) => [name, id, ...ROLES[i]]), [2.6, 2, 1.6, 4.4]),
  h2('3.4. Rủi ro và hướng xử lý'),
  ...tbl('Rủi ro chính', ['Rủi ro', 'Mức độ', 'Hướng xử lý đã áp dụng'], [
    ['Lộ thông tin bệnh nhân', 'Cao', 'Phân quyền ở máy chủ cho mọi API, chỉ người nhà được nhân viên đăng ký mới vào xem, khóa khi nhập sai nhiều lần, ẩn bớt tên, nhật ký truy cập'],
    ['Nhân viên cập nhật sai trạng thái', 'Cao', 'Nút lớn một chạm, bước xác nhận, chỉ cho bước kế tiếp; điều chỉnh phải có lý do và được đánh dấu'],
    ['Thông báo đến chậm hoặc mất', 'Trung bình', 'Kết hợp SSE (màn hình đang mở), push FCM có thử lại, danh sách thông báo xem lại khi có mạng'],
    ['Người nhà không quen dùng ứng dụng', 'Trung bình', 'Không cần tạo tài khoản hay nhớ mật khẩu: chỉ nhập số điện thoại, họ tên, tên bệnh nhân (gõ không dấu cũng được); chữ lớn'],
    ['Phạm vi đồ án quá rộng', 'Trung bình', 'Bám danh sách MVP, phần còn lại đưa vào hướng mở rộng'],
  ], [3, 1.4, 5.6]),
];
