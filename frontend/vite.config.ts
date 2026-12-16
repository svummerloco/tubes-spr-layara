import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Request /api/* diteruskan ke FastAPI, jadi frontend tidak perlu tahu URL backend.
    // 127.0.0.1 (bukan localhost): uvicorn hanya mendengarkan IPv4, sedangkan Node mencoba ::1 dulu.
    proxy: { "/api": "http://127.0.0.1:8000" },
  },
});
