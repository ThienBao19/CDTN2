"""Gộp 18 file FunctionalTest/**/*.xlsx và IntegrationTest.xlsx thành một file nộp bài.

Chạy lại sau mỗi lần sửa file lẻ:  py docs/tools/kiem-thu/gop-test-case.py
Kết quả: CDTN2-Test-Cases.xlsx ở thư mục gốc repo. File lẻ vẫn là bản gốc để sửa.
"""
import io
import sys
from copy import copy
from pathlib import Path

import openpyxl
from openpyxl.drawing.image import Image
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'CDTN2-Test-Cases.xlsx'
FT = ROOT / 'FunctionalTest'

# (nhóm, tên sheet, đường dẫn tương đối) theo thứ tự trong file gộp
SOURCES = [
    ('Người nhà', 'NN - Vào xem', 'Người Nhà/FT-NguoiNha-VaoXem.xlsx'),
    ('Người nhà', 'NN - Danh sách bệnh nhân', 'Người Nhà/FT-NguoiNha-XemDSBenhNhan.xlsx'),
    ('Người nhà', 'NN - Chi tiết ca', 'Người Nhà/FT-NguoiNha-XemChiTiet.xlsx'),
    ('Người nhà', 'NN - Thông báo', 'Người Nhà/FT-NguoiNha-ThongBao.xlsx'),
    ('Người nhà', 'NN - Cài đặt', 'Người Nhà/FT-NguoiNha-CaiDat.xlsx'),
    ('Nhân viên y tế', 'NV - Đăng nhập', 'Nhân Viên Y Tế/FT-NhanVien-DangNhap.xlsx'),
    ('Nhân viên y tế', 'NV - Danh sách ca', 'Nhân Viên Y Tế/FT-NhanVien-XemDSCa.xlsx'),
    ('Nhân viên y tế', 'NV - Tạo ca', 'Nhân Viên Y Tế/FT-NhanVien-TaoCa.xlsx'),
    ('Nhân viên y tế', 'NV - Sửa ca', 'Nhân Viên Y Tế/FT-NhanVien-SuaCa.xlsx'),
    ('Nhân viên y tế', 'NV - Đổi trạng thái', 'Nhân Viên Y Tế/FT-NhanVien-CapNhatTrangThai.xlsx'),
    ('Nhân viên y tế', 'NV - Hủy ca', 'Nhân Viên Y Tế/FT-NhanVien-HuyCa.xlsx'),
    ('Nhân viên y tế', 'NV - Đăng ký người nhà', 'Nhân Viên Y Tế/FT-NhanVien-DangKyNguoiNha.xlsx'),
    ('Nhân viên y tế', 'NV - Gỡ quyền người nhà', 'Nhân Viên Y Tế/FT-NhanVien-GoQuyenNguoiNha.xlsx'),
    ('Nhân viên y tế', 'NV - Hết phiên và đăng xuất', 'Nhân Viên Y Tế/FT-NhanVien-DangXuatHetPhien.xlsx'),
    ('Quản trị viên', 'QT - Đăng nhập', 'Quản Trị Viên/FT-QuanTri-DangNhap.xlsx'),
    ('Quản trị viên', 'QT - Quản lý tài khoản', 'Quản Trị Viên/FT-QuanTri-QuanLyTaiKhoan.xlsx'),
    ('Quản trị viên', 'QT - Nhật ký truy cập', 'Quản Trị Viên/FT-QuanTri-NhatKyTruyCap.xlsx'),
    ('Quản trị viên', 'QT - Khóa tài khoản', 'Quản Trị Viên/FT-QuanTri-KhoaTaiKhoan.xlsx'),
    ('Quản trị viên', 'QT - Quản lý phòng', 'Quản Trị Viên/FT-QuanTri-QuanLyPhong.xlsx'),
    ('Quản trị viên', 'QT - Trạng thái thông báo', 'Quản Trị Viên/FT-QuanTri-TrangThaiThongBao.xlsx'),
    ('Tích hợp', 'Integration Test Cases', '../IntegrationTest.xlsx'),
]

