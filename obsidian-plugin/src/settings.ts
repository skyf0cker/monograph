import { App, Notice, PluginSettingTab, Setting } from 'obsidian';
import { GitHubPublisherClient } from './github';
import type MonographPublisherPlugin from './main';

export class MonographSettingTab extends PluginSettingTab {
  plugin: MonographPublisherPlugin;

  constructor(app: App, plugin: MonographPublisherPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl('h2', { text: 'Monograph Publisher Settings' });

    new Setting(containerEl)
      .setName('GitHub Owner')
      .setDesc('GitHub username or organization that owns your Monograph repository.')
      .addText((text) =>
        text
          .setPlaceholder('your-username')
          .setValue(this.plugin.settings.owner)
          .onChange(async (value) => {
            this.plugin.settings.owner = value.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName('GitHub Repository')
      .setDesc('Repository name containing your Monograph blog.')
      .addText((text) =>
        text
          .setPlaceholder('monograph')
          .setValue(this.plugin.settings.repo)
          .onChange(async (value) => {
            this.plugin.settings.repo = value.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName('Branch')
      .setDesc('Target branch to commit published posts to (default: main).')
      .addText((text) =>
        text
          .setPlaceholder('main')
          .setValue(this.plugin.settings.branch)
          .onChange(async (value) => {
            this.plugin.settings.branch = value.trim() || 'main';
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName('GitHub Personal Access Token')
      .setDesc('Fine-grained PAT with Contents: Read and write permission on the blog repository.')
      .addText((text) => {
        text.inputEl.type = 'password';
        text
          .setPlaceholder('github_pat_...')
          .setValue(this.plugin.settings.token)
          .onChange(async (value) => {
            this.plugin.settings.token = value.trim();
            await this.plugin.saveSettings();
          });
      });

    new Setting(containerEl)
      .setName('Posts Directory')
      .setDesc('Repository path where Markdown posts are stored.')
      .addText((text) =>
        text
          .setPlaceholder('blog/src/content/posts')
          .setValue(this.plugin.settings.postsDir)
          .onChange(async (value) => {
            this.plugin.settings.postsDir =
              value.trim() || 'blog/src/content/posts';
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName('Images Directory')
      .setDesc('Repository path where local note images are uploaded.')
      .addText((text) =>
        text
          .setPlaceholder('blog/public/images')
          .setValue(this.plugin.settings.imagesDir)
          .onChange(async (value) => {
            this.plugin.settings.imagesDir =
              value.trim() || 'blog/public/images';
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName('Site URL')
      .setDesc('Optional live blog URL (e.g. https://monograph.pages.dev) shown after publishing.')
      .addText((text) =>
        text
          .setPlaceholder('https://monograph.pages.dev')
          .setValue(this.plugin.settings.siteUrl)
          .onChange(async (value) => {
            this.plugin.settings.siteUrl = value.trim().replace(/\/+$/, '');
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName('Auto-update Frontmatter')
      .setDesc('Write slug, published: true, and publishedAt back to the note after publishing for idempotent updates.')
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.autoUpdateFrontmatter)
          .onChange(async (value) => {
            this.plugin.settings.autoUpdateFrontmatter = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName('Verify GitHub Connection')
      .setDesc('Check repository access, target branch, and push permissions.')
      .addButton((button) =>
        button
          .setButtonText('Test connection')
          .setCta()
          .onClick(async () => {
            button.setDisabled(true);
            button.setButtonText('Testing...');
            try {
              const client = new GitHubPublisherClient(this.plugin.settings);
              const result = await client.testConnection();
              if (!result.canPush) {
                new Notice(
                  `Connected to ${result.repoFullName} (${result.branch}), but token lacks push permission.`,
                  6000
                );
              } else {
                new Notice(
                  `Connected to ${result.repoFullName} @ ${result.branch} (${result.headSha.slice(0, 7)}). Ready to publish!`,
                  5000
                );
              }
            } catch (error) {
              const msg =
                error instanceof Error ? error.message : String(error);
              new Notice(`Monograph connection failed: ${msg}`, 7000);
            } finally {
              button.setDisabled(false);
              button.setButtonText('Test connection');
            }
          })
      );
  }
}
