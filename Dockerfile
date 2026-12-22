# ARPG Survivor chạy bằng nginx: game chỉ là file tĩnh (HTML, CSS, JS, JSON), không cần build.
FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf

# Đúng các thư mục mà workflow GitHub Pages cũng đưa lên
COPY index.html /usr/share/nginx/html/
COPY css /usr/share/nginx/html/css
COPY src /usr/share/nginx/html/src
COPY data /usr/share/nginx/html/data

EXPOSE 80
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://localhost/ >/dev/null || exit 1
