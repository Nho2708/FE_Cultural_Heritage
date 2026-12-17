import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Cổng 5174 cố định cho web học tập (web quản trị ở 5173). CORS của backend (Cors:AllowedOrigins) phải có
// http://localhost:5174 thì trình duyệt mới gọi được API.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  // Leaflet và plugin gom nhóm ghim chỉ được nạp khi mở trang có bản đồ, trình xem 3D chỉ được nạp khi mở mô hình; khai báo trước để Vite không tải lại trang giữa chừng.
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-router', 'leaflet', 'leaflet.markercluster', '@google/model-viewer', 'three', 'three/examples/jsm/controls/OrbitControls.js'],
  },
  server: { port: 5174, strictPort: true },
  preview: { port: 5174, strictPort: true },
});
