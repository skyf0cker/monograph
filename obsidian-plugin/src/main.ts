import { MarkdownView, Notice, Plugin, TFile } from 'obsidian';
import { arrayBufferToBase64 } from './base64';
import { GitHubPublisherClient } from './github';
import { parseNote, transformObsidianNote } from './markdown';
import { PublishModal } from './modal';
import { MonographSettingTab } from './settings';
import { generateSlug, hasNonAscii } from './slug';
import {
  DEFAULT_SETTINGS,
  type BinaryUploadAsset,
  type MonographSettings,
  type PublishOverrides,
} from './types';

export default class MonographPublisherPlugin extends Plugin {
  settings: MonographSettings = { ...DEFAULT_SETTINGS };

  async onload(): Promise<void> {
    await this.loadSettings();

    this.addRibbonIcon('send', 'Publish current note to Monograph', async () => {
      await this.publishActiveNote();
    });

    this.addCommand({
      id: 'publish-current-note',
      name: 'Publish current note to Monograph',
      checkCallback: (checking) => {
        const file = this.getActiveMarkdownFile();
        if (!file) return false;
        if (!checking) {
          void this.publishActiveNote();
        }
        return true;
      },
    });

    this.addCommand({
      id: 'unpublish-current-note',
      name: 'Unpublish current note from Monograph',
      checkCallback: (checking) => {
        const file = this.getActiveMarkdownFile();
        if (!file) return false;
        if (!checking) {
          void this.unpublishActiveNote();
        }
        return true;
      },
    });

    this.addSettingTab(new MonographSettingTab(this.app, this));
  }

