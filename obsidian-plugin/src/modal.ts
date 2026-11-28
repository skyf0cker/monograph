import { App, Modal, Setting } from 'obsidian';
import { isValidSlug } from './slug';
import type { PublishOverrides } from './types';

export interface PublishModalInitialValues {
  slug: string;
  title: string;
  description: string;
  tags: string[];
}

export class PublishModal extends Modal {
  private slug: string;
  private title: string;
  private description: string;
  private tagsInput: string;
  private readonly onConfirm: (result: PublishOverrides) => void;
  private readonly onCancel?: () => void;
  private submitted = false;

  constructor(
    app: App,
    initial: PublishModalInitialValues,
    onConfirm: (result: PublishOverrides) => void,
    onCancel?: () => void
  ) {
    super(app);
    this.slug = initial.slug;
    this.title = initial.title;
    this.description = initial.description;
    this.tagsInput = initial.tags.join(', ');
    this.onConfirm = onConfirm;
    this.onCancel = onCancel;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass('monograph-publish-modal');

    contentEl.createEl('h2', { text: 'Publish to Monograph' });
    contentEl.createEl('p', {
      text: 'Confirm the URL slug and metadata before pushing a single commit to GitHub.',
      cls: 'monograph-modal-subtitle',
    });

    const errorEl = contentEl.createEl('div', {
      cls: 'monograph-slug-error',
      text: '',
    });
    errorEl.style.display = 'none';

    new Setting(contentEl)
      .setName('URL Slug')
      .setDesc('Lowercase letters, numbers, and hyphens only (e.g. winter-north)')
      .addText((text) =>
        text
          .setPlaceholder('winter-north')
          .setValue(this.slug)
          .onChange((val) => {
            this.slug = val.trim().toLowerCase();
            errorEl.style.display = 'none';
          })
      );

    new Setting(contentEl)
      .setName('Title')
      .setDesc('Article headline displayed on the blog')
      .addText((text) =>
        text.setValue(this.title).onChange((val) => {
          this.title = val;
        })
      );

    new Setting(contentEl)
      .setName('Description')
      .setDesc('Optional subtitle shown below the title and in RSS')
      .addTextArea((area) => {
        area.setValue(this.description).onChange((val) => {
          this.description = val;
        });
        area.inputEl.rows = 3;
        area.inputEl.style.width = '100%';
      });

    new Setting(contentEl)
      .setName('Tags')
      .setDesc('Comma-separated tags (e.g. 随笔, 设计)')
      .addText((text) =>
        text
          .setPlaceholder('随笔, 设计')
          .setValue(this.tagsInput)
          .onChange((val) => {
            this.tagsInput = val;
          })
      );

    const actions = contentEl.createDiv({ cls: 'monograph-modal-actions' });

    const cancelBtn = actions.createEl('button', { text: 'Cancel' });
    cancelBtn.addEventListener('click', () => {
      this.close();
    });

    const publishBtn = actions.createEl('button', {
      text: 'Publish',
      cls: 'mod-cta',
    });
    publishBtn.addEventListener('click', () => {
      const normalizedSlug = this.slug.trim().toLowerCase();
      if (!isValidSlug(normalizedSlug)) {
        errorEl.textContent =
          'Please enter a valid slug using lowercase letters, numbers, and hyphens (e.g. winter-north).';
        errorEl.style.display = 'block';
        return;
      }

      const tags = this.tagsInput
        .split(/[,，]/)
        .map((t) => t.trim())
        .filter(Boolean);

      this.submitted = true;
      this.close();
      this.onConfirm({
        slug: normalizedSlug,
        title: this.title.trim(),
        description: this.description.trim(),
        tags,
      });
    });
  }

  onClose(): void {
    this.contentEl.empty();
    if (!this.submitted) {
      this.onCancel?.();
    }
  }
}
