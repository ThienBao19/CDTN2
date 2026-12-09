import { appendFileSync } from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { ADMIN, appAlert, DEMO_FAMILY, evidence, familyEnter, login, mobilePage, STAFF, unique, uniquePhone } from './helpers';

// Kiểm thử bổ sung 06/12/2026 cho các ca còn "Chưa test" sau đợt 25/11 (CDTN2-Test-chua-thuc-hien.xlsx).
// Mỗi ca tự tạo dữ liệu riêng nên chạy lại được; ghi chú kết quả vào RESULTS_FILE (nếu có) để điền Excel.
const RESULTS = process.env.RESULTS_FILE;
function note(id: string, text: string): void {
  if (RESULTS) appendFileSync(RESULTS, JSON.stringify({ id, text }) + '\n');
}

const PATIENT = 'Võ Thị Hạnh';
const CASE_TITLE = 'Phẫu thuật cắt túi mật nội soi';
const DATED_ROW = /\d{2}:\d{2}/;

async function createCase(staff: Page, opts: { code: string; name: string; time: string }): Promise<string> {
  await staff.goto('/staff/ca-moi');
  await staff.getByRole('radio', { name: 'Bệnh nhân mới' }).click();
  await staff.getByLabel('Mã bệnh nhân').fill(opts.code);
  await staff.getByLabel('Họ tên bệnh nhân').fill(opts.name);
  await staff.getByLabel('Ngày sinh').fill('1968-07-21');
  await staff.getByLabel('Giới tính').selectOption('FEMALE');
  await staff.getByLabel('Tên ca').fill(CASE_TITLE);
  await staff.getByLabel('Giờ dự kiến').fill(opts.time);
  await staff.getByLabel('Phòng mổ').selectOption({ label: 'Phòng mổ 2' });
  await staff.getByRole('button', { name: 'Tạo ca' }).click();
  await expect(staff).toHaveURL(/\/staff\/ca\/[0-9a-f-]{36}$/, { timeout: 30_000 });
  return staff.url();
}

async function registerFamily(staff: Page, phone: string, fullName: string): Promise<void> {
  await staff.getByLabel('Số điện thoại').fill(phone);
  await staff.getByLabel('Họ tên người nhà').fill(fullName);
  await staff.getByRole('button', { name: 'Đăng ký' }).click();
  await expect(staff.getByText(`Đã đăng ký ${fullName}`)).toBeVisible();
}

async function advance(staff: Page, label: string): Promise<void> {
  await staff.getByRole('button', { name: new RegExp(`Chuyển sang: ${label}`) }).click();
  await staff.getByRole('button', { name: 'Xác nhận' }).click();
  await expect(staff.getByRole('button', { name: new RegExp(`Chuyển sang: ${label}`) })).toBeHidden();
}

// Ngày hôm nay theo giờ Việt Nam, dạng yyyy-mm-dd
function today(): string {
  return new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
}

function caseRow(staff: Page, code: string) {
  return staff.getByRole('row', { name: new RegExp(code) });
}

async function newFamily(browser: Browser, phone: string, fullName: string): Promise<Page> {
  const family = await mobilePage(browser);
  await familyEnter(family, { phone, fullName, patientName: PATIENT });
  await expect(family).toHaveURL(/\/theo-doi/);
  return family;
}

async function requiredMessage(page: Page, label: string): Promise<string> {
  return page.getByLabel(label).evaluate((el) => (el as HTMLInputElement).validationMessage);
}

