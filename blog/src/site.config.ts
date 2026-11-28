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
  };
  giscus: GiscusConfig;
}

export const siteConfig: SiteConfig = {
  title: 'MONOGRAPH',
  subtitle: '笔记',
  description: '克制的纸白、清晰的标尺与冰川蓝——关于设计、写作与工程的个人笔记。',
  url: 'https://monograph.pages.dev',
  author: 'MONOGRAPH',
  locale: 'zh-CN',
  copyrightYear: 2026,
  social: {
    github: 'https://github.com',
    x: 'https://x.com',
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
