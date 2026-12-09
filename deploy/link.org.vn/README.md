# Triển khai Link.org.vn (VPS + Docker)

Bản này là PeakURL đã Việt hoá: giao diện mặc định tiếng Việt (`vi_VN`), tên hiển thị
**Link.org.vn**, định dạng giờ 24h, múi giờ `Asia/Ho_Chi_Minh`. Người quản trị vẫn đổi
được ngôn ngữ khác trong **Cài đặt → Chung**.

## 1. Chuẩn bị

- VPS Linux (Ubuntu 24.04 khuyến nghị), tối thiểu 2 vCPU / 2 GB RAM / 20 GB đĩa.
- Cài Docker Engine và Docker Compose plugin.
- Mở cổng 80 và 443 trên tường lửa.
- Trỏ DNS tại nhà đăng ký tên miền `.vn`:
    - `link.org.vn` → bản ghi **A** tới IP của VPS
    - `www.link.org.vn` → bản ghi **A** (hoặc CNAME tới `link.org.vn`)

Caddy sẽ tự xin và gia hạn chứng chỉ SSL Let's Encrypt khi DNS đã trỏ đúng.

## 2. Cài đặt

```sh
git clone <repo-cua-ban> linkorgvn
cd linkorgvn/deploy/link.org.vn
cp .env.example .env
nano .env            # đặt mật khẩu mạnh cho DB và Redis, email nhận thông báo SSL
docker compose up -d --build
```

Mở `https://link.org.vn`, trình cài đặt hiện bằng tiếng Việt:

1. **Cơ sở dữ liệu**: máy chủ `db`, cổng `3306`, tên/tài khoản/mật khẩu như trong `.env`.
2. **Quản trị viên**: tiêu đề trang `Link.org.vn`, ngôn ngữ `Tiếng Việt`, múi giờ
   `Asia/Ho_Chi_Minh`, tạo tài khoản quản trị.

`config.php` được lưu trong volume `app_data`, tệp tải lên trong `app_uploads`, nên build lại
image không mất cấu hình.

## 3. Cập nhật

Không dùng nút **Cập nhật một chạm** trong bảng điều khiển: nó tải bản PeakURL gốc và sẽ ghi
đè phần Việt hoá. Cập nhật bằng cách kéo mã mới về rồi build lại:

```sh
git pull
docker compose up -d --build
```

## 4. Sao lưu

```sh
docker compose exec db sh -c 'mariadb-dump -u root -p"$MARIADB_ROOT_PASSWORD" "$MARIADB_DATABASE"' > backup-$(date +%F).sql
docker run --rm -v linkorgvn_app_data:/d -v linkorgvn_app_uploads:/u -v "$PWD":/b alpine \
  tar czf /b/files-$(date +%F).tar.gz /d /u
```

## 5. Ghi chú pháp lý

- Mã nguồn gốc PeakURL theo giấy phép MIT (phần máy chủ có tệp GPL-3.0). Giữ nguyên
  `LICENSE`, `CREDITS.txt` và dòng "Powered by PeakURL".
- Dịch vụ rút gọn liên kết công khai tại Việt Nam nên có trang điều khoản sử dụng, chính sách
  bảo vệ dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP) và cơ chế tiếp nhận báo cáo liên kết độc
  hại. Tên miền `.org.vn` cần hồ sơ đăng ký của tổ chức tại VNNIC.
