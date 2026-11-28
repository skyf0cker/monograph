import { requestUrl, type RequestUrlParam, type RequestUrlResponse } from 'obsidian';
import type { BinaryUploadAsset, MonographSettings } from './types';

export interface HttpRequestFn {
  (params: RequestUrlParam): Promise<Pick<RequestUrlResponse, 'status' | 'json' | 'text'>>;
}

export class GitHubApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'GitHubApiError';
    this.status = status;
  }
}

export interface ConnectionCheckResult {
  repoFullName: string;
  branch: string;
  headSha: string;
  canPush: boolean;
}

export interface PublishPostParams {
  slug: string;
  title: string;
  markdownContent: string;
  images: BinaryUploadAsset[];
  postsDir: string;
  imagesDir: string;
}

export interface PublishPostResult {
  commitSha: string;
  postPath: string;
  uploadedImages: string[];
}

export interface UnpublishPostParams {
  slug: string;
  title: string;
  postsDir: string;
  imagesDir: string;
  removeImages?: boolean;
}

export interface UnpublishPostResult {
  commitSha: string;
  deletedPaths: string[];
}

interface GitTreeEntry {
  path: string;
  mode: '100644';
  type: 'blob';
  sha: string | null;
}

interface RemoteTreeItem {
  path: string;
  type: string;
  sha: string;
}

function normalizeDir(dir: string): string {
  return dir.trim().replace(/^\/+|\/+$/g, '');
}

function joinRepoPath(...parts: string[]): string {
  return parts
    .map((p) => p.trim().replace(/^\/+|\/+$/g, ''))
    .filter(Boolean)
    .join('/');
}

/**
 * GitHub Git Data API client built on Obsidian's `requestUrl` (CORS-free, mobile-safe).
 * Performs atomic single-commit publishes & unpublishes so Cloudflare Pages triggers once.
 */
export class GitHubPublisherClient {
  private readonly owner: string;
  private readonly repo: string;
  private readonly branch: string;
  private readonly token: string;
  private readonly http: HttpRequestFn;

  constructor(
    settings: Pick<MonographSettings, 'owner' | 'repo' | 'branch' | 'token'>,
    http: HttpRequestFn = requestUrl
  ) {
    this.owner = settings.owner.trim();
    this.repo = settings.repo.trim();
    this.branch = settings.branch.trim() || 'main';
    this.token = settings.token.trim();
    this.http = http;
  }

  private get apiBase(): string {
    return `https://api.github.com/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(this.repo)}`;
  }

