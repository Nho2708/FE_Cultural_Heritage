import type { EmbedMessage } from '@dsvhvn/dung-chung/embed';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, View } from 'react-native';
import { Button, EmptyState, Txt } from '../src/components/ui';
import { EmbedWebView } from '../src/embed/EmbedWebView';
import { resourcePageUrl, type ResourceRouteParams } from '../src/hocsinh/Resources';
import { useTheme } from '../src/theme/ThemeProvider';

// Xem một video hay mô hình 3D của câu hỏi, phần bài học: trang học liệu nhúng của web học tập (trình phát video đúng đoạn thầy cô chọn, trình xem 3D đúng
// góc nhìn) mở trong WebView. Không mở được (mạng, máy không vẽ được 3D) thì báo và cho mở tệp bằng trình duyệt.

export default function ResourcePage() {
  const params = useLocalSearchParams<ResourceRouteParams>();
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const url = resourcePageUrl(params);
  const model = params.loai === 'MODEL_3D';

  const onMessage = useCallback((message: EmbedMessage) => {
    if (message.type === 'model-progress') setProgress(message.fraction);
    else if (message.type === 'model-loaded') setLoaded(true);
    else if (message.type === 'model-error') setFailed(true);
  }, []);

  if (failed || !url) {
    const file = params.tep && /^https?:\/\//i.test(params.tep) ? params.tep : null;
    return (
      <View style={[styles.fill, styles.center, { backgroundColor: theme.color.background, padding: theme.spacing.inline, gap: theme.spacing.block }]}>
        <EmptyState message={t('hs.resource.unavailable')} />
        {params.moTa ? <Txt style={{ textAlign: 'center' }}>{params.moTa}</Txt> : null}
        {file ? (
          <Button
            label={t('hs.resource.openExternal')}
            onPress={() => void Linking.openURL(file).catch(() => undefined)}
            accessibilityLabel={t('hs.resource.openExternalLabel', { title: params.ten ?? '' })}
            style={{ alignSelf: 'center' }}
          />
        ) : null}
        <Button label={t('hs.common.back')} variant="secondary" onPress={() => router.back()} style={{ alignSelf: 'center' }} />
      </View>
    );
  }

  return (
    <View style={[styles.fill, { backgroundColor: theme.color.background }]}>
      <View style={styles.fill}>
        <EmbedWebView url={url} label={params.ten || t('hs.resource.screenTitle')} onMessage={onMessage} onFail={() => setFailed(true)} />
        {model && !loaded && progress > 0 ? (
          <View
            style={[styles.progress, { backgroundColor: theme.color.primary, width: `${Math.round(progress * 100)}%` }]}
            accessibilityRole="progressbar"
            accessibilityLabel={t('hs.resource.loadingModel')}
            accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}
          />
        ) : null}
      </View>
      {params.ten ? (
        <View style={{ padding: theme.spacing.inline }}>
          <Txt variant="label">{params.ten}</Txt>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { justifyContent: 'center' },
  progress: { position: 'absolute', left: 0, top: 0, height: 4 },
});
