export interface GiscusConfig {
  repo: string;
  repoId: string;
  category: string;
  categoryId: string;
  mapping?: 'pathname' | 'url' | 'title' | 'og:title';
  strict?: '0' | '1';
  reactionsEnabled?: '0' | '1';
  emitMetadata?: '0' | '1';
  inputPosition?: 'top' | 'bottom';
  lang?: string;
}

export interface SiteConfig {
  title: string;
  subtitle: string;
  description: string;
  url: string;
  author: string;
  locale: string;
  copyrightYear: number;
  social: {
    github?: string;
    x?: string;
    xHandle?: string;
  };
  giscus: GiscusConfig;
}

export const siteConfig: SiteConfig = {
  title: 'MONOGRAPH',
  subtitle: '笔记',
  description: 'vop 的个人笔记——关于 Agent 系统、平台工程、工具折腾与杂文。',
  url: 'https://thought.vophan.day',
  author: 'vop',
  locale: 'zh-CN',
  copyrightYear: 2026,
  social: {
    github: 'https://github.com/skyf0cker',
    x: 'https://x.com/vophanlee',
    xHandle: '@vophanlee',
  },
  giscus: {
    repo: '',
    repoId: '',
    category: 'Announcements',
    categoryId: '',
    mapping: 'pathname',
    strict: '0',
    reactionsEnabled: '1',
    emitMetadata: '0',
    inputPosition: 'bottom',
    lang: 'zh-CN',
  },
};
