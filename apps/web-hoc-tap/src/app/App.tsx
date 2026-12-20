import { resolveFileUrl } from '@dsvhvn/dung-chung';
import { SpeechNotice } from '@dsvhvn/dung-chung/lesson';
import { ResourceUrlProvider } from '@dsvhvn/dung-chung/resource';
import { ThemeProvider } from '@dsvhvn/dung-chung/theme';
import { ToastProvider } from '@dsvhvn/dung-chung/ui';
import { QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { RouterProvider } from 'react-router/dom';
import { LanguageProvider } from '../i18n/LanguageProvider';
import { AuthProvider } from '../lib/auth/AuthProvider';
import { API_BASE_URL } from '../config/env';
import { createQueryClient } from './queryClient';
import { createAppRouter } from './router';

/** Học liệu tải lên kho tệp có đường dẫn `/files/...` tương đối so với máy chủ API. */
const resolveResourceUrl = (url: string) => resolveFileUrl(url, API_BASE_URL) ?? url;

export function App() {
  const [queryClient] = useState(createQueryClient);
  const [router] = useState(createAppRouter);
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultMode="light">
        <ToastProvider>
          <AuthProvider>
            <LanguageProvider>
              <ResourceUrlProvider resolve={resolveResourceUrl}>
                <RouterProvider router={router} />
              </ResourceUrlProvider>
              <SpeechNotice />
            </LanguageProvider>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
