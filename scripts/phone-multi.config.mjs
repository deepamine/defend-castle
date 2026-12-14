// 휴대폰용 여러 파일 빌드 (한 파일이 6MB를 넘을 때). index.html 과 assets/ 를 상대 경로로 만든다.
// 어느 하위 경로에 올려도 동작한다 (base './'). 그림은 WebP 그대로 파일로 둔다.
// 만들기 (레포 폴더에서): npm run build:phone
// 나오는 곳: 레포 옆 폴더 ../defend-castle-phone/multi. 다른 곳에 만들려면 PHONE_OUT=경로 npm run build:phone
// 경로는 모두 이 파일 자리에서 계산하므로 어느 PC에서든 그대로 된다.
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { preloadTitle } from './preload-title.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = process.env.PHONE_OUT ? resolve(process.env.PHONE_OUT) : resolve(ROOT, '../defend-castle-phone/multi');

const noRemoteFonts = {
  name: 'no-remote-fonts',
  transformIndexHtml(html) {
    // 외부 글꼴 링크가 남아 있으면 지운다: 인터넷 없이도 열리게 (2026-12-15 부터 게임 글꼴은 모두 src/fonts 안에 있다)
    return html.replace(/<link rel="preconnect"[^>]*>\s*/g, '').replace(/<link href="https:\/\/fonts\.googleapis[^>]*>\s*/g, '');
  },
};
export default {
  root: ROOT,
  base: './',
  plugins: [noRemoteFonts, preloadTitle()],
  build: {
    outDir: OUT,
    emptyOutDir: true,
    assetsInlineLimit: 0,
    rollupOptions: { input: resolve(ROOT, 'index.html') },
  },
};
