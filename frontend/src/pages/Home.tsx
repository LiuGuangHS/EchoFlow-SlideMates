import { Checkbox } from '@/components/shared/Checkbox';
import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FilePlus2, Settings2, X } from 'lucide-react';
import { ProjectComposer } from '@/components/home/ProjectComposer';
import { useCreationDraft } from '@/components/home/useCreationDraft';
import { useProjectCreation } from '@/components/home/useProjectCreation';
import { useToast } from '@/components/shared/Toast';
import { TemplateSelector } from '@/components/shared/TemplateSelector';
import type { TemplateChoice } from '@/components/template/templateImages';
import { useTheme } from '@/hooks/useTheme';
import { useT } from '@/hooks/useT';
import { cn, publicAssetPath } from '@/utils';

const MaterialGeneratorModal = lazy(() => import('@/components/shared/MaterialGeneratorModal').then(module => ({ default: module.MaterialGeneratorModal })));
const MaterialCenterModal = lazy(() => import('@/components/shared/MaterialCenterModal').then(module => ({ default: module.MaterialCenterModal })));
const TextStyleSelector = lazy(() => import('@/components/shared/TextStyleSelector').then(module => ({ default: module.TextStyleSelector })));

const labels = {
  zh: {
    title: '今天，想讲点什么？', blank: '或从空白项目开始', blankHint: '手动添加或导入页面',
    configure: '首次使用，配置 AI 服务', styles: '选择风格模板', textStyle: '使用文字描述风格',
    multi: '每页独立模板', multiHint: '创建项目后，可以在模板配置页逐页指定风格。',
  },
  en: {
    title: 'What’s your story?', blank: 'Or start from a blank project', blankHint: 'Add or import slides manually',
    configure: 'Set up AI services', styles: 'Choose a style', textStyle: 'Use text description for style',
    multi: 'Per-page templates', multiHint: 'Assign templates to individual slides in Template Setup after creating your project.',
  },
};

function QuickStart({ busy, onBlank }: { busy: boolean; onBlank: () => void }) {
  const t = useT(labels);
  const [showSetup, setShowSetup] = useState(() => !localStorage.getItem('hasSeenHelpModal'));
  const dismissSetup = () => {
    setShowSetup(false);
    localStorage.setItem('hasSeenHelpModal', 'true');
  };

  return (
    <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 text-sm font-medium">
      <button
        type="button"
        onClick={onBlank}
        disabled={busy}
        title={t('blankHint')}
        className="inline-flex min-h-10 items-center gap-2 text-foreground-secondary transition-colors hover:text-action disabled:opacity-50"
      >
        <FilePlus2 size={16} /> {t('blank')}
      </button>
      {showSetup && (
        <div className="inline-flex items-center">
          <span className="mr-3 hidden h-4 w-px bg-border-hover sm:block" />
          <Link to="/settings" state={{ from: '/' }} onClick={dismissSetup} className="inline-flex min-h-10 items-center gap-2 text-action hover:underline">
            <Settings2 size={16} /> {t('configure')}
          </Link>
          <button type="button" className="control-square size-7" onClick={dismissSetup} aria-label={t('common.close')}>
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

function MaterialShortcuts() {
  const [params, setParams] = useSearchParams();
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const action = params.get('action');
    if (action !== 'material-generate' && action !== 'material-center') return;
    setActive(action);
    const next = new URLSearchParams(params);
    next.delete('action');
    setParams(next, { replace: true });
  }, [params, setParams]);

  return (
    <Suspense fallback={null}>
      {active === 'material-generate' && <MaterialGeneratorModal projectId={null} isOpen onClose={() => setActive(null)} />}
      {active === 'material-center' && <MaterialCenterModal isOpen onClose={() => setActive(null)} />}
    </Suspense>
  );
}

export function Home() {
  const t = useT(labels);
  const { show } = useToast();
  const draft = useCreationDraft();
  const { isDark } = useTheme();
  const [ratio, setRatio] = useState('16:9');
  const [template, setTemplate] = useState<TemplateChoice | null>(null);
  const [templateBusy, setTemplateBusy] = useState(false);
  const [textStyle, setTextStyle] = useState(false);
  const [style, setStyle] = useState('');
  const [multi, setMulti] = useState(false);
  const creation = useProjectCreation({
    ratio, multi, template: textStyle ? null : template, style: textStyle ? style : '',
  }, draft.clear);

  return (
    <main className="relative isolate pb-14">
      <div className="studio-sky" aria-hidden="true">
        <img src={publicAssetPath(isDark ? '/studio-night.webp' : '/studio-flight.webp')} alt="" />
      </div>
      <div className="studio-width">
        <h1 className={cn(
          'mx-auto text-balance pb-6 pt-10 text-center text-[clamp(22px,7vw,29px)] font-bold leading-tight tracking-tight text-[#122e55] dark:text-white sm:pb-8 sm:pt-14 sm:text-[clamp(29px,4.6vw,42px)]',
          !draft.zh && 'text-[clamp(20px,6.2vw,29px)]'
        )}>
          {t('title')}
        </h1>
        <ProjectComposer draft={draft} creation={creation} ratio={ratio} setRatio={setRatio} templateBusy={templateBusy} />
        <QuickStart busy={creation.busy || templateBusy} onBlank={() => creation.create({ mode: 'blank' })} />

        <section className="mt-8 sm:mt-12" aria-labelledby="templates-heading">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <h2 id="templates-heading" className="text-xl font-semibold tracking-tight sm:text-[22px]">{t('styles')}</h2>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] font-medium text-foreground-secondary sm:gap-x-6 sm:text-sm">
              <label className="flex cursor-pointer items-center gap-2 hover:text-foreground">
                <Checkbox
                  disabled={creation.busy || templateBusy}
                  checked={textStyle}
                  onChange={event => setTextStyle(event.target.checked)}
                />
                {t('textStyle')}
              </label>
              <label className="flex cursor-pointer items-center gap-2 hover:text-foreground" title={t('multiHint')}>
                <Checkbox
                  disabled={creation.busy}
                  checked={multi}
                  onChange={event => setMulti(event.target.checked)}
                />
                {t('multi')}
              </label>
            </div>
          </div>
          {multi && <p className="mb-4 text-sm text-action" role="status">{t('multiHint')}</p>}
          {textStyle ? (
            <Suspense fallback={<p role="status" className="py-6 text-sm text-foreground-secondary">{t('common.loading')}</p>}>
              <TextStyleSelector sourceContent={draft.content} value={style} onChange={setStyle} onToast={show} />
            </Suspense>
          ) : (
            <TemplateSelector
              choice={template}
              onSelect={setTemplate}
              disabled={creation.busy}
              onBusyChange={setTemplateBusy}
              projectId={localStorage.getItem('currentProjectId')}
            />
          )}
        </section>
      </div>
      <MaterialShortcuts />
    </main>
  );
}
