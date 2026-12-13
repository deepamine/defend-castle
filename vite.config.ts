import { defineConfig } from 'vite';
import { preloadTitle } from './scripts/preload-title.mjs';

// GitHub Pages 주소(https://deepamine.github.io/defend-castle/)에 맞춘 경로
export default defineConfig({
  base: '/defend-castle/',
  plugins: [preloadTitle()],
  // 게임(index.html), 글 편집기(edit.html), 글꼴 비교(art/fonts.html) 세 페이지
  build: { rollupOptions: { input: ['index.html', 'edit.html', 'art/fonts.html'] } },
});
