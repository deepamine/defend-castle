import { defineConfig } from 'vite';

// GitHub Pages 주소(https://deepamine.github.io/defend-castle/)에 맞춘 경로
export default defineConfig({
  base: '/defend-castle/',
  // 게임(index.html)과 글 편집기(edit.html) 두 페이지
  build: { rollupOptions: { input: ['index.html', 'edit.html'] } },
});
