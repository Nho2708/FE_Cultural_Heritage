import type { PublicEventVerification } from '@dsvhvn/dung-chung/api';
import { themeForLevel } from '@dsvhvn/dung-chung/theme';
import { I18nextProvider } from 'react-i18next';
import { Linking } from 'react-native';
import { act, create } from 'react-test-renderer';
import { createI18n } from '../i18n';
import { ThemeContext } from '../theme/ThemeProvider';
import { EventVerification } from './EventVerification';

// Nhãn "Đã thẩm định" trên dòng thời gian của app: đủ năm ngôn ngữ, nguồn có đường dẫn thì mở trình duyệt, máy chủ cũ không trả trường thì không hiện gì.

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));

const VERIFIED: PublicEventVerification = {
  verifiedAt: '2026-12-10T03:00:00Z',
  sources: [
    { title: 'Đại Nam thực lục', url: null },
    { title: 'Hồ sơ UNESCO', url: 'https://whc.unesco.org/en/list/678' },
  ],
};

async function render(verification: PublicEventVerification | null | undefined, language: Parameters<typeof createI18n>[0] = 'vi') {
  let tree!: ReturnType<typeof create>;
  await act(async () => {
    tree = create(
      <I18nextProvider i18n={createI18n(language)}>
        <ThemeContext.Provider value={themeForLevel(null)}>
          <EventVerification verification={verification} />
        </ThemeContext.Provider>
      </I18nextProvider>,
    );
  });
  return tree;
}

it.each([
  ['vi', 'Đã thẩm định'],
  ['en', 'Verified'],
  ['ko', '검증 완료'],
  ['zh-Hans', '已核实'],
  ['ja', '検証済み'],
] as const)('nhãn theo ngôn ngữ %s kèm tên nguồn giữ nguyên', async (language, label) => {
  const text = JSON.stringify((await render(VERIFIED, language)).toJSON());
  expect(text).toContain(label);
  expect(text).toContain('Đại Nam thực lục');
  expect(text).toContain('Hồ sơ UNESCO');
});

it('chạm nguồn có đường dẫn thì mở trình duyệt', async () => {
  const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  const tree = await render(VERIFIED);
  const links = tree.root.findAll((node) => node.props.accessibilityRole === 'link' && typeof node.props.onPress === 'function');
  await act(async () => links[0]!.props.onPress());
  expect(open).toHaveBeenCalledWith('https://whc.unesco.org/en/list/678');
});

it('chưa thẩm định hoặc máy chủ cũ thì không hiện gì', async () => {
  expect((await render(null)).toJSON()).toBeNull();
  expect((await render(undefined)).toJSON()).toBeNull();
});
