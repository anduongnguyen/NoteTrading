import { useCallback, useEffect, useState } from 'react';
import { getSettings, updateSettings } from '@/lib/db/repositories/settingsRepo';
import type { UserSettings } from '@/types/db';

export type SettingsPatch = Partial<
  Omit<UserSettings, 'id' | 'created_at' | 'updated_at'>
>;

export interface UseSettingsDataResult {
  settings: UserSettings | null;
  isLoading: boolean;
  error: string | null;
  /** Lưu vào DB + refetch. Trả về thông báo tiếng Việt nếu lỗi để consumer hiển thị. */
  save: (patch: SettingsPatch) => Promise<void>;
}

/** Fetch + update user_settings. State ở caller (form chứa local state). */
export function useSettingsData(): UseSettingsDataResult {
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fetchId, setFetchId] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    void (async () => {
      try {
        const s = await getSettings();
        if (cancelled) return;
        setSettings(s);
        setIsLoading(false);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
        setIsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchId]);

  const save = useCallback(async (patch: SettingsPatch) => {
    await updateSettings(patch);
    setFetchId((x) => x + 1);
  }, []);

  return { settings, isLoading, error, save };
}
