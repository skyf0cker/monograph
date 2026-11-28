export interface MonographSettings {
  owner: string;
  repo: string;
  branch: string;
  token: string;
  postsDir: string;
  imagesDir: string;
  siteUrl: string;
  autoUpdateFrontmatter: boolean;
}

export const DEFAULT_SETTINGS: MonographSettings = {
  owner: '',
  repo: '',
  branch: 'main',
  token: '',
  postsDir: 'blog/src/content/posts',
  imagesDir: 'blog/public/images',
  siteUrl: '',
  autoUpdateFrontmatter: true,
};

export interface ExtractedImage {
  /** Original link target as written in Obsidian / Markdown */
  originalTarget: string;
  /** Sanitized unique filename under `/images/<slug>/` */
  targetFilename: string;
  /** Final public URL path written into Markdown */
  publicPath: string;
  /** Optional figure caption */
  caption?: string;
}

export interface PublishOverrides {
  slug?: string;
  title?: string;
  description?: string;
  tags?: string[];
}

export interface TransformOptions {
  /** Note filename without `.md` extension */
  fileBasename: string;
  /** Override fields (e.g. confirmed via PublishModal) */
  overrides?: PublishOverrides;
  /** Current date override (`YYYY-MM-DD`) for deterministic testing */
  today?: string;
  /** Public URL prefix for images (defaults to `/images`) */
  imageUrlBase?: string;
  /** Resolves an Obsidian note name to its published blog slug, if any */
  resolveWikiLink?: (noteName: string) => string | null | undefined;
}

export interface BlogFrontmatter {
  title: string;
  date: string;
  description?: string;
  tags?: string[];
  draft?: boolean;
  no?: number;
}

export interface TransformResult {
  slug: string;
  frontmatter: BlogFrontmatter;
  /** Clean Markdown document ready for Astro Content Collections */
  markdown: string;
  /** Local images referenced in the note that must be uploaded */
  images: ExtractedImage[];
}

export interface BinaryUploadAsset {
  filename: string;
  base64Content: string;
}