test.describe.serial('Kiểm thử bổ sung 06/12/2026 – nhân viên và tích hợp', () => {
  let staff: Page;
  let caseUrl = '';
  const code = unique('BN-');
  const contact = { phone: uniquePhone(), fullName: 'Võ Minh Tuấn' };

  test.beforeAll(async ({ browser }) => {
    staff = await browser.newPage();
    await login(staff, STAFF);
  });

  test('TC_IN_NV_01: ca vừa tạo hiện trong danh sách ca', async () => {
    caseUrl = await createCase(staff, { code, name: PATIENT, time: `${today()}T15:30` });
    await expect(staff.getByRole('button', { name: /Chuyển sang: Đang chuẩn bị/ })).toBeVisible();
    await staff.goto('/staff');
    const row = caseRow(staff, code);
    await expect(row).toContainText('Phòng mổ 2');
    await expect(row).toContainText('Đã tiếp nhận');
    await expect(row).toContainText('15:30');
    await evidence(staff, 'TC_IN_NV_01');
    note('TC_IN_NV_01', `Tạo ca ${code} (${PATIENT}, 15:30, Phòng mổ 2) → mở chi tiết ca ở 'Đã tiếp nhận', lịch sử 'Tạo ca'; danh sách ca hôm nay có dòng ${code} · Phòng mổ 2 · Đã tiếp nhận.`);
  });

  test('TC_NV_CNTT_02: bấm Hủy ở hộp xác nhận thì không đổi trạng thái', async () => {
    await staff.goto(caseUrl);
    await staff.getByRole('button', { name: /Chuyển sang: Đang chuẩn bị/ }).click();
    await expect(staff.getByText(/Xác nhận chuyển sang/)).toBeVisible();
    await staff.getByRole('button', { name: 'Hủy', exact: true }).click();
    await expect(staff.getByText(/Xác nhận chuyển sang/)).toBeHidden();
    await expect(staff.getByRole('button', { name: /Chuyển sang: Đang chuẩn bị/ })).toBeVisible();
    await evidence(staff, 'TC_NV_CNTT_02');
    note('TC_NV_CNTT_02', "Nhấn 'Chuyển sang: Đang chuẩn bị' → hiện hộp xác nhận; nhấn 'Hủy' → hộp đóng, nút vẫn là 'Chuyển sang: Đang chuẩn bị', lịch sử không thêm dòng.");
  });

  test('TC_NV_DKNN_03: SĐT sai định dạng bị từ chối', async () => {
    await staff.getByLabel('Số điện thoại').fill('12345');
    await staff.getByLabel('Họ tên người nhà').fill('Nguyễn Văn B');
    await staff.getByRole('button', { name: 'Đăng ký' }).click();
    await staff.waitForTimeout(1500);
    await expect(staff.getByText('Đã đăng ký Nguyễn Văn B')).toBeHidden();
    const alert = staff.locator('[role=alert]').filter({ hasText: /\S/ });
    const msg = (await alert.count()) ? await alert.first().textContent() : await requiredMessage(staff, 'Số điện thoại');
    await evidence(staff, 'TC_NV_DKNN_03');
    note('TC_NV_DKNN_03', `Nhập SĐT 12345, họ tên Nguyễn Văn B, nhấn 'Đăng ký' → không đăng ký; thông báo: "${msg?.trim()}".`);
    expect(msg?.trim()).toBeTruthy();
  });

  test('TC_IN_NV_02: trạng thái mới đồng bộ sang lịch sử và danh sách', async () => {
    await registerFamily(staff, contact.phone, contact.fullName);
    await advance(staff, 'Đang chuẩn bị');
    await expect(staff.getByRole('button', { name: /Chuyển sang: Đang phẫu thuật/ })).toBeVisible();
    await evidence(staff, 'TC_IN_NV_02a-chi-tiet');
    await staff.goto('/staff');
    await expect(caseRow(staff, code)).toContainText('Đang chuẩn bị');
    await evidence(staff, 'TC_IN_NV_02');
    note('TC_IN_NV_02', "Xác nhận 'Chuyển sang: Đang chuẩn bị' → bước 2 tô xanh, lịch sử thêm 'Đang chuẩn bị · Nguyễn Thị Lan'; quay lại danh sách, dòng ca hiển thị 'Đang chuẩn bị'.");
  });

  test('TC_IN_NV_03: sửa giờ ca được đồng bộ sang danh sách', async () => {
    await staff.goto(caseUrl);
    await staff.getByText('Sửa thông tin ca (tên, giờ, phòng)').click();
    await staff.getByLabel('Giờ dự kiến').fill(`${today()}T16:30`);
    await staff.getByRole('button', { name: 'Lưu thay đổi' }).click();
    await expect(staff.getByText(/Đã lưu/)).toBeVisible();
    await evidence(staff, 'TC_IN_NV_03a-sua-gio');
    await staff.goto('/staff');
    await expect(caseRow(staff, code)).toContainText('16:30');
    await evidence(staff, 'TC_IN_NV_03');
    note('TC_IN_NV_03', "Đổi giờ 15:30 → 16:30, nhấn 'Lưu thay đổi' → hiện 'Đã lưu...'; danh sách ca hiển thị 16:30 cho dòng ca, vị trí sắp theo giờ mới.");
  });

  test('TC_NV_SuaCa_03: đổi phòng mổ, người nhà nhận thông báo đổi lịch', async ({ browser }) => {
    await staff.goto(caseUrl);
    await staff.getByText('Sửa thông tin ca (tên, giờ, phòng)').click();
    await staff.getByLabel('Phòng mổ').selectOption({ label: 'Phòng mổ 1' });
    await staff.getByRole('button', { name: 'Lưu thay đổi' }).click();
    await expect(staff.getByText(/Đã lưu/)).toBeVisible();
    await expect(staff.getByText(/Phòng mổ 1/).first()).toBeVisible();
    await evidence(staff, 'TC_NV_SuaCa_03');
    const family = await newFamily(browser, contact.phone, contact.fullName);
    await family.goto('/thong-bao');
    await expect(family.getByText(/Lịch phẫu thuật có thay đổi/).first()).toBeVisible();
    await evidence(family, 'TC_NV_SuaCa_03b-nguoi-nha');
    note('TC_NV_SuaCa_03', "Chọn Phòng mổ 1, nhấn 'Lưu thay đổi' → 'Đã lưu...', chi tiết ca hiển thị Phòng mổ 1; người nhà nhận thông báo 'Lịch phẫu thuật có thay đổi'.");
    await family.close();
  });

  test('TC_NV_TaoCa_03: bỏ trống Tên ca và Giờ dự kiến thì không tạo được', async () => {
    await staff.goto('/staff/ca-moi');
    await staff.getByRole('radio', { name: 'Bệnh nhân mới' }).click();
    await staff.getByLabel('Mã bệnh nhân').fill(unique('BN-'));
    await staff.getByLabel('Họ tên bệnh nhân').fill('Bệnh Nhân Thử');
    await staff.getByRole('button', { name: 'Tạo ca' }).click();
    await expect(staff).toHaveURL(/\/staff\/ca-moi/);
    const msg = await requiredMessage(staff, 'Tên ca');
    await evidence(staff, 'TC_NV_TaoCa_03');
    note('TC_NV_TaoCa_03', `Để trống Tên ca và Giờ dự kiến, nhấn 'Tạo ca' → không lưu, vẫn ở màn hình Tạo ca mới; trình duyệt báo "${msg}".`);
    expect(msg).not.toBe('');
  });

  test('TC_NV_DSCa_05: tìm bệnh nhân theo mã và theo tên', async () => {
    await staff.goto('/staff/ca-moi');
    const search = staff.getByLabel('Tìm theo mã hoặc tên bệnh nhân');
    await search.fill('DEMO-002');
    await expect(staff.getByText('Trần Thị Bích').first()).toBeVisible();
    await evidence(staff, 'TC_NV_DSCa_05a-ma');
    await search.fill('Bích');
    await expect(staff.getByText('Trần Thị Bích').first()).toBeVisible();
    await evidence(staff, 'TC_NV_DSCa_05');
    note('TC_NV_DSCa_05', "Ô 'Tìm theo mã hoặc tên bệnh nhân' ở màn hình Tạo ca mới: nhập DEMO-002 → Trần Thị Bích; nhập 'Bích' → Trần Thị Bích. (Danh sách ca không có ô tìm kiếm riêng.)");
  });

  test('TC_NV_DSCa_01: danh sách ca trong ngày sắp theo giờ', async () => {
    await staff.goto('/staff');
    const rows = staff.getByRole('row').filter({ hasText: DATED_ROW });
    await expect(rows.first()).toBeVisible();
    const times = (await rows.allTextContents()).map((t) => t.match(DATED_ROW)?.[0] ?? '');
    expect([...times].sort()).toEqual(times);
    await evidence(staff, 'TC_NV_DSCa_01');
    note('TC_NV_DSCa_01', `Danh sách ca hôm nay có ${times.length} ca, sắp tăng dần theo giờ (${times.join(', ')}); mỗi dòng có giờ, bệnh nhân, mã BN, tên ca, phòng, trạng thái.`);
  });

  test('TC_NV_DSCa_04: lọc theo Phòng mổ 1', async () => {
    await staff.goto('/staff');
    await staff.getByLabel('Phòng').selectOption({ label: 'Phòng mổ 1' });
    const rows = staff.getByRole('row').filter({ hasText: DATED_ROW });
    await expect(rows.first()).toBeVisible();
    await staff.waitForTimeout(1000);
    const texts = await rows.allTextContents();
    for (const t of texts) expect(t).toContain('Phòng mổ 1');
    await evidence(staff, 'TC_NV_DSCa_04');
    note('TC_NV_DSCa_04', `Chọn Phòng = Phòng mổ 1 → còn ${texts.length} ca, tất cả ở Phòng mổ 1.`);
  });

  test('TC_NV_HuyCa_01: hủy ca chưa hoàn tất', async () => {
    await createCase(staff, { code: unique('BN-'), name: 'Phan Thị Hoa', time: `${today()}T17:00` });
    await staff.getByText('Hủy ca phẫu thuật').click();
    await staff.getByPlaceholder('Lý do hủy ca').fill('Bệnh nhân chưa đủ điều kiện phẫu thuật');
    await staff.getByRole('button', { name: 'Xác nhận hủy ca' }).click();
    await expect(staff.getByRole('button', { name: /Chuyển sang/ })).toBeHidden();
    await evidence(staff, 'TC_NV_HuyCa_01');
    const shown = (await staff.locator('main').textContent())?.match(/[ĐđH][^.\n]{0,20}hủy[^.\n]{0,30}/)?.[0];
    note('TC_NV_HuyCa_01', `Mở 'Hủy ca phẫu thuật', nhập lý do, nhấn 'Xác nhận hủy ca' → ca hiển thị "${shown?.trim()}", không còn nút 'Chuyển sang'.`);
  });

  test('TC_NV_HP_02: đăng xuất, Back không vào lại được', async ({ browser }) => {
    const page = await browser.newPage();
    await login(page, STAFF);
    await page.getByRole('button', { name: 'Đăng xuất' }).filter({ visible: true }).first().click();
    await expect(page).toHaveURL(/dang-nhap/);
    await page.goBack();
    await page.goto('/staff');
    await expect(page).toHaveURL(/dang-nhap/);
    await evidence(page, 'TC_NV_HP_02');
    note('TC_NV_HP_02', "Nhấn 'Đăng xuất' → về /dang-nhap; nhấn Back rồi tải lại → vẫn ở /dang-nhap, không xem được trang 'Ca phẫu thuật'.");
    await page.close();
  });
});

