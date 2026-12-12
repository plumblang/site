import { defineConfig, passthroughImageService } from 'astro/config';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import { plumbLanguage, plumbMainLanguage } from './src/syntax/plumb-lang.ts';
import { plumbInkDark, plumbInkLight } from './src/syntax/shiki-themes.ts';

function remarkGuideGrammar() {
  return (tree, file) => {
    if (file.data.astro?.frontmatter?.version !== 'main') return;
    const visit = (node) => {
      if (node.type === 'code' && node.lang === 'plumb') node.lang = 'plumb-main';
      for (const child of node.children ?? []) visit(child);
    };
    visit(tree);
  };
}

function remarkPlainHeadings() {
  const strip = (node) => {
    if (node.type === 'heading') {
      const first = node.children[0];
      if (first && first.type === 'text') first.value = first.value.replace(/^\d+(\.\d+)*\.?\s+/, '');
      return;
    }
    for (const child of node.children ?? []) strip(child);
  };
  return strip;
}

function rehypeShortCodeNoWrap() {
  const text = (node) => (node.type === 'text' ? node.value : (node.children ?? []).map(text).join(''));
  const visit = (node, parent) => {
    if (node.type === 'element' && node.tagName === 'code' && parent?.tagName !== 'pre') {
      const value = text(node);
      if (/\s/.test(value) && value.length <= 24) {
        const cls = node.properties.className ?? [];
        node.properties.className = [...(Array.isArray(cls) ? cls : [cls]), 'nw'];
      }
      return;
    }
    for (const child of node.children ?? []) visit(child, node);
  };
  return (tree) => visit(tree, undefined);
}

export default defineConfig({
  site: 'https://plumb-lang.sh',
  output: 'static',
  devToolbar: { enabled: false },
  image: {
    service: passthroughImageService(),
  },
  markdown: {
    remarkPlugins: [remarkMath, remarkPlainHeadings, remarkGuideGrammar],
    rehypePlugins: [rehypeKatex, rehypeShortCodeNoWrap],
    shikiConfig: {
      langs: [plumbLanguage, plumbMainLanguage, 'sh', 'bash', 'json', 'toml', 'markdown', 'plaintext', 'lean', 'csv', 'lua', 'python'],
      themes: {
        light: plumbInkLight,
        dark: plumbInkDark,
      },
      defaultColor: false,
      wrap: null,
    },
  },
});
