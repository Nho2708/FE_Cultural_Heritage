import { lazy, Suspense, useMemo, useState, type FormEvent } from 'react';
import { errorMessage, type Generate3dSceneResponse, type HeritageModel } from '@dsvhvn/dung-chung/api';
import {
  getTemplateOption,
  parseSceneConfigJson,
  presetForSlug,
  THREEJS_TEMPLATE_OPTIONS,
  type ProceduralModelConfig,
  type TemplateId,
} from '@dsvhvn/dung-chung/procedural3d';
import { Button, CheckboxField, Icon, InlineMessage, Modal, TextField } from '@dsvhvn/dung-chung/ui';
import { adminModelsApi } from '../../lib/api/endpoints';

const ProceduralHeritage3D = lazy(() => import('@dsvhvn/dung-chung/procedural3d/viewer'));

interface ThreeJsModelDialogProps {
  heritageId: number;
  heritageName: string;
  heritageSlug: string | null;
  model: HeritageModel | null;
  hasVisible: boolean;
  heritagePublished: boolean;
  onSaved: (message: string | null) => void;
  onClose: () => void;
}

const PREVIEW_HINT = 'Kéo để xoay 360°, cuộn chuột để phóng to/thu nhỏ. Kiểm tra kỹ mô hình trước khi bật Hiển thị cho học sinh.';

function initialConfigFor(model: HeritageModel | null, heritageSlug: string | null, heritageName: string): ProceduralModelConfig {
  if (model?.sceneConfigJson) {
    const parsed = parseSceneConfigJson(model.sceneConfigJson, model.title ?? heritageName);
    if (parsed) return parsed;
  }
  const bySlug = presetForSlug(heritageSlug);
  if (bySlug) return bySlug;
  const fallback = structuredClone(THREEJS_TEMPLATE_OPTIONS[0]!.defaultConfig);
  fallback.slug = heritageSlug ?? undefined;
  fallback.title = heritageName || fallback.title;
  return fallback;
}