THIN = Side(style='thin', color='999999')
BOX = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
HEAD_FILL = PatternFill('solid', fgColor='166534')
GROUP_FILL = PatternFill('solid', fgColor='DCFCE7')


def copy_cell(src, dst):
    dst.value = src.value
    if src.has_style:
        dst.font = copy(src.font)
        dst.border = copy(src.border)
        dst.fill = copy(src.fill)
        dst.number_format = src.number_format
        dst.protection = copy(src.protection)
        dst.alignment = copy(src.alignment)
    if src.hyperlink:
        dst.hyperlink = copy(src.hyperlink)


def copy_block(src_ws, dst_ws, offset, first=1, last=None):
    """Chép hàng first..last của src_ws xuống dst_ws, lệch offset hàng; giữ ô gộp và chiều cao."""
    last = last or src_ws.max_row
    for row in src_ws.iter_rows(min_row=first, max_row=last):
        for c in row:
            if type(c).__name__ == 'MergedCell':
                continue
            copy_cell(c, dst_ws.cell(row=c.row + offset, column=c.column))
    for r in range(first, last + 1):
        h = src_ws.row_dimensions[r].height
        if h:
            dst_ws.row_dimensions[r + offset].height = h
    for rng in src_ws.merged_cells.ranges:
        if rng.min_row >= first and rng.max_row <= last:
            dst_ws.merge_cells(start_row=rng.min_row + offset, start_column=rng.min_col,
                               end_row=rng.max_row + offset, end_column=rng.max_col)
    return offset + last


def copy_widths(src_ws, dst_ws):
    for key, dim in src_ws.column_dimensions.items():
        if dim.width:
            dst_ws.column_dimensions[key].width = dim.width


