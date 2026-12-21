import type { ProductExperiencePreview } from '@/types/product';

const MAX_POLLS = 60;

function waitForNextPoll(signal: AbortSignal) {
  return new Promise<void>(resolve => {
    const timer = setTimeout(finish, 2000);
    function finish() {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }
    signal.addEventListener('abort', finish);
  });
}

/** 创建响应也可能已经完成；后续请求始终使用创建时的预览 ID。 */
export async function pollTryOnPreview(
  created: ProductExperiencePreview,
  getPreview: (previewId: number) => Promise<ProductExperiencePreview>,
  signal: AbortSignal,
) {
  let preview = created;
  for (let polls = 0; !signal.aborted; polls += 1) {
    if (preview.status === 'succeeded' && preview.preview_url) return preview.preview_url;
    if (preview.status === 'failed') {
      throw new Error(preview.error_code ? `换装失败：${preview.error_code}` : '换装失败，请重试。');
    }
    if (polls === MAX_POLLS) return null;
    await waitForNextPoll(signal);
    if (signal.aborted) return null;
    preview = await getPreview(created.preview_id);
  }
  return null;
}
