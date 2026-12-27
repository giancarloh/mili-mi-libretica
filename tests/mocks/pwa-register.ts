export function registerSW(_opts?: {
  immediate?: boolean;
  onNeedRefresh?: () => void;
  onOfflineReady?: () => void;
}): () => Promise<void> {
  return async () => {};
}
