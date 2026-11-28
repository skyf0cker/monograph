export async function requestUrl(): Promise<never> {
  throw new Error('obsidian.requestUrl mock was called without an injected http adapter.');
}
