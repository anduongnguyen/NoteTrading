import { useEffect, useState } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { initializeApp } from './lib/db/init';
import { Home } from './screens/Home';
import { Step1Style } from './screens/NewTrade/Step1Style';
import { Step2Trend } from './screens/NewTrade/Step2Trend';
import { Step3Timeframes } from './screens/NewTrade/Step3Timeframes';
import { Step4Decision } from './screens/NewTrade/Step4Decision';
import { Step5Capital } from './screens/NewTrade/Step5Capital';
import { Onboarding } from './screens/Onboarding';

// HashRouter (không phải BrowserRouter) — tránh lỗi 404 khi reload trong Tauri,
// nơi app phục vụ qua custom protocol thay vì web server.

type InitState =
  | { status: 'loading' }
  | { status: 'ready'; isFirstRun: boolean }
  | { status: 'error'; message: string };

/** Màn hình placeholder — sẽ được thay bằng screen thật ở các bước MVP tiếp theo. */
function Placeholder({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-2 p-6 text-center">
      <h1 className="text-heading font-medium text-ink">{title}</h1>
      <p className="text-body text-ink-secondary">{description}</p>
      <span className="mt-2 rounded-pill bg-surface-secondary px-3 py-1 text-label text-ink-tertiary">
        Màn hình placeholder — chưa triển khai
      </span>
    </div>
  );
}

/** Hiển thị trong lúc khởi tạo database. */
function LoadingScreen() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <div
        className="h-8 w-8 animate-spin rounded-pill border-2 border-border border-t-ink"
        aria-hidden
      />
      <p className="text-body text-ink-secondary">Đang khởi tạo dữ liệu…</p>
    </div>
  );
}

/** Hiển thị khi khởi tạo database thất bại. */
function ErrorScreen({ message }: { message: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-2 p-6 text-center">
      <h1 className="text-heading font-medium text-bearish">Không khởi tạo được ứng dụng</h1>
      <p className="text-body text-ink-secondary">{message}</p>
      <p className="mt-2 text-label text-ink-tertiary">Vui lòng khởi động lại app.</p>
    </div>
  );
}

/** Bảng định tuyến — route mặc định phụ thuộc đây có phải lần chạy đầu hay không. */
function AppRoutes({ isFirstRun }: { isFirstRun: boolean }) {
  const landing = isFirstRun ? '/onboarding' : '/home';
  return (
    <Routes>
      <Route path="/" element={<Navigate to={landing} replace />} />
      <Route path="/onboarding" element={<Onboarding />} />
      <Route path="/home" element={<Home />} />
      <Route path="/trade/new/step1" element={<Step1Style />} />
      <Route path="/trade/new/step2" element={<Step2Trend />} />
      <Route path="/trade/new/step3" element={<Step3Timeframes />} />
      <Route path="/trade/new/step4" element={<Step4Decision />} />
      <Route path="/trade/new/step5" element={<Step5Capital />} />
      <Route
        path="/history"
        element={<Placeholder title="Lịch sử lệnh" description="Danh sách lệnh kèm bộ lọc" />}
      />
      <Route
        path="/stats"
        element={<Placeholder title="Thống kê" description="Đường cong vốn, win rate, R:R" />}
      />
      <Route
        path="/capital"
        element={<Placeholder title="Quản lý vốn" description="Nạp / rút và lịch sử dòng tiền" />}
      />
      <Route
        path="/settings"
        element={<Placeholder title="Cài đặt" description="Cấu hình app, API key Claude" />}
      />
      <Route path="*" element={<Navigate to={landing} replace />} />
    </Routes>
  );
}

/** Root component — khởi tạo DB rồi định tuyến giữa các màn hình chính. */
export function App() {
  const [init, setInit] = useState<InitState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    initializeApp()
      .then((result) => {
        if (!cancelled) setInit({ status: 'ready', isFirstRun: result.isFirstRun });
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const message = err instanceof Error ? err.message : String(err);
          setInit({ status: 'error', message });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <HashRouter>
      <div className="mx-auto min-h-screen w-full max-w-[480px] bg-surface">
        {init.status === 'loading' && <LoadingScreen />}
        {init.status === 'error' && <ErrorScreen message={init.message} />}
        {init.status === 'ready' && <AppRoutes isFirstRun={init.isFirstRun} />}
      </div>
    </HashRouter>
  );
}
