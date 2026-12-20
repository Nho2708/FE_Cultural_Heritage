import { clipLabel, embedPlayerUrl, isThreeJsResource, resolveFileUrl, resourcesOf, RESOURCE_TYPE_LABEL } from '@dsvhvn/dung-chung';
import type { StudentResource } from '@dsvhvn/dung-chung/api';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';
import { Photo } from '../components/Heritage';
import { Button, Txt } from '../components/ui';
import { embedResourceUrl } from '@dsvhvn/dung-chung/embed';
import { API_BASE_URL, WEB_BASE_URL } from '../config/env';
import type { AudioPlayer, AudioPlayerFactory } from '../speech/audioNarrator';
import { expoAudioPlayer } from '../speech/expoAudioPlayer';
import { useTheme } from '../theme/ThemeProvider';

// Học liệu của câu hỏi và phần bài học trong app học sinh: ảnh (kèm chữ thay thế cho trình đọc màn hình), âm thanh phát bằng expo-audio đúng đoạn thầy cô
// chọn, video và mô hình 3D mở ở màn hình riêng (trang nhúng của web học tập trong WebView, vì app không có trình phát video và trình vẽ 3D gốc), video ở trang
// ngoài (YouTube...) mở bằng trình duyệt. Không gì tự phát. Câu, phần của máy chủ cũ không có `resources` thì không hiện gì.

/** Địa chỉ mở được của tệp trong kho (`/files/...` ghép với máy chủ API). */
export function absoluteUrl(url: string | null | undefined): string | null {
  return resolveFileUrl(url, API_BASE_URL);
}

/** Tham số gửi sang màn hình học liệu (expo-router chỉ nhận chuỗi). */
export function resourceRouteParams(resource: StudentResource): Record<string, string> {
  const params: Record<string, string> = { loai: resource.type, tep: absoluteUrl(resource.url) ?? resource.url, ten: resource.title };
  const poster = absoluteUrl(resource.posterUrl);
  if (poster) params.anh = poster;
  if (resource.startSecond !== null && resource.startSecond !== undefined) params.tu = String(resource.startSecond);
  if (resource.endSecond !== null && resource.endSecond !== undefined) params.den = String(resource.endSecond);
  if (resource.cameraOrbit) params.goc = resource.cameraOrbit;
  if (resource.altText) params.moTa = resource.altText;
  // Mô hình dựng bằng Three.js không có tệp: gửi cấu hình để trang nhúng vẽ.
  if (isThreeJsResource(resource)) {
    params.dinhDang = 'THREEJS';
    params.canh = resource.sceneConfigJson ?? '';
  }
  return params;
}

/** Tham số của màn hình học liệu. */
export type ResourceRouteParams = { loai?: string; tep?: string; anh?: string; tu?: string; den?: string; goc?: string; ten?: string; moTa?: string; dinhDang?: string; canh?: string };

const toSecond = (value: string | undefined): number | null => (value && /^\d{1,6}$/.test(value) ? Number(value) : null);