  async loadSettings(): Promise<void> {
    const saved = (await this.loadData()) as Partial<MonographSettings> | null;
    this.settings = Object.assign({}, DEFAULT_SETTINGS, saved ?? {});
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  private getActiveMarkdownFile(): TFile | null {
    const view = this.app.workspace.getActiveViewOfType(MarkdownView);
    if (view?.file) return view.file;
    const active = this.app.workspace.getActiveFile();
    return active && active.extension === 'md' ? active : null;
  }

  private ensureConfigured(): boolean {
    if (
      !this.settings.owner.trim() ||
      !this.settings.repo.trim() ||
      !this.settings.token.trim()
    ) {
      new Notice(
        'Monograph Publisher: please configure GitHub Owner, Repository, and Token in plugin settings first.',
        6000
      );
      return false;
    }
    return true;
  }

  /**
   * Resolves a WikiLink target note name to its published `slug` if the linked note
   * exists in the vault and has a `slug` frontmatter field.
   */
  private resolveWikiLinkSlug(noteName: string, sourcePath: string): string | null {
    const targetFile = this.app.metadataCache.getFirstLinkpathDest(
      noteName,
      sourcePath
    );
    if (!targetFile) return null;

    const cache = this.app.metadataCache.getFileCache(targetFile);
    const fm = cache?.frontmatter;
    if (!fm) return null;

    if (typeof fm.slug === 'string' && fm.slug.trim()) {
      return fm.slug.trim();
    }
    if (fm.published === true) {
      return generateSlug(targetFile.basename);
    }
    return null;
  }

  private promptPublishModal(
    initial: {
      slug: string;
      title: string;
      description: string;
      tags: string[];
    }
  ): Promise<PublishOverrides | null> {
    return new Promise((resolve) => {
      const modal = new PublishModal(
        this.app,
        initial,
        (result) => resolve(result),
        () => resolve(null)
      );
      modal.open();
    });
  }

  async publishActiveNote(): Promise<void> {
    if (!this.ensureConfigured()) return;

    const file = this.getActiveMarkdownFile();
    if (!file) {
      new Notice('Open a Markdown note before publishing to Monograph.');
      return;
    }

    const rawContent = await this.app.vault.read(file);
    const parsed = parseNote(rawContent);
    const existingSlug =
      typeof parsed.frontmatter.slug === 'string' && parsed.frontmatter.slug.trim()
        ? parsed.frontmatter.slug.trim()
        : '';

    const rawTitle =
      typeof parsed.frontmatter.title === 'string' && parsed.frontmatter.title.trim()
        ? parsed.frontmatter.title.trim()
        : file.basename;

    let overrides: PublishOverrides | undefined;

    // Show confirmation modal when note lacks a slug and filename/title contains non-ASCII chars
    if (!existingSlug && (hasNonAscii(file.basename) || hasNonAscii(rawTitle))) {
      const existingDescription =
        typeof parsed.frontmatter.description === 'string'
          ? parsed.frontmatter.description
          : '';
      const existingTags = Array.isArray(parsed.frontmatter.tags)
        ? parsed.frontmatter.tags.map((t) => String(t))
        : [];

      const confirmed = await this.promptPublishModal({
        slug: generateSlug(file.basename),
        title: rawTitle,
        description: existingDescription,
        tags: existingTags,
      });

      if (!confirmed) {
        return;
      }
      overrides = confirmed;
    }

    const progressNotice = new Notice(
      `Monograph: preparing "${rawTitle}"...`,
      0
    );

    try {
      const transformed = transformObsidianNote(rawContent, {
        fileBasename: file.basename,
        overrides,
        resolveWikiLink: (noteName) =>
          this.resolveWikiLinkSlug(noteName, file.path),
      });

      // Read binary contents of all referenced local images
      const binaryAssets: BinaryUploadAsset[] = [];
      const missingImages: string[] = [];

      for (const img of transformed.images) {
        const assetFile = this.app.metadataCache.getFirstLinkpathDest(
          img.originalTarget,
          file.path
        );
        if (!assetFile) {
          missingImages.push(img.originalTarget);
          continue;
        }
        const buffer = await this.app.vault.readBinary(assetFile);
        binaryAssets.push({
          filename: img.targetFilename,
          base64Content: arrayBufferToBase64(buffer),
        });
      }

      if (missingImages.length > 0) {
        new Notice(
          `Monograph warning: could not locate ${missingImages.length} image(s): ${missingImages.join(', ')}`,
          6000
        );
      }

      progressNotice.setMessage(
        `Monograph: pushing "${transformed.frontmatter.title}" (${binaryAssets.length} image${binaryAssets.length === 1 ? '' : 's'})...`
      );

      const client = new GitHubPublisherClient(this.settings);
      const result = await client.publishPost({
        slug: transformed.slug,
        title: transformed.frontmatter.title,
        markdownContent: transformed.markdown,
        images: binaryAssets,
        postsDir: this.settings.postsDir,
        imagesDir: this.settings.imagesDir,
      });

      if (this.settings.autoUpdateFrontmatter) {
        await this.app.fileManager.processFrontMatter(file, (fm) => {
          fm.slug = transformed.slug;
          fm.published = true;
          fm.publishedAt = new Date().toISOString();
          if (overrides?.title) fm.title = overrides.title;
          if (overrides?.description !== undefined && overrides.description) {
            fm.description = overrides.description;
          }
          if (overrides?.tags && overrides.tags.length > 0) {
            fm.tags = overrides.tags;
          }
        });
      }

      progressNotice.hide();

      const liveUrl = this.settings.siteUrl
        ? `\n${this.settings.siteUrl.replace(/\/+$/, '')}/posts/${transformed.slug}`
        : '';
      new Notice(
        `Published "${transformed.frontmatter.title}" (${result.commitSha.slice(0, 7)})${liveUrl}`,
        7000
      );
    } catch (error) {
      progressNotice.hide();
      const message = error instanceof Error ? error.message : String(error);
      new Notice(`Monograph publish failed: ${message}`, 8000);
    }
  }

  async unpublishActiveNote(): Promise<void> {
    if (!this.ensureConfigured()) return;

    const file = this.getActiveMarkdownFile();
    if (!file) {
      new Notice('Open a Markdown note before unpublishing from Monograph.');
      return;
    }

    const rawContent = await this.app.vault.read(file);
    const parsed = parseNote(rawContent);
    const slugFromFm =
      typeof parsed.frontmatter.slug === 'string' && parsed.frontmatter.slug.trim()
        ? parsed.frontmatter.slug.trim()
        : '';
    const slug = slugFromFm || generateSlug(file.basename);
    const title =
      typeof parsed.frontmatter.title === 'string' && parsed.frontmatter.title.trim()
        ? parsed.frontmatter.title.trim()
        : file.basename;

    const progressNotice = new Notice(
      `Monograph: unpublishing "${title}" (${slug})...`,
      0
    );

    try {
      const client = new GitHubPublisherClient(this.settings);
      const result = await client.unpublishPost({
        slug,
        title,
        postsDir: this.settings.postsDir,
        imagesDir: this.settings.imagesDir,
        removeImages: true,
      });

      if (this.settings.autoUpdateFrontmatter) {
        await this.app.fileManager.processFrontMatter(file, (fm) => {
          fm.published = false;
        });
      }

      progressNotice.hide();
      new Notice(
        `Unpublished "${title}" — removed ${result.deletedPaths.length} file(s) (${result.commitSha.slice(0, 7)}).`,
        6000
      );
    } catch (error) {
      progressNotice.hide();
      const message = error instanceof Error ? error.message : String(error);
      new Notice(`Monograph unpublish failed: ${message}`, 8000);
    }
  }
}
