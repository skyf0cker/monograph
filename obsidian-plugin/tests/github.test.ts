import { describe, expect, it, vi } from 'vitest';

vi.mock('obsidian', () => ({
  requestUrl: vi.fn(),
}));

import { GitHubApiError, GitHubPublisherClient, type HttpRequestFn } from '../src/github';

describe('GitHubPublisherClient', () => {
  const baseSettings = {
    owner: 'alice',
    repo: 'monograph',
    branch: 'main',
    token: 'ghp_test_token',
  };

  it('publishes Markdown and images in a single atomic commit via Git Data API', async () => {
    const calls: Array<{ url: string; method: string; body?: Record<string, unknown> }> = [];
    let blobCounter = 0;

    const mockHttp: HttpRequestFn = async (params) => {
      const parsedBody = params.body ? (JSON.parse(String(params.body)) as Record<string, unknown>) : undefined;
      calls.push({
        url: params.url,
        method: params.method || 'GET',
        body: parsedBody,
      });

      if (params.url.endsWith('/git/ref/heads/main')) {
        return { status: 200, json: { object: { sha: 'commit_prev_111' } }, text: '' };
      }
      if (params.url.endsWith('/git/commits/commit_prev_111')) {
        return { status: 200, json: { tree: { sha: 'tree_base_222' } }, text: '' };
      }
      if (params.url.endsWith('/git/blobs')) {
        blobCounter += 1;
        return { status: 201, json: { sha: `blob_sha_${blobCounter}` }, text: '' };
      }
      if (params.url.endsWith('/git/trees')) {
        return { status: 201, json: { sha: 'tree_new_333' }, text: '' };
      }
      if (params.url.endsWith('/git/commits') && params.method === 'POST') {
        return { status: 201, json: { sha: 'commit_new_444' }, text: '' };
      }
      if (params.url.endsWith('/git/refs/heads/main') && params.method === 'PATCH') {
        return { status: 200, json: { object: { sha: 'commit_new_444' } }, text: '' };
      }
      throw new Error(`Unexpected request: ${params.method} ${params.url}`);
    };

    const client = new GitHubPublisherClient(baseSettings, mockHttp);
    const result = await client.publishPost({
      slug: 'winter-north',
      title: '向北过冬与器物的质感',
      markdownContent: '---\ntitle: 向北过冬与器物的质感\n---\n\n正文\n',
      images: [
        { filename: 'swiss-grid.svg', base64Content: 'PHN2Zz48L3N2Zz4=' },
      ],
      postsDir: 'blog/src/content/posts',
      imagesDir: 'blog/public/images',
    });

    expect(result).toEqual({
      commitSha: 'commit_new_444',
      postPath: 'blog/src/content/posts/winter-north.md',
      uploadedImages: ['blog/public/images/winter-north/swiss-grid.svg'],
    });

    // Exactly 1 commit created and 1 ref updated
    const commitCalls = calls.filter(
      (c) => c.method === 'POST' && c.url.endsWith('/git/commits')
    );
    expect(commitCalls).toHaveLength(1);
    expect(commitCalls[0].body).toEqual({
      message: 'publish: 向北过冬与器物的质感 (winter-north)',
      tree: 'tree_new_333',
      parents: ['commit_prev_111'],
    });

    const treeCall = calls.find(
      (c) => c.method === 'POST' && c.url.endsWith('/git/trees')
    );
    expect(treeCall?.body).toEqual({
      base_tree: 'tree_base_222',
      tree: [
        {
          path: 'blog/src/content/posts/winter-north.md',
          mode: '100644',
          type: 'blob',
          sha: 'blob_sha_1',
        },
        {
          path: 'blog/public/images/winter-north/swiss-grid.svg',
          mode: '100644',
          type: 'blob',
          sha: 'blob_sha_2',
        },
      ],
    });
  });

  it('unpublishes a post and its images in a single atomic commit using sha: null', async () => {
    const calls: Array<{ url: string; method: string; body?: Record<string, unknown> }> = [];

    const mockHttp: HttpRequestFn = async (params) => {
      const parsedBody = params.body ? (JSON.parse(String(params.body)) as Record<string, unknown>) : undefined;
      calls.push({ url: params.url, method: params.method || 'GET', body: parsedBody });

      if (params.url.endsWith('/git/ref/heads/main')) {
        return { status: 200, json: { object: { sha: 'commit_head' } }, text: '' };
      }
      if (params.url.endsWith('/git/commits/commit_head')) {
        return { status: 200, json: { tree: { sha: 'tree_base' } }, text: '' };
      }
      if (params.url.endsWith('/git/trees/tree_base?recursive=1')) {
        return {
          status: 200,
          json: {
            tree: [
              { path: 'blog/src/content/posts/winter-north.md', type: 'blob', sha: 's1' },
              { path: 'blog/public/images/winter-north/photo.png', type: 'blob', sha: 's2' },
              { path: 'blog/src/content/posts/other.md', type: 'blob', sha: 's3' },
            ],
          },
          text: '',
        };
      }
      if (params.url.endsWith('/git/trees') && params.method === 'POST') {
        return { status: 201, json: { sha: 'tree_after_delete' }, text: '' };
      }
      if (params.url.endsWith('/git/commits') && params.method === 'POST') {
        return { status: 201, json: { sha: 'commit_after_delete' }, text: '' };
      }
      if (params.url.endsWith('/git/refs/heads/main') && params.method === 'PATCH') {
        return { status: 200, json: { object: { sha: 'commit_after_delete' } }, text: '' };
      }
      throw new Error(`Unexpected request: ${params.method} ${params.url}`);
    };

    const client = new GitHubPublisherClient(baseSettings, mockHttp);
    const result = await client.unpublishPost({
      slug: 'winter-north',
      title: '向北过冬与器物的质感',
      postsDir: 'blog/src/content/posts',
      imagesDir: 'blog/public/images',
      removeImages: true,
    });

    expect(result).toEqual({
      commitSha: 'commit_after_delete',
      deletedPaths: [
        'blog/src/content/posts/winter-north.md',
        'blog/public/images/winter-north/photo.png',
      ],
    });

    const treeCall = calls.find(
      (c) => c.method === 'POST' && c.url.endsWith('/git/trees')
    );
    expect(treeCall?.body).toEqual({
      base_tree: 'tree_base',
      tree: [
        {
          path: 'blog/src/content/posts/winter-north.md',
          mode: '100644',
          type: 'blob',
          sha: null,
        },
        {
          path: 'blog/public/images/winter-north/photo.png',
          mode: '100644',
          type: 'blob',
          sha: null,
        },
      ],
    });
  });

  it('throws 404 GitHubApiError when unpublishing a non-existent slug', async () => {
    const mockHttp: HttpRequestFn = async (params) => {
      if (params.url.endsWith('/git/ref/heads/main')) {
        return { status: 200, json: { object: { sha: 'c1' } }, text: '' };
      }
      if (params.url.endsWith('/git/commits/c1')) {
        return { status: 200, json: { tree: { sha: 't1' } }, text: '' };
      }
      if (params.url.endsWith('/git/trees/t1?recursive=1')) {
        return { status: 200, json: { tree: [] }, text: '' };
      }
      throw new Error(`Unexpected: ${params.url}`);
    };

    const client = new GitHubPublisherClient(baseSettings, mockHttp);
    await expect(
      client.unpublishPost({
        slug: 'missing-post',
        title: 'Missing',
        postsDir: 'blog/src/content/posts',
        imagesDir: 'blog/public/images',
      })
    ).rejects.toBeInstanceOf(GitHubApiError);
  });

  it('checks repository access and push permission in testConnection', async () => {
    const mockHttp: HttpRequestFn = async (params) => {
      if (params.url === 'https://api.github.com/repos/alice/monograph') {
        return {
          status: 200,
          json: { full_name: 'alice/monograph', permissions: { push: true } },
          text: '',
        };
      }
      if (params.url.endsWith('/git/ref/heads/main')) {
        return { status: 200, json: { object: { sha: 'abcdef123456' } }, text: '' };
      }
      throw new Error(`Unexpected: ${params.url}`);
    };

    const client = new GitHubPublisherClient(baseSettings, mockHttp);
    const res = await client.testConnection();
    expect(res).toEqual({
      repoFullName: 'alice/monograph',
      branch: 'main',
      headSha: 'abcdef123456',
      canPush: true,
    });
  });
});
