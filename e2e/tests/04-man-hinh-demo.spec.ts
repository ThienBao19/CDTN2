import { expect, test } from '@playwright/test';
import { ADMIN, DEMO_FAMILY, evidence, familyEnter, login, mobilePage, STAFF } from './helpers';

// Ảnh các màn hình chính với dữ liệu demo, dùng cho báo cáo và slide
test.describe.serial('Màn hình demo cho báo cáo', () => {
  test('trang chủ và danh sách ca của nhân viên', async ({ page }) => {
    await page.goto('/');
    await evidence(page, 'demo-01-trang-chu');
    await login(page, STAFF);
    const demoRow = page.getByText('DEMO-001').filter({ visible: true }).first();
    // Dữ liệu demo được seed theo ngày chạy seed-demo; sang ngày khác thì bỏ lọc ngày để vẫn thấy ca demo.
    await page.getByRole('row').first().waitFor();
    if (!(await demoRow.isVisible())) await page.getByLabel('Ngày').fill('');
    await expect(demoRow).toBeVisible();
    await evidence(page, 'demo-02-nhan-vien-danh-sach-ca');
    await page.getByRole('row', { name: /DEMO-002/ }).getByRole('link', { name: /Chi tiết/ }).click();
    await expect(page.getByText('Lịch sử trạng thái')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Thời gian dự kiến' })).toBeVisible();
    await evidence(page, 'demo-03-nhan-vien-chi-tiet-ca');
  });

  test('trang thống kê của quản trị viên', async ({ page }) => {
    await login(page, ADMIN);
    await page.goto('/admin/thong-ke');
    await expect(page.getByRole('heading', { name: 'Thời gian trung bình từng giai đoạn' })).toBeVisible();
    await evidence(page, 'demo-08-quan-tri-thong-ke');
  });

  test('ứng dụng người nhà trên điện thoại', async ({ browser }) => {
    const family = await mobilePage(browser);
    await familyEnter(family, DEMO_FAMILY);
    await expect(family.getByText('N. V. An')).toBeVisible();
    await evidence(family, 'demo-04-nguoi-nha-danh-sach');
    await family.getByText('N. V. An').click();
    await expect(family.getByText('Lịch sử trạng thái')).toBeVisible();
    await evidence(family, 'demo-05-nguoi-nha-chi-tiet');
    await family.goto('/thong-bao');
    await evidence(family, 'demo-06-nguoi-nha-thong-bao');
    await family.context().clearCookies();
    await family.goto('/nguoi-nha');
    await evidence(family, 'demo-07-nguoi-nha-vao-xem');
  });
});