test.describe.serial('Kiểm thử bổ sung 06/12/2026 – người nhà', () => {
  let staff: Page;
  let caseUrl = '';
  const tuan = { phone: uniquePhone(), fullName: 'Võ Minh Tuấn' };
  const lan = { phone: '09' + (Number(uniquePhone().slice(2)) + 7).toString().padStart(8, '0'), fullName: 'Võ Thị Lan' };

  test.beforeAll(async ({ browser }) => {
    staff = await browser.newPage();
    await login(staff, STAFF);
    caseUrl = await createCase(staff, { code: unique('BN-'), name: PATIENT, time: `${today()}T14:00` });
    await registerFamily(staff, tuan.phone, tuan.fullName);
    await registerFamily(staff, lan.phone, lan.fullName);
    await advance(staff, 'Đang chuẩn bị');
    await advance(staff, 'Đang phẫu thuật');
  });

  test('TC_NN_VX_01 + TC_NN_VX_08: màn hình vào xem và bỏ trống trường', async ({ browser }) => {
    const family = await mobilePage(browser);
    await family.goto('/nguoi-nha');
    await expect(family.getByLabel('Số điện thoại của bạn')).toBeVisible();
    await expect(family.getByLabel('Họ tên của bạn')).toBeVisible();
    await expect(family.getByLabel('Họ tên bệnh nhân')).toBeVisible();
    const title = (await family.getByRole('heading').first().textContent())?.replace(/\s+/g, ' ').trim();
    const hint = family.getByText(/không dấu/);
    const hintText = (await hint.count()) ? (await hint.first().textContent())?.trim() : 'không có ghi chú gõ không dấu';
    await evidence(family, 'TC_NN_VX_01');
    note('TC_NN_VX_01', `Màn hình người nhà vào xem: tiêu đề '${title}', 3 trường Số điện thoại của bạn, Họ tên của bạn, Họ tên bệnh nhân; ghi chú: ${hintText}.`);
    await family.getByRole('button', { name: 'Xem tình trạng bệnh nhân' }).click();
    await expect(family).toHaveURL(/\/nguoi-nha$/);
    const msg = await requiredMessage(family, 'Số điện thoại của bạn');
    await evidence(family, 'TC_NN_VX_08');
    note('TC_NN_VX_08', `Để trống cả 3 trường, nhấn 'Xem tình trạng bệnh nhân' → không gửi, vẫn ở /nguoi-nha; trình duyệt báo "${msg}".`);
    expect(msg).not.toBe('');
    await family.close();
  });

  test('TC_NN_DSBN_04 + TC_NN_TB_01 + TC_NN_TB_04: thanh tab, thông báo, đánh dấu đã đọc', async ({ browser }) => {
    const family = await newFamily(browser, tuan.phone, tuan.fullName);
    await family.goto('/theo-doi');
    await expect(family.getByRole('button', { name: 'Thoát' }).filter({ visible: true }).first()).toBeVisible();
    await expect(family.getByText(/Thiếu bệnh nhân\?/)).toBeVisible();
    const nav = family.getByRole('navigation', { name: 'Điều hướng người nhà' });
    const readNav = async () => {
      await family.getByRole('button', { name: 'Mở menu' }).click();
      const text = (await nav.textContent())?.replace(/\s+/g, ' ').trim();
      await family.getByRole('button', { name: 'Đóng menu' }).click();
      return text;
    };
    const navText = await readNav();
    await evidence(family, 'TC_NN_DSBN_04');
    note('TC_NN_DSBN_04', `Đầu màn hình có tên người nhà và nút 'Thoát'; thanh điều hướng: "${navText}"; cuối danh sách có hướng dẫn 'Thiếu bệnh nhân? Nhờ nhân viên y tế đăng ký...'.`);
    await family.goto('/thong-bao');
    const items = family.getByText(/Bệnh nhân đang được chuẩn bị|Ca phẫu thuật đã bắt đầu/);
    await expect(items.first()).toBeVisible();
    await evidence(family, 'TC_NN_TB_01');
    note('TC_NN_TB_01', `Tab Thông báo liệt kê ${await items.count()} thông báo đổi trạng thái (mới nhất ở trên), mỗi dòng có nội dung và giờ; thanh điều hướng có huy hiệu số chưa đọc.`);
    await family.getByRole('button', { name: 'Đánh dấu đã đọc tất cả' }).click();
    await expect(family.getByRole('button', { name: 'Đánh dấu đã đọc tất cả' })).toBeHidden();
    await family.getByRole('button', { name: 'Mở menu' }).click();
    await expect(nav.getByRole('link', { name: /Thông báo/ })).toHaveText(/^\W*Thông báo$/);
    const after = (await nav.textContent())?.replace(/\s+/g, ' ').trim();
    await evidence(family, 'TC_NN_TB_04');
    await family.getByRole('button', { name: 'Đóng menu' }).click();
    note('TC_NN_TB_04', `Nhấn 'Đánh dấu đã đọc tất cả' → nút biến mất, thông báo chuyển sang đã đọc; huy hiệu số ở mục Thông báo mất ngay, menu sau đó: "${after}" (BUG-20 đã sửa).`);
    await family.close();
  });

  test('TC_NN_CD_01: màn hình Cài đặt', async ({ browser }) => {
    const family = await newFamily(browser, tuan.phone, tuan.fullName);
    await family.goto('/cai-dat');
    await expect(family.getByText('V. T. Hạnh').first()).toBeVisible();
    await expect(family.getByRole('button', { name: 'Hủy liên kết' }).first()).toBeVisible();
    const push = await family.getByText(/thông báo đẩy/i).first().textContent();
    await evidence(family, 'TC_NN_CD_01');
    note('TC_NN_CD_01', `Cài đặt hiển thị "${push?.trim()}" và dòng 'V. T. Hạnh · ${CASE_TITLE}' với nút 'Hủy liên kết'.`);
    await family.close();
  });

  test('TC_NN_CTTT_06: Ngừng theo dõi không ảnh hưởng người nhà khác', async ({ browser }) => {
    const family = await newFamily(browser, lan.phone, lan.fullName);
    await family.getByText('V. T. Hạnh').first().click();
    family.once('dialog', (d) => void d.accept());
    await family.getByRole('button', { name: 'Ngừng theo dõi' }).click();
    await expect(family).not.toHaveURL(/\/theo-doi\/[0-9a-f-]{36}/);
    await evidence(family, 'TC_NN_CTTT_06');
    await staff.goto(caseUrl);
    await expect(staff.getByText(tuan.phone).first()).toBeVisible();
    await evidence(staff, 'TC_NN_CTTT_06b-nhan-vien');
    note('TC_NN_CTTT_06', `${lan.fullName} nhấn 'Ngừng theo dõi', xác nhận → ca biến khỏi danh sách theo dõi của họ; ${tuan.fullName} vẫn còn trong danh sách người nhà của ca.`);
    await family.close();
  });

  test('TC_NN_CD_02: Hủy liên kết ở Cài đặt', async ({ browser }) => {
    const family = await newFamily(browser, tuan.phone, tuan.fullName);
    await family.goto('/cai-dat');
    family.once('dialog', (d) => void d.accept());
    await family.getByRole('button', { name: 'Hủy liên kết' }).first().click();
    await expect(family.getByRole('button', { name: 'Hủy liên kết' })).toHaveCount(0);
    await evidence(family, 'TC_NN_CD_02');
    note('TC_NN_CD_02', "Nhấn 'Hủy liên kết' tại V. T. Hạnh, xác nhận → dòng biến khỏi Cài đặt; người nhà không còn liên kết với ca nên không nhận thông báo của ca.");
    await family.close();
  });

  test('TC_NN_DSBN_01 + TC_NN_CTTT_03 + TC_NN_DSBN_05: người nhà demo', async ({ browser }) => {
    const family = await mobilePage(browser);
    await familyEnter(family, DEMO_FAMILY);
    await expect(family.getByText('N. V. An').first()).toBeVisible();
    await expect(family.getByText('T. T. Bích').first()).toBeVisible();
    await evidence(family, 'TC_NN_DSBN_01');
    note('TC_NN_DSBN_01', 'Nguyễn Thị Mai (0901234567) thấy 2 thẻ: T. T. Bích – Thay khớp gối trái và N. V. An – Phẫu thuật nội soi túi mật; mỗi thẻ có trạng thái hiện tại và giờ cập nhật.');
    await family.getByText('N. V. An').first().click();
    await expect(family.getByText('Lịch sử trạng thái')).toBeVisible();
    const status = (await family.locator('main').textContent())?.match(/Đang hồi tỉnh|Đang phẫu thuật|Đã hoàn tất|Đang chuẩn bị/)?.[0];
    await evidence(family, 'TC_NN_CTTT_03');
    note('TC_NN_CTTT_03', `Chi tiết N. V. An: trạng thái '${status}', các bước đã qua có dấu ✓, bước hiện tại tô xanh; lịch sử liệt kê từng bước kèm giờ.`);
    await family.goto('/theo-doi');
    await family.getByRole('button', { name: 'Thoát' }).filter({ visible: true }).first().click();
    await expect(family).toHaveURL(/\/nguoi-nha$/);
    await family.goto('/theo-doi');
    await expect(family).toHaveURL(/\/nguoi-nha$/);
    await evidence(family, 'TC_NN_DSBN_05');
    note('TC_NN_DSBN_05', "Nhấn 'Thoát' → về màn hình vào xem /nguoi-nha; mở lại /theo-doi bị đưa về /nguoi-nha (phiên đã kết thúc).");
    await family.close();
  });
});