  private async request<T>(
    endpoint: string,
    method: 'GET' | 'POST' | 'PATCH' = 'GET',
    body?: Record<string, unknown>
  ): Promise<T> {
    if (!this.owner || !this.repo || !this.token) {
      throw new GitHubApiError(
        'Missing GitHub configuration (owner, repository, or token).',
        400
      );
    }

    const res = await this.http({
      url: `${this.apiBase}${endpoint}`,
      method,
      headers: {
        Authorization: `Bearer ${this.token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      throw: false,
    });

    if (res.status < 200 || res.status >= 300) {
      let detail = `GitHub API returned ${res.status}`;
      try {
        const errBody = res.json as { message?: string } | undefined;
        if (errBody?.message) {
          detail = `${detail}: ${errBody.message}`;
        }
      } catch {
        if (res.text) {
          detail = `${detail}: ${res.text}`;
        }
      }
      throw new GitHubApiError(detail, res.status);
    }

    return res.json as T;
  }

  private encodeBranchRef(): string {
    return this.branch
      .split('/')
      .map((segment) => encodeURIComponent(segment))
      .join('/');
  }

  async testConnection(): Promise<ConnectionCheckResult> {
    const repoInfo = await this.request<{
      full_name: string;
      permissions?: { push?: boolean };
    }>('');

    const refInfo = await this.request<{
      object: { sha: string };
    }>(`/git/ref/heads/${this.encodeBranchRef()}`);

    return {
      repoFullName: repoInfo.full_name,
      branch: this.branch,
      headSha: refInfo.object.sha,
      canPush: repoInfo.permissions?.push !== false,
    };
  }

  /**
   * Publishes the post Markdown and all local images in a single atomic Git commit.
   */
  async publishPost(params: PublishPostParams): Promise<PublishPostResult> {
    const branchRef = this.encodeBranchRef();

    // 1. Get latest commit SHA on target branch
    const refData = await this.request<{ object: { sha: string } }>(
      `/git/ref/heads/${branchRef}`
    );
    const latestCommitSha = refData.object.sha;

    // 2. Get base tree SHA from latest commit
    const commitData = await this.request<{ tree: { sha: string } }>(
      `/git/commits/${latestCommitSha}`
    );
    const baseTreeSha = commitData.tree.sha;

    // 3. Create Git blobs for Markdown (UTF-8) and images (Base64)
    const treeEntries: GitTreeEntry[] = [];
    const postPath = joinRepoPath(normalizeDir(params.postsDir), `${params.slug}.md`);

    const mdBlob = await this.request<{ sha: string }>('/git/blobs', 'POST', {
      content: params.markdownContent,
      encoding: 'utf-8',
    });
    treeEntries.push({
      path: postPath,
      mode: '100644',
      type: 'blob',
      sha: mdBlob.sha,
    });

    const uploadedImages: string[] = [];
    for (const img of params.images) {
      const imgPath = joinRepoPath(
        normalizeDir(params.imagesDir),
        params.slug,
        img.filename
      );
      const imgBlob = await this.request<{ sha: string }>('/git/blobs', 'POST', {
        content: img.base64Content,
        encoding: 'base64',
      });
      treeEntries.push({
        path: imgPath,
        mode: '100644',
        type: 'blob',
        sha: imgBlob.sha,
      });
      uploadedImages.push(imgPath);
    }

    // 4. Create new Git tree on top of base tree
    const newTree = await this.request<{ sha: string }>('/git/trees', 'POST', {
      base_tree: baseTreeSha,
      tree: treeEntries,
    });

    // 5. Create single atomic commit
    const commitMessage = `publish: ${params.title} (${params.slug})`;
    const newCommit = await this.request<{ sha: string }>('/git/commits', 'POST', {
      message: commitMessage,
      tree: newTree.sha,
      parents: [latestCommitSha],
    });

    // 6. Fast-forward branch ref to new commit
    await this.request(`/git/refs/heads/${branchRef}`, 'PATCH', {
      sha: newCommit.sha,
    });

    return {
      commitSha: newCommit.sha,
      postPath,
      uploadedImages,
    };
  }

  /**
   * Unpublishes a post by deleting its Markdown file (and optional image folder)
   * in a single atomic commit using `sha: null` tree entries.
   */
  async unpublishPost(params: UnpublishPostParams): Promise<UnpublishPostResult> {
    const branchRef = this.encodeBranchRef();

    // 1. Get latest commit & base tree
    const refData = await this.request<{ object: { sha: string } }>(
      `/git/ref/heads/${branchRef}`
    );
    const latestCommitSha = refData.object.sha;

    const commitData = await this.request<{ tree: { sha: string } }>(
      `/git/commits/${latestCommitSha}`
    );
    const baseTreeSha = commitData.tree.sha;

    // 2. Inspect repository tree to locate existing post & images
    const fullTree = await this.request<{ tree: RemoteTreeItem[] }>(
      `/git/trees/${baseTreeSha}?recursive=1`
    );

    const postPath = joinRepoPath(normalizeDir(params.postsDir), `${params.slug}.md`);
    const imagesPrefix = `${joinRepoPath(normalizeDir(params.imagesDir), params.slug)}/`;
    const removeImages = params.removeImages !== false;

    const pathsToDelete = fullTree.tree
      .filter((item) => {
        if (item.type !== 'blob') return false;
        if (item.path === postPath) return true;
        if (removeImages && item.path.startsWith(imagesPrefix)) return true;
        return false;
      })
      .map((item) => item.path);

    if (pathsToDelete.length === 0) {
      throw new GitHubApiError(
        `No published files found for slug "${params.slug}" (${postPath}).`,
        404
      );
    }

    // 3. Create tree with null SHAs to delete files
    const deleteEntries: GitTreeEntry[] = pathsToDelete.map((filePath) => ({
      path: filePath,
      mode: '100644',
      type: 'blob',
      sha: null,
    }));

    const newTree = await this.request<{ sha: string }>('/git/trees', 'POST', {
      base_tree: baseTreeSha,
      tree: deleteEntries,
    });

    // 4. Commit and update branch ref
    const commitMessage = `unpublish: ${params.title} (${params.slug})`;
    const newCommit = await this.request<{ sha: string }>('/git/commits', 'POST', {
      message: commitMessage,
      tree: newTree.sha,
      parents: [latestCommitSha],
    });

    await this.request(`/git/refs/heads/${branchRef}`, 'PATCH', {
      sha: newCommit.sha,
    });

    return {
      commitSha: newCommit.sha,
      deletedPaths: pathsToDelete,
    };
  }
}
