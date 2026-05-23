import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Currency, Theme } from '@/types/db';
import { ApiKeySection } from './components/ApiKeySection';
import { CurrencySection } from './components/CurrencySection';
import { RiskSection } from './components/RiskSection';
import { ThemeSection } from './components/ThemeSection';
import { useSettingsData } from './hooks/useSettingsData';

const APP_VERSION = '0.1.0'; // đồng nhất với package.json/tauri.conf.json

/**
 * Màn hình Cài đặt — currency, risk mặc định, theme, Claude API key.
 *
 * Pattern: local form state copy từ DB khi load xong; mỗi field đổi → autosave qua
 * `save(patch)`. KHÔNG có nút "Lưu" để giảm friction; tradeoff: lỗi network/DB sẽ
 * hiển thị toast và revert UI về state DB.
 */
export function Settings() {
  const navigate = useNavigate();
  const { settings, isLoading, error, save } = useSettingsData();

  // Local state để input không lag khi user gõ; sync khi settings load xong.
  const [currency, setCurrency] = useState<Currency>('USD');
  const [riskPct, setRiskPct] = useState(1);
  const [theme, setTheme] = useState<Theme>('light');
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState(false);

  useEffect(() => {
    if (settings) {
      setCurrency(settings.currency);
      setRiskPct(settings.default_risk_pct);
      setTheme(settings.theme);
      setApiKey(settings.claude_api_key);
    }
  }, [settings]);

  useEffect(() => {
    if (!savedToast) return;
    const t = setTimeout(() => setSavedToast(false), 1500);
    return () => clearTimeout(t);
  }, [savedToast]);

  const autosave = async (
    patch: Parameters<typeof save>[0],
    revert: () => void,
  ): Promise<void> => {
    setSaving(true);
    setSaveError(null);
    try {
      await save(patch);
      setSavedToast(true);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Không lưu được cài đặt');
      revert();
    } finally {
      setSaving(false);
    }
  };

  const handleCurrency = (next: Currency) => {
    const prev = currency;
    setCurrency(next);
    void autosave({ currency: next }, () => setCurrency(prev));
  };

  const handleRisk = (next: number) => {
    const prev = riskPct;
    setRiskPct(next);
    void autosave({ default_risk_pct: next }, () => setRiskPct(prev));
  };

  const handleTheme = (next: Theme) => {
    const prev = theme;
    setTheme(next);
    void autosave({ theme: next }, () => setTheme(prev));
  };

  // API key autosave có debounce nhẹ vì user gõ dài
  useEffect(() => {
    if (!settings) return;
    if (apiKey === settings.claude_api_key) return;
    const handle = setTimeout(() => {
      void autosave({ claude_api_key: apiKey }, () =>
        setApiKey(settings.claude_api_key),
      );
    }, 500);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="flex items-center gap-2 border-b border-border px-3 py-3">
        <button
          type="button"
          aria-label="Quay lại"
          onClick={() => navigate(-1)}
          className="rounded-md p-2 text-ink-secondary transition-colors hover:bg-surface-secondary hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-info"
        >
          <ArrowLeft size={20} aria-hidden />
        </button>
        <h1 className="text-body font-medium text-ink">Cài đặt</h1>
      </header>

      <main className="flex-1 space-y-6 px-5 py-4">
        {error && !settings && (
          <div className="rounded-md bg-bearish-bg px-3 py-2.5">
            <p className="text-[13px] text-bearish">{error}</p>
          </div>
        )}
        {isLoading && !settings && (
          <p className="text-center text-label text-ink-secondary">Đang tải cài đặt…</p>
        )}
        {settings && (
          <>
            <CurrencySection value={currency} onChange={handleCurrency} disabled={saving} />
            <RiskSection value={riskPct} onChange={handleRisk} disabled={saving} />
            <ThemeSection value={theme} onChange={handleTheme} disabled={saving} />
            <ApiKeySection value={apiKey} onChange={setApiKey} disabled={saving} />

            {saveError && (
              <div className="rounded-md bg-bearish-bg px-3 py-2.5">
                <p className="text-[13px] text-bearish">{saveError}</p>
              </div>
            )}

            <AboutSection />
          </>
        )}
      </main>

      {savedToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-md bg-ink px-4 py-2 text-label text-surface shadow-lg"
        >
          Đã lưu
        </div>
      )}
    </div>
  );
}

function AboutSection() {
  return (
    <section className="border-t border-border pt-5">
      <h2 className="mb-1.5 text-label font-medium text-ink">Về NoteTrading</h2>
      <p className="text-[11px] text-ink-tertiary">
        Phiên bản {APP_VERSION} · Local-first · Dữ liệu lưu trong máy bạn
      </p>
    </section>
  );
}