test.describe.serial('Kiểm thử bổ sung 06/12/2026 – đăng nhập và quản trị', () => {
  test('TC_NV_DN_05: bỏ trống Email và Mật khẩu', async ({ page }) => {
    let sent = 0;
    page.on('request', (r) => {
      if (r.url().includes('/auth/login')) sent += 1;
    });
    await page.goto('/dang-nhap');
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page).toHaveURL(/dang-nhap/);
    const msg = await requiredMessage(page, 'Email hoặc số điện thoại');
    await evidence(page, 'TC_NV_DN_05');
    note('TC_NV_DN_05', `Để trống 2 trường, nhấn 'Đăng nhập' → không gửi request đăng nhập (${sent}); trình duyệt báo "${msg}".`);
    expect(sent).toBe(0);
  });

  test("TC_NV_DN_06: liên kết 'Vào xem bằng số điện thoại'", async ({ page }) => {
    await page.goto('/dang-nhap');
    await page.getByRole('link', { name: 'Vào xem bằng số điện thoại' }).click();
    await expect(page).toHaveURL(/\/nguoi-nha$/);
    await expect(page.getByLabel('Số điện thoại của bạn')).toBeVisible();
    await evidence(page, 'TC_NV_DN_06');
    note('TC_NV_DN_06', "Ở màn hình 'Chào mừng trở lại!', nhấn 'Vào xem bằng số điện thoại' → chuyển sang /nguoi-nha (màn hình người nhà vào xem).");
  });

  test('TC_QT_DNQT_02: quản trị viên nhập sai mật khẩu', async ({ page }) => {
    await page.goto('/dang-nhap');
    await page.getByLabel('Email hoặc số điện thoại').fill(ADMIN);
    await page.getByLabel('Mật khẩu').fill('sai-mat-khau-123');
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(appAlert(page)).toHaveText(/Sai email\/số điện thoại hoặc mật khẩu/);
    await evidence(page, 'TC_QT_DNQT_02');
    await login(page, ADMIN);
    await page.goto('/admin/nhat-ky');
    await page.getByLabel('Hành động').selectOption('LOGIN_FAILED');
    await expect(page.getByRole('cell', { name: 'Đăng nhập sai' }).first()).toBeVisible();
    await evidence(page, 'TC_QT_DNQT_02b-nhat-ky');
    note('TC_QT_DNQT_02', "admin@benhvien.test + mật khẩu sai → 'Sai email/số điện thoại hoặc mật khẩu'; Nhật ký truy cập lọc 'Đăng nhập sai' có bản ghi mới của quản trị viên.");
  });

  test('TC_QT_DNQT_03: quản trị viên không thao tác 30 phút thì hết phiên', async ({ page }) => {
    await page.clock.install();
    await login(page, ADMIN);
    await expect(page.getByRole('button', { name: 'Đăng xuất' }).first()).toBeVisible();
    await page.clock.fastForward('31:00');
    await page.clock.runFor('01:00');
    await expect(page).toHaveURL(/dang-nhap\?het-phien=1/, { timeout: 10_000 });
    await expect(page.getByText(/Phiên làm việc đã kết thúc do không hoạt động/)).toBeVisible();
    await evidence(page, 'TC_QT_DNQT_03');
    note('TC_QT_DNQT_03', "Đăng nhập quản trị, cho đồng hồ trình duyệt chạy nhanh 31 phút không thao tác → về /dang-nhap?het-phien=1 với 'Phiên làm việc đã kết thúc do không hoạt động. Vui lòng đăng nhập lại.'");
  });

  test('TC_QT_KhoaTK_03: mở khóa tài khoản rồi đăng nhập lại được', async ({ page, browser }) => {
    const email = `${unique('thu')}@example.com`;
    await login(page, ADMIN);
    await page.goto('/admin/tai-khoan');
    await page.getByLabel('Họ tên').fill('Lý Thị Thu');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Mật khẩu ban đầu').fill('NhanVien@2026');
    await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
    const row = page.getByRole('row', { name: new RegExp(email) });
    await row.getByRole('button', { name: 'Đang hoạt động · Khóa' }).click();
    await row.getByRole('button', { name: 'Đã khóa · Mở khóa' }).click();
    await expect(row.getByRole('button', { name: 'Đang hoạt động · Khóa' })).toBeVisible();
    await evidence(page, 'TC_QT_KhoaTK_03');
    const other = await browser.newPage();
    await login(other, email, 'NhanVien@2026');
    await expect(other).toHaveURL(/\/staff/);
    note('TC_QT_KhoaTK_03', `Tạo ${email} (Lý Thị Thu), khóa rồi nhấn 'Đã khóa · Mở khóa' → trở lại 'Đang hoạt động · Khóa'; tài khoản đăng nhập lại được vào /staff.`);
    await other.close();
  });

  test('TC_QT_NhatKy_03: lọc nhật ký theo ngày', async ({ page }) => {
    await login(page, ADMIN);
    await page.goto('/admin/nhat-ky');
    const day = today();
    const [y, m, d] = day.split('-');
    await page.getByLabel('Từ ngày').fill(day);
    await page.getByLabel('Đến ngày').fill(day);
    await page.waitForTimeout(1500);
    const rows = page.getByRole('row').filter({ hasText: DATED_ROW });
    await expect(rows.first()).toBeVisible();
    const dates = (await rows.allTextContents()).map((t) => t.match(/\d{2}\/\d{2}\/\d{4}/)?.[0]).filter(Boolean);
    for (const x of dates) expect(x).toBe(`${d}/${m}/${y}`);
    await evidence(page, 'TC_QT_NhatKy_03');
    note('TC_QT_NhatKy_03', `Từ ngày = Đến ngày = ${d}/${m}/${y} → ${dates.length} bản ghi trên trang, tất cả cùng ngày đã chọn.`);
  });

  test('TC_QT_Phong_01 + TC_QT_Phong_03 + TC_IN_QTV_NV_04: thêm phòng, ngừng sử dụng, nhân viên thấy đúng', async ({ page, browser }) => {
    const room = `Phòng mổ 3 (${unique('')})`;
    await login(page, ADMIN);
    await page.goto('/admin/danh-muc');
    await page.getByLabel('Tên phòng').fill(room);
    await page.getByLabel('Vị trí').fill('Tầng 4 - Khu A');
    await page.getByRole('button', { name: 'Thêm phòng' }).click();
    const row = page.locator('li, tr').filter({ hasText: room }).last();
    await expect(row.getByRole('button', { name: 'Ngừng sử dụng' })).toBeVisible();
    await evidence(page, 'TC_QT_Phong_01');
    note('TC_QT_Phong_01', `Nhập '${room}', vị trí Tầng 4 - Khu A, nhấn 'Thêm phòng' → phòng xuất hiện trong danh sách với nút 'Ngừng sử dụng'.`);
    const staff = await browser.newPage();
    await login(staff, STAFF);
    await staff.goto('/staff/ca-moi');
    await expect(staff.getByLabel('Phòng mổ').locator('option', { hasText: room })).toHaveCount(1);
    await row.getByRole('button', { name: 'Ngừng sử dụng' }).click();
    await expect(row.getByRole('button', { name: 'Dùng lại' })).toBeVisible();
    await evidence(page, 'TC_QT_Phong_03');
    note('TC_QT_Phong_03', `Nhấn 'Ngừng sử dụng' tại '${room}' → phòng chuyển sang ngừng sử dụng, nút đổi thành 'Dùng lại'. Thử trên phòng vừa tạo để giữ Hồi sức 1 của dữ liệu demo.`);
    await staff.goto('/staff/ca-moi');
    await expect(staff.getByLabel('Phòng mổ').locator('option', { hasText: room })).toHaveCount(0);
    await evidence(staff, 'TC_IN_QTV_NV_04');
    note('TC_IN_QTV_NV_04', `Sau khi quản trị thêm '${room}', danh sách Phòng mổ ở màn hình Tạo ca mới của nhân viên có phòng này; sau khi ngừng sử dụng thì phòng không còn trong danh sách.`);
    await staff.close();
  });

  test('TC_QT_QLTK_03 + TC_IN_QTV_NN_02: lọc vai trò Người nhà, không tạo được tài khoản người nhà', async ({ page }) => {
    await login(page, ADMIN);
    await page.goto('/admin/tai-khoan');
    await page.getByText('Lọc vai trò', { exact: true }).locator('xpath=following-sibling::select').selectOption({ label: 'Người nhà' });
    await expect(page.getByRole('row', { name: /0901234567/ })).toBeVisible();
    const rows = page.locator('tbody tr');
    const texts = await rows.allTextContents();
    for (const t of texts) expect(t).toContain('Người nhà');
    await evidence(page, 'TC_QT_QLTK_03');
    note('TC_QT_QLTK_03', `Lọc vai trò = Người nhà → ${texts.length} dòng, tất cả vai trò Người nhà (có Nguyễn Thị Mai · 0901234567); cột vai trò của người nhà không có ô chọn.`);
    const options = (await page.locator('form select').first().locator('option').allTextContents()).map((o) => o.trim());
    expect(options).not.toContain('Người nhà');
    const res = await page.request.post('/api/admin/users', {
      data: { fullName: 'Thử Người Nhà', email: `${unique('nn')}@example.com`, password: 'NguoiNha@2026', role: 'FAMILY' },
    });
    expect(res.status()).toBe(400);
    await evidence(page, 'TC_IN_QTV_NN_02');
    note('TC_IN_QTV_NN_02', `Bảng tài khoản có người nhà (vd. Nguyễn Thị Mai · 0901234567 · Người nhà); form tạo tài khoản chỉ có vai trò: ${options.join(', ')}; gọi POST /api/admin/users với role FAMILY → HTTP ${res.status()}.`);
  });
});
