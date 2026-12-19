import { unified } from '@astrojs/markdown-remark';
import { defineConfig } from 'astro/config';
import remarkCjkFriendly from 'remark-cjk-friendly';
import { visit } from 'unist-util-visit';
import { formatAboutResume } from './preview-content.mjs';

const site = 'https://junhyunny.github.io';
const githubExample = /^https:\/\/github\.com\/[^/]+\/([\w.-]+)\/tree\/[^/]+\/\d{4}-\d{2}-\d{2}-([\w.-]+)\/?$/;

// 본문 끝의 링크 목록 소제목 → .link-list 변형
// cards: 링크마다 박스, grouped: 목록 전체를 하나의 박스로 묶고 항목 사이에 구분선
const linkListSections = { 'test code repository': 'cards', reference: 'grouped' };

const addClass = (node, ...names) => {
  node.data ??= {};
  node.data.hProperties ??= {};
  node.data.hProperties.className = [...(node.data.hProperties.className ?? []), ...names];
};

const isExternal = (url) => {
  try {
    return new URL(url, `${site}/`).origin !== site;
  } catch {
    return false;
  }
};

// 예제 저장소 주소만 적힌 링크를 "저장소 / 예제 이름"과 설명으로 바꾼다.
function labelExampleRepository(link) {
  const [label] = link.children;
  if (link.children.length !== 1 || label.type !== 'text' || label.value !== link.url) return;
  const match = githubExample.exec(link.url);
  if (!match) return;
  label.value = `${match[1]} / ${match[2]}`;
  link.data = { ...link.data, meta: 'GitHub · 예제 코드' };
}

// 번호 목록 아래 2칸 들여쓴 하위 목록·코드 블록·문단을 바로 앞 번호 항목 안으로 넣는다.
// CommonMark는 번호 너비("1. "은 3칸)만큼 들여써야 하위 내용으로 보므로, 2칸이면 목록이 끊기고 번호가 다시 시작된다.
function nestUnderOrderedItems() {
  return (tree) => {
    visit(tree, (parent) => {
      const children = parent.children;
      if (!children) return;
      for (let i = 0; i < children.length; i++) {
        const list = children[i];
        if (list.type !== 'list' || !list.ordered || !list.position) continue;
        const column = list.position.start.column;
        while (i + 1 < children.length) {
          const node = children[i + 1];
          const nodeColumn = node.position?.start.column ?? column;
          if (node.type === 'list' && node.ordered && nodeColumn === column && node.start === list.start + list.children.length) {
            list.children.push(...node.children);
            list.spread ||= node.spread;
          } else if (nodeColumn > column) {
            list.children.at(-1).children.push(node);
          } else {
            break;
          }
          children.splice(i + 1, 1);
        }
      }
    });
  };
}

// 소제목과 바로 뒤 목록에 클래스를 붙여 CSS가 제목 id나 형제 선택자에 의존하지 않게 한다.
function markLinkLists() {
  return (tree) => {
    const definitions = new Map();
    visit(tree, 'definition', (node) => { definitions.set(node.identifier, node.url); });

    visit(tree, 'heading', (heading, index, parent) => {
      if (!parent || index === undefined || heading.children.length !== 1) return;
      const [title] = heading.children;
      if (title.type !== 'text') return;
      const variant = linkListSections[title.value.trim().toLowerCase()];
      const list = parent.children[index + 1];
      if (!variant || list?.type !== 'list') return;

      addClass(heading, 'link-list-heading');
      addClass(list, 'link-list', `link-list--${variant}`);
      for (const item of list.children) {
        let hasLink = false;
        visit(item, ['link', 'linkReference'], (link) => {
          hasLink = true;
          if (link.type === 'link' && variant === 'cards') labelExampleRepository(link);
          const url = link.type === 'link' ? link.url : definitions.get(link.identifier);
          addClass(link, 'link-list__link', ...(url && isExternal(url) ? ['link-list__link--external'] : []));
          // 호버 밑줄이 설명·화살표에는 생기지 않도록 제목만 감싼다.
          const meta = link.data?.meta;
          link.children = [
            { type: 'linkListTitle', children: link.children, data: { hName: 'span', hProperties: { className: ['link-list__title'] } } },
            ...(meta ? [{ type: 'html', value: `<small class="link-list__meta">${meta}</small>` }] : []),
          ];
          return 'skip';
        });
        // 링크 없이 책 제목만 적은 참고 자료
        if (!hasLink) addClass(item, 'link-list__text');
      }
    });
  };
}

export default defineConfig({
  site,
  trailingSlash: 'always',
  // 기본값 'jsx'는 줄바꿈으로 나뉜 인라인 요소 사이의 공백을 없애므로 HTML 방식 압축을 사용한다.
  compressHTML: true,
  markdown: {
    // 한국어 조사가 붙은 강조(**'인용'**라는, **용어(Term)**는)를 Jekyll(kramdown)처럼 처리한다.
    // 기본 처리기(Sätteri)는 remark 플러그인을 지원하지 않으므로 unified를 사용한다.
    processor: unified({
      remarkPlugins: [remarkCjkFriendly, nestUnderOrderedItems, markLinkLists, formatAboutResume],
    }),
    shikiConfig: {
      theme: 'github-dark-dimmed',
      // Shiki에 없는 언어 이름을 비슷한 언어로 연결한다.
      langAlias: { jsp: 'html', gradle: 'groovy', conf: 'nginx' },
    },
  },
});
