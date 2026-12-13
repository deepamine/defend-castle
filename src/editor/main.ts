// 게임 글 편집기 (edit.html). 고친 글은 localStorage 에 두고, 게임은 ?texts=preview 로 열면 그 글을 쓴다.

import '../fonts/fonts.css';
import './editor.css';
import base from '../content/texts.ko.json';
import { BASE, OVERRIDE_KEY } from '../content/texts';
import { GROUPS, NOTES } from './where';

type Tree = { [k: string]: string | Tree };

const GITHUB_EDIT = 'https://github.com/deepamine/defend-castle/edit/main/src/content/texts.ko.json';
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

let over: Record<string, string> = {};
try {
  over = JSON.parse(localStorage.getItem(OVERRIDE_KEY) || '{}');
} catch {
  over = {};
}
// 이미 게임에 들어간 글과 같아진 것은 버린다
for (const k of Object.keys(over)) if (!(k in BASE) || over[k] === BASE[k]) delete over[k];

const value = (k: string) => over[k] ?? BASE[k];
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(' ');

function persist() {
  try {
    localStorage.setItem(OVERRIDE_KEY, JSON.stringify(over));
  } catch {
    status('이 브라우저에는 저장할 수 없습니다. JSON 복사로 옮겨 주세요.');
  }
  const n = Object.keys(over).length;
  $('status').textContent = n ? `고친 글 ${n}개 (아직 게임에는 안 들어감)` : '';
}

let statusTimer = 0;
function status(msg: string) {
  const el = $('status');
  el.textContent = msg;
  clearTimeout(statusTimer);
  statusTimer = window.setTimeout(persist, 2500);
}

// 원래 JSON 모양 그대로, 고친 글만 바꿔 넣는다
function fullJson() {
  const walk = (tree: Tree, pre: string): Tree =>
    Object.fromEntries(Object.entries(tree).map(([k, v]) => [k, typeof v === 'string' ? value(pre + k) : walk(v, `${pre}${k}.`)]));
  return JSON.stringify(walk(base as Tree, ''), null, 2) + '\n';
}

function hint(k: string, s: string) {
  const orig = BASE[k];
  const out = [`${s.length}자`];
  if (s !== orig) out.push(`원래 ${orig.length}자`);
  const warn: string[] = [];
  if (s.length > orig.length * 1.4 + 3) warn.push('원래보다 많이 길어서 화면에서 넘칠 수 있습니다');
  if (holes(s) !== holes(orig)) warn.push(`중괄호 자리를 원래대로 두세요: ${holes(orig) || '없음'}`);
  if (!s.trim()) warn.push('비어 있습니다');
  return { text: out.join(', '), warn: warn.join('. ') };
}

function row(k: string) {
  const wrap = document.createElement('div');
  wrap.className = 'item';
  wrap.dataset.key = k;
  const note = NOTES[k] ? `<span class="note">${esc(NOTES[k])}</span>` : '';
  wrap.innerHTML = `<div class="head"><code class="key">${k}</code>${note}</div>
    <textarea rows="1" spellcheck="false"></textarea>
    <div class="foot"><span class="len"></span><span class="warn"></span><button type="button" class="reset">되돌리기</button></div>`;
  const ta = wrap.querySelector('textarea')!;
  ta.value = value(k);
  const refresh = () => {
    const h = hint(k, ta.value);
    wrap.querySelector('.len')!.textContent = h.text;
    wrap.querySelector('.warn')!.textContent = h.warn;
    wrap.classList.toggle('changed', ta.value !== BASE[k]);
    ta.style.height = 'auto';
    ta.style.height = `${ta.scrollHeight + 2}px`;
  };
  ta.addEventListener('input', () => {
    if (ta.value === BASE[k]) delete over[k];
    else over[k] = ta.value;
    persist();
    refresh();
  });
  wrap.querySelector('.reset')!.addEventListener('click', () => {
    ta.value = BASE[k];
    delete over[k];
    persist();
    refresh();
  });
  requestAnimationFrame(refresh);
  return wrap;
}

function render() {
  const list = $('list');
  const byGroup = new Map<string, string[]>();
  for (const k of Object.keys(BASE)) {
    const g = k.split('.')[0];
    if (!byGroup.has(g)) byGroup.set(g, []);
    byGroup.get(g)!.push(k);
  }
  for (const [g, keys] of byGroup) {
    const info = GROUPS[g] ?? { label: g, where: '' };
    const sec = document.createElement('section');
    sec.innerHTML = `<h2>${info.label} <small>${keys.length}</small></h2><p class="where">${info.where}</p>`;
    for (const k of keys) sec.append(row(k));
    list.append(sec);
  }
}

function filter() {
  const q = $<HTMLInputElement>('q').value.trim().toLowerCase();
  const only = $<HTMLInputElement>('onlyChanged').checked;
  document.querySelectorAll<HTMLElement>('section').forEach((sec) => {
    let shown = 0;
    sec.querySelectorAll<HTMLElement>('.item').forEach((it) => {
      const k = it.dataset.key!;
      const hay = `${k} ${value(k)} ${BASE[k]} ${NOTES[k] ?? ''}`.toLowerCase();
      const ok = (!q || hay.includes(q)) && (!only || k in over);
      it.hidden = !ok;
      if (ok) shown++;
    });
    sec.hidden = shown === 0;
  });
}

render();
persist();
$<HTMLAnchorElement>('github').href = GITHUB_EDIT;
$('q').addEventListener('input', filter);
$('onlyChanged').addEventListener('change', filter);
$('preview').addEventListener('click', () => window.open('./?texts=preview', '_blank'));
$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(fullJson());
    status('JSON 전체를 복사했습니다. GitHub에서 저장을 눌러 붙여 넣으세요.');
  } catch {
    status('복사하지 못했습니다. 내려받기를 써 주세요.');
  }
});
$('download').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([fullJson()], { type: 'application/json' }));
  a.download = 'texts.ko.json';
  a.click();
  URL.revokeObjectURL(a.href);
});
