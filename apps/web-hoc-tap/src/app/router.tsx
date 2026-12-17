import type { ReactNode } from 'react';
import { createBrowserRouter, type RouteObject } from 'react-router';
import { RequireAccess } from '../access/RequireAccess';
import { SCREENS, screen, type ScreenKey } from '../access/screens';
import { FullScreenLayout, MainLayout, RootLayout } from '../components/layout/Layouts';
import { EmbedDirectionsPage } from '../embed/EmbedDirectionsPage';
import { EmbedLayout } from '../embed/EmbedLayout';
import { EmbedIntroVideoPage } from '../embed/EmbedIntroVideoPage';
import { EmbedMapPage } from '../embed/EmbedMapPage';
import { EmbedModelPage } from '../embed/EmbedModelPage';
import { EmbedResourcePage } from '../embed/EmbedResourcePage';
import { ChangePasswordPage } from '../pages/ChangePasswordPage';
import { NotFoundPage, RouteErrorPage } from '../pages/errors/ErrorPages';
import { GuestHistoryPage } from '../pages/GuestHistoryPage';
import { HeritageDetailPage } from '../pages/HeritageDetailPage';
import { HeritagePreviewPage } from '../pages/HeritagePreviewPage';
import { EnterCodePage } from '../pages/EnterCodePage';
import { NotificationsPage } from '../pages/NotificationsPage';
import { HomePage } from '../pages/HomePage';
import { DemoMultimediaQuizPage } from '../pages/DemoMultimediaQuizPage';
import { LearnHomePage } from '../pages/LearnHomePage';
import { LessonPage } from '../pages/LessonPage';
import { LoginPage } from '../pages/LoginPage';
import { MapPage } from '../pages/MapPage';
import { PendingScreen } from '../pages/PendingScreen';
import { ProfilePage } from '../pages/ProfilePage';
import { ProgressPage } from '../pages/ProgressPage';
import { ResultPage } from '../pages/ResultPage';
import { SearchPage } from '../pages/SearchPage';
import { TakeQuizPage } from '../pages/TakeQuizPage';
import { TimelinePage } from '../pages/TimelinePage';
import { LazyAboutPage, LazyAlbumPage, LazyForSchoolsPage, LazyPrivacyPage } from './lazyPages';
import type { RouteHandle } from './routeHandle';

// Khung route của web học tập: khám phá công khai (`/`, `/di-san`, `/ban-do`, `/dong-thoi-gian`, `/gioi-thieu`,
// `/nha-truong`, `/chinh-sach-quyen-rieng-tu`) và khu học của học
// sinh (`/dang-nhap`, `/doi-mat-khau`, `/hoc`, `/hoc/album`, `/nhap-ma`, `/bai-hoc/...`, `/ket-qua/...`, `/tien-do`, `/ho-so`). Mỗi route lấy
// đường dẫn và quyền từ SCREENS; màn hình chưa dựng hiện PendingScreen với đúng guard.

/** Màn hình đã dựng trong bản khung. */
const BUILT: Partial<Record<ScreenKey, ReactNode>> = {
  home: <HomePage />,
  search: <SearchPage />,
  map: <MapPage />,
  heritage: <HeritageDetailPage />,
  heritagePreview: <HeritagePreviewPage />,
  guestHistory: <GuestHistoryPage />,
  timeline: <TimelinePage />,
  about: <LazyAboutPage />,
  forSchools: <LazyForSchoolsPage />,
  privacy: <LazyPrivacyPage />,
  login: <LoginPage />,
  changePassword: <ChangePasswordPage />,
  learnHome: <LearnHomePage />,
  album: <LazyAlbumPage />,
  enterCode: <EnterCodePage />,
  notifications: <NotificationsPage />,
  lesson: <LessonPage />,
  takeQuiz: <TakeQuizPage />,
  result: <ResultPage />,
  progress: <ProgressPage />,
  profile: <ProfilePage />,
};

function screenRoutes(filter: (fullScreen: boolean) => boolean): RouteObject[] {
  return SCREENS.filter((s) => s.path !== null && filter('fullScreen' in s && s.fullScreen)).flatMap((s) => {
    const target = screen(s.key);
    const element = <RequireAccess screen={target}>{BUILT[s.key] ?? <PendingScreen screen={target} />}</RequireAccess>;
    const paths = [target.path, ...(target.aliases ?? [])].filter((path): path is string => path !== null);
    const handle: RouteHandle = { area: s.area, hideFooter: 'hideFooter' in s && s.hideFooter };
    return paths.map((path): RouteObject => (path === '/' ? { index: true, element, handle } : { path, element, handle }));
  });
}

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <RootLayout />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        element: <MainLayout />,
        children: [
          ...screenRoutes((fullScreen) => !fullScreen),
          ...(import.meta.env.DEV ? [{ path: 'demo-quiz-da-phuong-tien', element: <DemoMultimediaQuizPage /> }] : []),
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      { element: <FullScreenLayout />, children: screenRoutes((fullScreen) => fullScreen) },
      // Trang nhúng cho app mobile (WebView): bản đồ, trình xem 3D, video giới thiệu và chỉ đường, công khai, không thanh điều hướng.
      {
        element: <EmbedLayout />,
        children: [
          { path: 'nhung/ban-do', element: <EmbedMapPage /> },
          { path: 'nhung/video-gioi-thieu', element: <EmbedIntroVideoPage /> },
          { path: 'nhung/3d/:slug', element: <EmbedModelPage /> },
          { path: 'nhung/chi-duong/:slug', element: <EmbedDirectionsPage /> },
          { path: 'nhung/hoc-lieu', element: <EmbedResourcePage /> },
        ],
      },
    ],
  },
];

export function createAppRouter() {
  return createBrowserRouter(routes);
}