/** Địa chỉ trang nhúng từ tham số của màn hình; null khi thiếu tệp hay loại không xem ở đây được. */
export function resourcePageUrl(params: ResourceRouteParams): string | null {
  const type = params.loai;
  if (type !== 'VIDEO' && type !== 'MODEL_3D') return null;
  const threeJs = type === 'MODEL_3D' && params.dinhDang === 'THREEJS' && Boolean(params.canh);
  if (!threeJs && !/^https?:\/\//i.test(params.tep ?? '')) return null;
  return embedResourceUrl(WEB_BASE_URL, {
    type,
    url: params.tep ?? '',
    posterUrl: params.anh ?? null,
    startSecond: toSecond(params.tu),
    endSecond: toSecond(params.den),
    cameraOrbit: params.goc ?? null,
    title: params.ten ?? '',
    altText: params.moTa ?? null,
    fileFormat: threeJs ? 'THREEJS' : null,
    sceneConfigJson: threeJs ? params.canh : null,
  });
}

function Caption({ resource }: { resource: StudentResource }) {
  const { t } = useTranslation();
  const clip = resource.type === 'AUDIO' || resource.type === 'VIDEO' ? clipLabel(resource.startSecond, resource.endSecond) : null;
  return (
    <View style={{ gap: 2 }}>
      <Txt variant="label">
        {resource.title}
        {clip ? ` · ${clip}` : ''}
      </Txt>
      {resource.credit ? <Txt variant="caption">{t('hs.resource.credit', { credit: resource.credit })}</Txt> : null}
    </View>
  );
}

/** Trình phát âm thanh: bấm phát mới tạo trình phát; phát từ giây bắt đầu, tới giây kết thúc thì dừng và lần sau phát lại từ đầu đoạn. */
function AudioResource({ resource, createPlayer }: { resource: StudentResource; createPlayer: AudioPlayerFactory }) {
  const { t } = useTranslation();
  const player = useRef<AudioPlayer | null>(null);
  const atEnd = useRef(true);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const startMs = (resource.startSecond ?? 0) * 1000;
  const endMs = resource.endSecond !== null && resource.endSecond !== undefined ? resource.endSecond * 1000 : null;

  useEffect(
    () => () => {
      player.current?.release();
      player.current = null;
    },
    [],
  );

  const toggle = () => {
    if (playing) {
      player.current?.pause();
      setPlaying(false);
      return;
    }
    const url = absoluteUrl(resource.url);
    if (!url) {
      setFailed(true);
      return;
    }
    if (!player.current) {
      player.current = createPlayer(url, (status) => {
        if (status.error) {
          setFailed(true);
          setPlaying(false);
          return;
        }
        if (status.finished || (endMs !== null && status.positionMs >= endMs)) {
          player.current?.pause();
          atEnd.current = true;
          setPlaying(false);
        }
      });
    }
    if (atEnd.current) {
      player.current.seekTo(startMs);
      atEnd.current = false;
    }
    player.current.play();
    setPlaying(true);
  };

  return (
    <View style={{ gap: 6 }}>
      <Button
        label={playing ? t('hs.resource.pause') : t('hs.resource.play')}
        icon={playing ? '❚❚' : '▶'}
        variant="secondary"
        onPress={toggle}
        accessibilityLabel={playing ? t('hs.resource.pauseLabel', { title: resource.title }) : t('hs.resource.playLabel', { title: resource.title })}
        accessibilityState={{ selected: playing }}
        style={{ alignSelf: 'flex-start' }}
      />
      {failed ? <Txt variant="caption">{t('hs.resource.audioError')}</Txt> : null}
    </View>
  );
}

export function ResourceItem({ resource, createPlayer = expoAudioPlayer }: { resource: StudentResource; createPlayer?: AudioPlayerFactory }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const router = useRouter();
  const label = `${RESOURCE_TYPE_LABEL[resource.type]}: ${resource.title}`;

  let body: React.ReactNode;
  if (resource.type === 'IMAGE') {
    body = (
      <View accessible accessibilityRole="image" accessibilityLabel={resource.altText ?? resource.title}>
        <Photo url={resource.url} width={960} height={190} style={{ borderRadius: theme.radius.card }} />
      </View>
    );
  } else if (resource.embed && (resource.type === 'AUDIO' || resource.type === 'VIDEO')) {
    const target = embedPlayerUrl(resource.url, resource.startSecond, resource.endSecond) ?? absoluteUrl(resource.url);
    body = (
      <View style={{ gap: 6 }}>
        <Txt variant="caption">{t('hs.resource.externalNote')}</Txt>
        <Button
          label={t('hs.resource.openExternal')}
          variant="secondary"
          onPress={() => {
            if (target) void Linking.openURL(target).catch(() => undefined);
          }}
          disabled={!target}
          accessibilityLabel={t('hs.resource.openExternalLabel', { title: resource.title })}
          style={{ alignSelf: 'flex-start' }}
        />
      </View>
    );
  } else if (resource.type === 'AUDIO') {
    body = <AudioResource resource={resource} createPlayer={createPlayer} />;
  } else {
    const video = resource.type === 'VIDEO';
    body = (
      <View style={{ gap: 6 }}>
        {resource.posterUrl ? (
          <View accessible accessibilityRole="image" accessibilityLabel={resource.altText ?? resource.title}>
            <Photo url={resource.posterUrl} width={960} height={170} style={{ borderRadius: theme.radius.card }} />
          </View>
        ) : null}
        <Button
          label={video ? t('hs.resource.openVideo') : t('hs.resource.openModel')}
          icon={video ? '▶' : undefined}
          variant="secondary"
          onPress={() => router.push({ pathname: '/hoc-lieu', params: resourceRouteParams(resource) })}
          accessibilityLabel={video ? t('hs.resource.openVideoLabel', { title: resource.title }) : t('hs.resource.openModelLabel', { title: resource.title })}
          style={{ alignSelf: 'flex-start' }}
        />
      </View>
    );
  }

  return (
    <View style={{ gap: 6 }} accessibilityLabel={label} testID={`hoc-lieu-${resource.id}`}>
      {body}
      <Caption resource={resource} />
    </View>
  );
}

/** Các học liệu theo thứ tự; không có học liệu (kể cả dữ liệu cũ không có trường) thì không vẽ gì. */
export function ResourceList({ resources, createPlayer }: { resources: StudentResource[] | null | undefined; createPlayer?: AudioPlayerFactory }) {
  const { t } = useTranslation();
  const items = resourcesOf({ resources });
  if (items.length === 0) return null;
  return (
    <View style={{ gap: 12 }} accessibilityLabel={t('hs.resource.listLabel')}>
      {items.map((resource) => (
        <ResourceItem key={resource.id} resource={resource} createPlayer={createPlayer} />
      ))}
    </View>
  );
}
