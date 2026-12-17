import type { PublicEvent } from '@dsvhvn/dung-chung/api';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, View } from 'react-native';
import { Badge, Txt } from '../components/ui';
import { useTheme } from '../theme/ThemeProvider';

// Nhãn "Đã thẩm định" của sự kiện trên dòng thời gian kèm nguồn đối chiếu (tên nguồn là tên riêng, giữ nguyên ở mọi ngôn ngữ; nguồn có đường dẫn thì chạm để mở
// trình duyệt). Sự kiện chưa được xác nhận hoặc máy chủ cũ không trả trường này thì không hiện gì.

const httpUrl = (url: string | null): string | null => (url && /^https?:\/\//i.test(url) ? url : null);

export function EventVerification({ verification }: { verification: PublicEvent['verification'] }) {
  const { t } = useTranslation();
  const theme = useTheme();
  if (!verification) return null;
  const sources = (verification.sources ?? []).filter((source) => source.title?.trim() || httpUrl(source.url));
  return (
    <View style={{ gap: 4 }} testID="tham-dinh">
      <Badge label={`✓ ${t('timeline.verified')}`} tone="success" />
      {sources.length > 0 ? <Txt variant="caption">{t('timeline.verifiedSources')}</Txt> : null}
      {sources.map((source, index) => {
        const url = httpUrl(source.url);
        const title = source.title?.trim() || url || '';
        if (!url) {
          return (
            <Txt key={index} variant="caption">
              {title}
            </Txt>
          );
        }
        return (
          <Pressable
            key={index}
            accessibilityRole="link"
            accessibilityLabel={title}
            hitSlop={8}
            onPress={() => void Linking.openURL(url).catch(() => undefined)}
            style={{ paddingVertical: 4 }}
          >
            <Txt variant="caption" color={theme.color.primary} style={{ textDecorationLine: 'underline' }}>
              {title}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}
