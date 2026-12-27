import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

export function usePwaUpdate(): { updateAvailable: boolean; applyUpdate: () => void } {
  const [updateFn, setUpdateFn] = useState<(() => Promise<void>) | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    const triggerUpdate = registerSW({
      immediate: true,
      onNeedRefresh() {
        setUpdateFn(() => triggerUpdate);
      },
    });
  }, []);

  return {
    updateAvailable: updateFn !== null,
    applyUpdate: () => {
      if (updateFn) void updateFn();
    },
  };
}
