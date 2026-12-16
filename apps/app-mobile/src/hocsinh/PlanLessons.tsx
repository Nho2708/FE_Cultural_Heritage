import { Ionicons } from '@expo/vector-icons';
import { orderedPlanLessons, planLessonNote, planLessonState } from '@dsvhvn/dung-chung';
import type { StudentPlanLesson } from '@dsvhvn/dung-chung/api';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Badge, Button, Card, Section, Txt, styles as ui } from '../components/ui';
import { useTheme } from '../theme/ThemeProvider';

// Bài thầy cô đã giao cho lớp em theo thứ tự kế hoạch dạy học (trang học cấp 2, 3). Bài cần học xong bài trước có ổ khóa và tên bài trước,
// bài chưa tới giờ mở có giờ mở; hai loại này không có nút mở. Bài em đã mở có nút "Mở bài", bài chưa mở lần nào thì em nhập mã thầy cô đưa.
// Máy chủ cũ không trả danh sách thì khối này không hiện.

function Row({ lesson, index, level, onOpen }: { lesson: StudentPlanLesson; index: number; level: 2 | 3; onOpen: (code: string | null) => void }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const state = planLessonState(lesson);
  const closed = state === 'locked' || state === 'notOpen';
  const title = lesson.title ?? t('hs.lesson.title');
  return (
    <Card>
      <View
        style={[ui.row, { padding: level === 3 ? 10 : 14, gap: 12, opacity: closed ? 0.8 : 1 }]}
        accessible={closed}
        accessibilityLabel={closed ? `${title}. ${planLessonNote(lesson)}` : undefined}
      >
        <View style={{ width: 32, alignItems: 'center' }}>
          {state === 'locked' ? (
            <Ionicons name="lock-closed" size={22} color={theme.color.onSurfaceVariant} />
          ) : state === 'done' ? (
            <Ionicons name="checkmark-circle" size={24} color={theme.color.primary} />
          ) : (
            <Txt variant="label" color={closed ? theme.color.onSurfaceVariant : theme.color.primary}>
              {index + 1}
            </Txt>
          )}
        </View>
        <View style={[ui.grow, { gap: 4 }]}>
          <Txt variant="title" numberOfLines={2} color={closed ? theme.color.onSurfaceVariant : undefined}>
            {title}
          </Txt>
          <Txt variant="caption">{planLessonNote(lesson)}</Txt>
          {state === 'done' ? (
            <View style={ui.wrap}>
              <Badge label={t('hs.home.planDone')} tone="success" />
            </View>
          ) : null}
        </View>
        {closed ? null : <Button label={lesson.accessCode ? t('hs.home.openLesson') : t('hs.home.enterCode')} variant="secondary" onPress={() => onOpen(lesson.accessCode)} />}
      </View>
    </Card>
  );
}

export function PlanLessons({ lessons, level, onOpen }: { lessons: readonly StudentPlanLesson[] | null | undefined; level: 2 | 3; onOpen: (code: string | null) => void }) {
  const { t } = useTranslation();
  const ordered = orderedPlanLessons(lessons);
  if (ordered.length === 0) return null;
  return (
    <Section title={t('hs.home.planLessons')}>
      <Txt variant="caption" muted>
        {t('hs.home.planHint')}
      </Txt>
      {ordered.map((lesson, index) => (
        <Row key={lesson.lessonId} lesson={lesson} index={index} level={level} onOpen={onOpen} />
      ))}
    </Section>
  );
}
