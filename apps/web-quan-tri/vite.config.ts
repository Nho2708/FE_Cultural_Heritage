import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Cổng 5173 cố định cho web quản trị: CORS của backend (Cors:AllowedOrigins) và liên kết đặt mật khẩu trong thư
// (App:FrontendBaseUrl) đều trỏ về http://localhost:5173. Web học tập chạy ở cổng 5174.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  // Trình xem 3D chỉ được nạp khi mở mô hình; khai báo trước để Vite không tải lại trang giữa chừng (mất biểu mẫu đang nhập).
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-router', '@google/model-viewer', 'three', 'three/examples/jsm/controls/OrbitControls.js'],
  },
  server: { port: 5173, strictPort: true },
  preview: { port: 5173, strictPort: true },
});