export function ThreeJsModelDialog({
  heritageId,
  heritageName,
  heritageSlug,
  model,
  hasVisible,
  heritagePublished,
  onSaved,
  onClose,
}: ThreeJsModelDialogProps) {
  const editing = model !== null;
  const [config, setConfig] = useState<ProceduralModelConfig>(() => initialConfigFor(model, heritageSlug, heritageName));
  const [title, setTitle] = useState(() => model?.title ?? config.title);
  const [author, setAuthor] = useState(() => model?.author ?? 'Nhóm thực hiện DiViet');
  const [license, setLicense] = useState(() => model?.license ?? 'Mô hình nhóm tự dựng');
  const [show, setShow] = useState(false);
  const [rawJson, setRawJson] = useState(() => JSON.stringify(initialConfigFor(model, heritageSlug, heritageName), null, 2));
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiResult, setAiResult] = useState<Generate3dSceneResponse | null>(null);
  const [saving, setSaving] = useState(false);

  const selectedOption = useMemo(() => getTemplateOption(config.template), [config.template]);

  const applyConfig = (next: ProceduralModelConfig) => {
    setConfig(next);
    setRawJson(JSON.stringify(next, null, 2));
    setJsonError(null);
  };

  const generateWithAi = async () => {
    setFormError(null);
    setAiBusy(true);
    try {
      const { data } = await adminModelsApi.generate3d(heritageId, { prompt: aiPrompt.trim() || null });
      const parsed = parseSceneConfigJson(data.sceneConfigJson, data.suggestedTitle || heritageName);
      if (!parsed) {
        setFormError('AI trả về cấu hình JSON chưa hợp lệ, vui lòng thử lại.');
        return;
      }
      setAiResult(data);
      applyConfig(parsed);
      if (!editing && data.suggestedTitle) setTitle(data.suggestedTitle);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setAiBusy(false);
    }
  };

  const changeTemplate = (templateId: TemplateId) => {
    const next = structuredClone(getTemplateOption(templateId).defaultConfig);
    next.slug = heritageSlug ?? undefined;
    next.title = title.trim() || next.title;
    applyConfig(next);
    if (!editing) setTitle(next.title);
  };

  const updateParam = <K extends keyof ProceduralModelConfig['params']>(key: K, value: ProceduralModelConfig['params'][K]) => {
    applyConfig({
      ...config,
      params: { ...config.params, [key]: value },
    });
  };

  const handleRawJsonChange = (text: string) => {
    setRawJson(text);
    const parsed = parseSceneConfigJson(text, title);
    if (!parsed) {
      setJsonError('JSON chưa hợp lệ hoặc trường "template" không thuộc 6 khuôn mẫu hỗ trợ.');
      return;
    }
    setJsonError(null);
    setConfig(parsed);
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    if (jsonError) {
      setFormError(jsonError);
      return;
    }
    if (!author.trim()) {
      setFormError('Vui lòng nhập tên tác giả.');
      return;
    }

    const finalConfig: ProceduralModelConfig = {
      ...config,
      slug: heritageSlug ?? config.slug,
      title: title.trim() || heritageName || config.title,
    };
    const sceneConfigJson = JSON.stringify(finalConfig);

    setSaving(true);
    try {
      const wantShow = show && !hasVisible;
      const { message } = editing
        ? await adminModelsApi.update(model.id, {
            title: title.trim() || null,
            fileUrl: null,
            posterUrl: null,
            author: author.trim(),
            license: license.trim(),
            licenseUrl: null,
            sourceUrl: null,
            sortOrder: model.sortOrder,
            fileFormat: 'THREEJS',
            sceneConfigJson,
          })
        : await adminModelsApi.create(heritageId, {
            title: title.trim() || null,
            fileUrl: null,
            posterUrl: null,
            author: author.trim(),
            license: license.trim(),
            licenseUrl: null,
            sourceUrl: null,
            sortOrder: null,
            show: wantShow,
            fileFormat: 'THREEJS',
            sceneConfigJson,
          });
      onSaved(message);
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      title={editing ? 'Sửa mô hình 3D Three.js' : 'Dựng mô hình 3D bằng Three.js (Template + JSON)'}
      description={`Di sản: ${heritageName}. Chọn khuôn mẫu kiến trúc, tùy chỉnh màu sắc và xem trước trực tiếp 3D trước khi lưu nháp hoặc xuất bản.`}
      size="full"
      busy={saving}
      onClose={onClose}
    >
      <form noValidate onSubmit={submit} className="grid gap-6 dsvlg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="flex flex-col gap-4">
          {formError && <InlineMessage tone="danger">{formError}</InlineMessage>}

          <div className="flex flex-col gap-2 rounded-md border border-border bg-surface-container-low p-3">
            <p className="type-label text-on-surface">AI tự dựng 3D riêng theo di sản (không trùng khuôn mẫu)</p>
            <p className="type-body-s text-on-surface-variant">
              AI phân tích tên, mô tả, ảnh đại diện của di sản (kèm gợi ý bên dưới nếu có) để sinh JSON các khối 3D riêng cho Three.js (~2.000 token/lần, chỉ chạy 1 lần lúc tạo).
            </p>
            <div className="flex flex-col gap-2 dsvsm:flex-row">
              <input
                type="text"
                aria-label="Mô tả gợi ý cho AI dựng 3D"
                placeholder="Gợi ý thêm (vd: Tháp 9 tầng trên lưng rùa, cổng vòm vàng cổ...)"
                value={aiPrompt}
                disabled={saving || aiBusy}
                onChange={(e) => setAiPrompt(e.target.value)}
                className="h-10 min-w-0 flex-1 rounded-sm border border-border bg-surface px-3 type-body-s text-on-surface"
              />
              <Button type="button" variant="secondary" disabled={saving || aiBusy} onClick={() => void generateWithAi()}>
                <Icon name="sparkles" size={16} />
                {aiBusy ? 'Đang dựng…' : 'AI tự dựng 3D'}
              </Button>
            </div>
            {aiResult && (
              <p className="type-body-s text-on-surface-variant">
                {aiResult.note} ({aiResult.promptTokens + aiResult.completionTokens} token · {aiResult.model})
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="threejs-template" className="type-label text-on-surface">
              Khuôn mẫu kiến trúc (Template)
            </label>
            <select
              id="threejs-template"
              value={config.template}
              disabled={saving}
              onChange={(e) => changeTemplate(e.target.value as TemplateId)}
              className="h-11 rounded-sm border border-border bg-surface px-3 type-body-m text-on-surface"
            >
              {THREEJS_TEMPLATE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
            <p className="type-body-s text-on-surface-variant">{selectedOption.description}</p>
          </div>

          <TextField label="Tên mô hình" name="title" value={title} onChange={(e) => setTitle(e.target.value)} disabled={saving} />

          <div className="grid grid-cols-2 gap-3 dsvsm:grid-cols-4">
            <label className="flex flex-col gap-1 type-label text-on-surface">
              Màu chính
              <input
                type="color"
                value={config.params.primaryColor ?? '#7b847c'}
                disabled={saving}
                onChange={(e) => updateParam('primaryColor', e.target.value)}
                className="h-10 w-full cursor-pointer rounded-sm border border-border bg-surface p-1"
              />
            </label>
            <label className="flex flex-col gap-1 type-label text-on-surface">
              Màu phụ
              <input
                type="color"
                value={config.params.secondaryColor ?? '#8c1d18'}
                disabled={saving}
                onChange={(e) => updateParam('secondaryColor', e.target.value)}
                className="h-10 w-full cursor-pointer rounded-sm border border-border bg-surface p-1"
              />
            </label>
            <label className="flex flex-col gap-1 type-label text-on-surface">
              Màu mái
              <input
                type="color"
                value={config.params.roofColor ?? '#9e3b24'}
                disabled={saving}
                onChange={(e) => updateParam('roofColor', e.target.value)}
                className="h-10 w-full cursor-pointer rounded-sm border border-border bg-surface p-1"
              />
            </label>
            <label className="flex flex-col gap-1 type-label text-on-surface">
              Màu nhấn
              <input
                type="color"
                value={config.params.accentColor ?? '#c9a252'}
                disabled={saving}
                onChange={(e) => updateParam('accentColor', e.target.value)}
                className="h-10 w-full cursor-pointer rounded-sm border border-border bg-surface p-1"
              />
            </label>
          </div>

          {(config.template === 'ancient-tower' || config.template === 'pagoda-tower') && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="threejs-tiers" className="type-label text-on-surface">
                Số tầng tháp ({config.params.tiers ?? (config.template === 'pagoda-tower' ? 5 : 3)} tầng)
              </label>
              <input
                id="threejs-tiers"
                type="range"
                min={config.template === 'pagoda-tower' ? 3 : 2}
                max={config.template === 'pagoda-tower' ? 7 : 4}
                value={config.params.tiers ?? (config.template === 'pagoda-tower' ? 5 : 3)}
                disabled={saving}
                onChange={(e) => updateParam('tiers', Number(e.target.value))}
                className="accent-primary"
              />
            </div>
          )}

          {config.template === 'citadel-gate' && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="threejs-arches" className="type-label text-on-surface">
                Số cửa vòm
              </label>
              <select
                id="threejs-arches"
                value={config.params.archCount ?? 3}
                disabled={saving}
                onChange={(e) => updateParam('archCount', Number(e.target.value))}
                className="h-11 rounded-sm border border-border bg-surface px-3 type-body-m text-on-surface"
              >
                <option value={3}>3 cửa vòm cuốn (như Cổng Nam Thành nhà Hồ)</option>
                <option value={1}>1 cửa vòm chính</option>
              </select>
            </div>
          )}

          {config.template === 'stele-pavilion' && (
            <TextField
              label="Dòng chữ khắc đầu bia"
              name="inscriptionTitle"
              value={config.params.inscriptionTitle ?? '進 士 題 名 記'}
              onChange={(e) => updateParam('inscriptionTitle', e.target.value)}
              disabled={saving}
            />
          )}

          <div className="grid gap-4 dsvsm:grid-cols-2">
            <TextField label="Tác giả" name="author" value={author} onChange={(e) => setAuthor(e.target.value)} disabled={saving} />
            <TextField label="Giấy phép" name="license" value={license} onChange={(e) => setLicense(e.target.value)} disabled={saving} />
          </div>

          <details className="rounded-sm border border-border bg-surface-container-low p-3">
            <summary className="cursor-pointer type-label text-on-surface">Cấu hình JSON nâng cao (tùy chọn)</summary>
            <div className="mt-2 flex flex-col gap-2">
              <textarea
                aria-label="Cấu hình JSON Three.js"
                rows={7}
                value={rawJson}
                disabled={saving}
                onChange={(e) => handleRawJsonChange(e.target.value)}
                className="w-full rounded-sm border border-border bg-surface p-2 font-mono text-xs text-on-surface"
              />
              {jsonError && <p className="type-body-s text-danger">{jsonError}</p>}
            </div>
          </details>

          {!editing && (
            <CheckboxField
              label="Hiện luôn cho khách và học sinh"
              checked={show && !hasVisible}
              disabled={saving || hasVisible}
              hint={
                hasVisible
                  ? 'Di sản đã có một mô hình đang hiển thị, nên mô hình mới sẽ lưu dạng Nháp.'
                  : heritagePublished
                    ? 'Bỏ chọn để lưu Nháp (xem trước rồi bấm Hiện sau).'
                    : 'Di sản đang ở trạng thái Nháp/Ẩn; mô hình sẽ hiện khi di sản được xuất bản.'
              }
              onChange={(e) => setShow(e.target.checked)}
            />
          )}

          <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
            <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
              Hủy
            </Button>
            <Button type="submit" disabled={saving || Boolean(jsonError)}>
              {saving ? 'Đang lưu…' : editing ? 'Lưu thay đổi' : show && !hasVisible ? 'Lưu & Xuất bản' : 'Lưu bản nháp'}
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <p className="type-label text-on-surface">Xem trước 3D trực tiếp (Three.js)</p>
          <Suspense fallback={<div className="h-[min(56dvh,480px)] animate-pulse rounded-md bg-surface-container-high" />}>
            <ProceduralHeritage3D
              config={config}
              ariaLabel={`Xem trước 3D ${title || heritageName}`}
              resetLabel="Đặt lại góc nhìn"
              hint={PREVIEW_HINT}
              className="h-[min(56dvh,480px)]"
              fallback={<InlineMessage tone="warning">Trình duyệt hiện không hỗ trợ WebGL để xem trước 3D.</InlineMessage>}
            />
          </Suspense>
        </div>
      </form>
    </Modal>
  );
}
