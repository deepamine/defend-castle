// 빌드한 index.html 머리에 제목 그림 미리 받기 링크를 넣는다.
// 제목 그림은 JS가 실행된 뒤에야 요청되므로, 이 링크가 있으면 JS와 같이 받기 시작해 첫 화면이 빨리 뜬다.
// vite.config.ts 와 휴대폰용 multi 빌드 설정이 같이 쓴다.
export function preloadTitle() {
  let base = '/';
  return {
    name: 'preload-title',
    apply: 'build',
    configResolved(c) {
      base = c.base;
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.bundle || !html.includes('id="game"')) return html;
        const f = Object.keys(ctx.bundle).find((k) => /screen-title-[\w-]+\.webp$/.test(k));
        if (!f) return html;
        return html.replace('</title>', `</title>\n    <link rel="preload" as="image" href="${base}${f}" fetchpriority="high" />`);
      },
    },
  };
}
