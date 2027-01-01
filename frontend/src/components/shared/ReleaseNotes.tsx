import { lazy, Suspense } from 'react';
import { ArrowUpRight } from 'lucide-react';

const Markdown = lazy(() => import('./Markdown').then(module => ({ default: module.Markdown })));

interface ReleaseNotesProps {
  notes?: string;
  title: string;
  changelogLabel: string;
  onChangelog?: () => void;
}

export function ReleaseNotes({ notes, title, changelogLabel, onChangelog }: ReleaseNotesProps) {
  const text = notes?.trim();
  return (
    <>
      {text && (
        <section aria-label={title} className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          <div className="max-h-52 overflow-y-auto rounded-xl border border-border bg-background-tertiary px-4 py-3 text-sm text-foreground-secondary">
            <Suspense fallback={text}><Markdown>{text}</Markdown></Suspense>
          </div>
        </section>
      )}
      {onChangelog && (
        <button
          type="button" onClick={onChangelog}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-action hover:underline"
        >
          {changelogLabel}
          <ArrowUpRight size={15} aria-hidden="true" />
        </button>
      )}
    </>
  );
}
