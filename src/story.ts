// 막 사이 이야기 장면: 막의 마지막 스테이지(10, 20, 30)를 처음 깼을 때, 클리어 창 앞에 한 번.
// 화면 가득 그림(천천히 옆으로 흐른다)과 누가 말하는지 보이는 짧은 대사 몇 줄. 누르면 다음 줄.
// 대사는 texts.ko.json 의 story.act<n>.lines (이름|대사).
import { t, BASE } from './content/texts';
import { spriteUrl } from './sprites';

const WHO: Record<string, string> = {};
const whoOf = (name: string) => {
  if (!Object.keys(WHO).length) for (const id of ['romi', 'aida', 'finn']) WHO[t(`tutorial.who.${id}`)] = id;
  return WHO[name] ?? '';
};

export function storyLines(act: number) {
  const pre = `story.act${act}.lines.`;
  return Object.keys(BASE)
    .filter((k) => k.startsWith(pre))
    .map((k) => {
      const [name, ...rest] = t(k).split('|');
      return { name: name.trim(), line: rest.join('|').trim() };
    });
}

export function showStory(root: HTMLElement, chapter: number, done: () => void) {
  const act = chapter + 1;
  const lines = storyLines(act);
  const url = spriteUrl(`story-act${act}`);
  if (!url || !lines.length) return done();
  const box = document.createElement('div');
  box.id = 'story';
  box.innerHTML = `
    <div class="story-art" style="background-image:url(${url})"></div>
    <p class="story-title">${t(`story.act${act}.title`)}</p>
    <div class="story-say"><img class="story-face" alt=""><div><b class="story-who"></b><p class="story-line"></p></div></div>
    <small class="story-tap">${t('story.tap')}</small>`;
  const skip = document.createElement('button');
  skip.type = 'button';
  skip.className = 'story-skip';
  skip.textContent = t('story.skip');
  box.append(skip);
  root.append(box);
  let i = -1, finished = false;
  const say = box.querySelector<HTMLElement>('.story-say')!;
  const finish = () => {
    if (finished) return;
    finished = true;
    box.classList.add('out');
    window.setTimeout(() => box.remove(), 400);
    done();
  };
  const next = () => {
    i++;
    if (i >= lines.length) return finish();
    const { name, line } = lines[i];
    const id = whoOf(name);
    const face = box.querySelector<HTMLImageElement>('.story-face')!;
    face.src = id ? spriteUrl(`face-${id}`) : '';
    face.style.display = id ? '' : 'none';
    box.querySelector('.story-who')!.textContent = name;
    box.querySelector('.story-line')!.innerHTML = line;
    say.className = `story-say who-${id}`;
    say.style.animation = 'none';
    void say.offsetWidth;
    say.style.animation = '';
  };
  // 첫 줄은 그림을 잠깐 본 뒤에
  window.setTimeout(next, 700);
  box.addEventListener('click', (ev) => {
    if (ev.target === skip) return finish();
    if (i >= 0) next();
  });
}