def copy_images(src_ws, dst_ws, offset):
    """Chép ảnh, trả về hàng cuối cùng ảnh chiếm (ước 20 px/hàng) để khối sau không đè lên."""
    bottom = 0
    for img in src_ws._images:
        new = Image(io.BytesIO(img._data()))
        new.width, new.height = img.width, img.height
        frm = img.anchor._from
        new.anchor = f'{get_column_letter(frm.col + 1)}{frm.row + 1 + offset}'
        dst_ws.add_image(new)
        bottom = max(bottom, frm.row + 1 + offset + int(img.height // 20) + 1)
    return bottom


def stack(dst_ws, books, sheet, title_fn):
    """Xếp sheet cùng tên của mọi file nguồn chồng lên nhau, có dòng tiêu đề từng chức năng."""
    row = 0
    starts = {}
    for name, wb in books:
        if sheet not in wb.sheetnames:
            continue
        src = wb[sheet]
        if row == 0:
            copy_widths(src, dst_ws)
        row += 1
        head = dst_ws.cell(row=row, column=1, value=title_fn(name))
        head.font = Font(bold=True, size=13, color='FFFFFF')
        head.fill = HEAD_FILL
        dst_ws.merge_cells(start_row=row, start_column=1, end_row=row, end_column=max(src.max_column, 5))
        dst_ws.row_dimensions[row].height = 22
        starts[name] = row
        end = copy_block(src, dst_ws, row)
        row = max(end, copy_images(src, dst_ws, row)) + 2
    return starts


def add_validations(ws, starts_rows):
    """Danh sách chọn Test Type / Importance / Status như file mẫu, trỏ sang sheet Danh mục."""
    lists = {'E': "'Danh mục'!$G$3:$G$6", 'F': "'Danh mục'!$A$3:$A$5", 'G': "'Danh mục'!$D$3:$D$6"}
    for col, formula in lists.items():
        dv = DataValidation(type='list', formula1=formula, allow_blank=True)
        ws.add_data_validation(dv)
        for r in starts_rows:
            dv.add(f'{col}{r}')


def tr_rows(ws):
    """Các hàng dữ liệu Test Requirement (cột B bắt đầu bằng TR_)."""
    return [c.row for c in ws['B'] if isinstance(c.value, str) and c.value.startswith('TR_')]


def history(dst_ws, books):
    heads = ['Chức năng', 'Mã', 'Nội dung từ bộ mẫu', 'Tham chiếu ảnh cũ (nếu có)']
    widths = [28, 24, 98, 55]
    for i, (h, w) in enumerate(zip(heads, widths), start=1):
        c = dst_ws.cell(row=1, column=i, value=h)
        c.font = Font(bold=True, color='FFFFFF')
        c.fill = HEAD_FILL
        c.border = BOX
        dst_ws.column_dimensions[get_column_letter(i)].width = w
    r = 2
    for name, wb in books:
        src = wb['Kết quả đợt trước']
        for row in src.iter_rows(min_row=2, values_only=True):
            if not any(row):
                continue
            for i, v in enumerate((name, *row[:3]), start=1):
                c = dst_ws.cell(row=r, column=i, value=v)
                c.alignment = Alignment(wrap_text=True, vertical='top')
                c.border = BOX
            r += 1
    dst_ws.freeze_panes = 'A2'


def contents(ws, rows):
    ws.column_dimensions['A'].width = 6
    for col, w in zip('BCDEFGHIJ', [16, 30, 34, 46, 9, 9, 11, 11, 9]):
        ws.column_dimensions[col].width = w
    ws['A1'] = 'CDTN2 • GUI, FUNCTIONAL & INTEGRATION TEST CASES'
    ws['A1'].font = Font(bold=True, size=16, color='166534')
    ws['A2'] = ('Hệ thống theo dõi tình trạng bệnh nhân phẫu thuật – Bệnh Viện Đồng Nai. '
                'Gộp từ các file FunctionalTest/**/*.xlsx và IntegrationTest.xlsx; nhấn tên chức năng để mở bảng.')
    ws['A2'].alignment = Alignment(wrap_text=True, vertical='top')
    ws.merge_cells('A2:J2')
    ws.row_dimensions[2].height = 32
    heads = ['STT', 'Nhóm', 'Chức năng (sheet)', 'Module', 'File nguồn', 'Số TC', 'Đạt', 'Không đạt', 'Chưa test', 'Khác']
    for i, h in enumerate(heads, start=1):
        c = ws.cell(row=4, column=i, value=h)
        c.font = Font(bold=True, color='FFFFFF')
        c.fill = HEAD_FILL
        c.border = BOX
        c.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
    r = 5
    for i, (group, sheet, module, src) in enumerate(rows, start=1):
        ref = f"'{sheet}'!"
        vals = [i, group, sheet, module, src,
                f'=COUNTIF({ref}$C:$C,"TC_*")',
                f'=COUNTIF({ref}$J:$J,"Đạt*")',
                f'=COUNTIF({ref}$J:$J,"Không đạt*")',
                f'=COUNTIF({ref}$J:$J,"Chưa test*")',
                f'=F{r}-G{r}-H{r}-I{r}']
        for col, v in enumerate(vals, start=1):
            c = ws.cell(row=r, column=col, value=v)
            c.border = BOX
            c.alignment = Alignment(vertical='center', wrap_text=col in (3, 4, 5))
        link = ws.cell(row=r, column=3)
        link.hyperlink = f"#{ref}A1"
        link.font = Font(color='0563C1', underline='single')
        r += 1
    ws.cell(row=r, column=3, value='Tổng cộng').font = Font(bold=True)
    for col in 'FGHIJ':
        c = ws[f'{col}{r}']
        c.value = f'=SUM({col}5:{col}{r - 1})'
        c.font = Font(bold=True)
    for col in range(1, 11):
        ws.cell(row=r, column=col).fill = GROUP_FILL
        ws.cell(row=r, column=col).border = BOX
    ws.cell(row=r + 2, column=1, value='Sheet dùng chung:').font = Font(bold=True)
    for k, name in enumerate(['Test Requirements', 'GUI', 'Kết quả đợt trước', 'Danh mục']):
        c = ws.cell(row=r + 3 + k, column=3, value=name)
        c.hyperlink = f"#'{name}'!A1"
        c.font = Font(color='0563C1', underline='single')
    ws.freeze_panes = 'A5'


def module_name(wb):
    ws = wb['Test Requirements']
    return ws['F2'].value or ws['C2'].value or ''


def main():
    found = {p.resolve() for p in FT.rglob('*.xlsx') if not p.name.startswith('~$')}
    listed = {(FT / rel).resolve() for _, _, rel in SOURCES}
    missing = found - listed - {(ROOT / 'IntegrationTest.xlsx').resolve()}
    if missing:
        sys.exit(f'Chưa khai báo trong SOURCES: {sorted(str(m) for m in missing)}')

    books = [(sheet, openpyxl.load_workbook(FT / rel)) for _, sheet, rel in SOURCES]
    out = openpyxl.Workbook()
    out.remove(out.active)

    cover_src = dict(books)['Integration Test Cases']['Cover Page']
    cover = out.create_sheet('Cover Page')
    copy_widths(cover_src, cover)
    copy_block(cover_src, cover, 0)
    cover['B2'] = 'GUI, FUNCTIONAL & INTEGRATION TEST CASES'
    # Dồn hai dòng lịch sử 25/11 và 05/12 lên, thêm dòng gộp file ở cuối bảng
    for r in (9, 10):
        for col in 'BCDE':
            cover[f'{col}{r}'] = cover[f'{col}{r + 1}'].value
    for col, v in zip('BCDE', ['3.0', '07/12/2026', 'ThienBao19',
                               'Gộp các file FunctionalTest và IntegrationTest thành một file để nộp bài.']):
        cover[f'{col}11'] = v

    toc = out.create_sheet('Mục lục')
    rows = []
    for (group, sheet, rel), (_, wb) in zip(SOURCES, books):
        tc_name = 'Integration Test Cases' if group == 'Tích hợp' else 'Test Cases'
        src = wb[tc_name]
        ws = out.create_sheet(sheet)
        copy_widths(src, ws)
        copy_block(src, ws, 0)
        ws.freeze_panes = 'A4' if group != 'Tích hợp' else 'A3'
        is_it = group == 'Tích hợp'
        module = 'Tích hợp giữa các chức năng' if is_it else module_name(wb)
        src_path = 'IntegrationTest.xlsx' if is_it else f'FunctionalTest/{rel}'
        rows.append((group, sheet, module, src_path))
    contents(toc, rows)

    tr = out.create_sheet('Test Requirements')
    stack(tr, books, 'Test Requirements', lambda n: f'Test Requirements – {n}')
    add_validations(tr, tr_rows(tr))
    gui = out.create_sheet('GUI')
    stack(gui, books, 'GUI', lambda n: f'GUI – {n}')
    history(out.create_sheet('Kết quả đợt trước'), books)
    cat = out.create_sheet('Danh mục')
    copy_block(books[0][1]['Sheet2'], cat, 0)

    for ws in out.worksheets:
        ws.page_setup.orientation = 'landscape'
        ws.page_setup.paperSize = ws.PAPERSIZE_A4
        ws.sheet_properties.pageSetUpPr.fitToPage = True
        ws.page_setup.fitToWidth = 1
        ws.page_setup.fitToHeight = 0
    out.calculation.fullCalcOnLoad = True
    out.active = 1
    out.save(OUT)
    print(f'Đã tạo {OUT.relative_to(ROOT)}: {len(out.sheetnames)} sheet, {len(SOURCES)} bảng test case')


if __name__ == '__main__':
    main()
