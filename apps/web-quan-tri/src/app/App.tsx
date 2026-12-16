import { ThemeProvider } from '@dsvhvn/dung-chung/theme';
import { ToastProvider } from '@dsvhvn/dung-chung/ui';
import { ResourceUrlProvider } from '@dsvhvn/dung-chung/resource';
import { QueryClientProvider } from '@tanstack/react-query';
import { originOf, servePreviewToken } from '@dsvhvn/dung-chung/auth';
import { useEffect, useState } from 'react';
import { RouterProvider } from 'react-router/dom';
import { LEARNING_WEB_URL } from '../config/env';
import { fileUrl } from '../lib/fileUrl';
import { AuthProvider } from '../lib/auth/AuthProvider';
import { sessionStore } from '../lib/auth/session';
import { createQueryClient } from './queryClient';
import { createAppRouter } from './router';

/**
 * Token cho tab xem trước bản nháp: chỉ quản trị hệ thống đang đăng nhập, chỉ cho cửa sổ do chính trang này vừa mở và chỉ gửi
 * tới đúng nguồn gốc web học tập (xem dung-chung/auth/previewToken).
 */
function usePreviewTokenServer() {
  useEffect(() => {
    const learningOrigin = originOf(LEARNING_WEB_URL);
    if (!learningOrigin) return;
    return servePreviewToken({
      learningOrigin,
      getToken: () => {
        const session = sessionStore.getSession();
        return session?.user.role === 'ADMIN' ? session.accessToken : null;
      },
    });
  }, []);
}

/** Học liệu tải lên kho tệp có đường dẫn `/files/...` tương đối so với máy chủ API. */
const resolveResourceUrl = (url: string) => fileUrl(url) ?? url;

export function App() {
  usePreviewTokenServer();
  const [queryClient] = useState(createQueryClient);
  const [router] = useState(createAppRouter);
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultMode="light">
        <ToastProvider>
          <AuthProvider>
            <ResourceUrlProvider resolve={resolveResourceUrl}>
              <RouterProvider router={router} />
            </ResourceUrlProvider>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
