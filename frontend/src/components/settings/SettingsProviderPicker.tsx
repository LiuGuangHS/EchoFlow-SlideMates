import * as HoverCard from '@radix-ui/react-hover-card';
import * as RadioGroup from '@radix-ui/react-radio-group';
import { CheckCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/shared/Button';
import { useT } from '@/hooks/useT';
import { ProviderPill } from './ProviderPill';
import { getVolcengineUrl } from './providerConfig';
import { settingsI18n } from './settingsI18n';
import type { getAllProviderSources } from './settingsForm';

interface PickerProps {
  providers: ReturnType<typeof getAllProviderSources>;
  value: string;
  onChange: (value: string) => void;
}

function PlanDetails({ active, onSelect }: { active: boolean; onSelect: () => void }) {
  const { i18n } = useTranslation();
  const t = useT(settingsI18n);
  const label = (key: string) => t('settings.providerComparison.volcengine.' + key);
  return (
    <HoverCard.Portal>
      <HoverCard.Content
        data-testid="provider-plan-volcengine" sideOffset={8} align="start" collisionPadding={16}
        className="studio-panel z-50 max-h-[var(--radix-hover-card-content-available-height)] w-[min(22rem,calc(100vw-2rem))] overflow-auto p-4 text-xs text-foreground-secondary shadow-panel"
      >
        <p className="text-sm font-semibold text-foreground">{label('name')}</p>
        <p className="mt-1 font-medium text-amber-700 dark:text-amber-300">{label('tagline')}</p>
        <p className="mt-2">{label('suitedFor')}</p>
        <ul className="my-3 space-y-1.5">
          {['point1', 'point2', 'point3'].map(point => (
            <li key={point} className="flex items-start gap-1.5">
              <CheckCircle size={14} className="mt-0.5 shrink-0 text-emerald-600" />
              {label(point)}
            </li>
          ))}
        </ul>
        <p>{label('note')}</p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button variant={active ? 'secondary' : 'primary'} size="sm" disabled={active} onClick={onSelect}>
            {label(active ? 'active' : 'cta')}
          </Button>
          <a
            href={getVolcengineUrl(i18n.language.startsWith('zh'))} target="_blank" rel="noopener noreferrer"
            className="font-medium text-action hover:underline"
          >
            {label('link')}
          </a>
        </div>
      </HoverCard.Content>
    </HoverCard.Portal>
  );
}

export function SettingsProviderPicker({ providers, value, onChange }: PickerProps) {
  const t = useT(settingsI18n);
  const label = t('settings.fields.aiProviderFormat');
  return (
    <div>
      <p className="mb-2 text-sm font-medium text-foreground-secondary">{label}</p>
      <RadioGroup.Root
        value={value} onValueChange={onChange} aria-label={label}
        data-testid="global-provider-pills" className="flex flex-wrap gap-2"
      >
        {providers.map(option => option.value === 'volcengine' ? (
          <HoverCard.Root key={option.value} openDelay={300} closeDelay={150}>
            <HoverCard.Trigger asChild>
              <ProviderPill {...option} hint={t('settings.volcenginePromo.providerHint')} />
            </HoverCard.Trigger>
            <PlanDetails active={value === option.value} onSelect={() => onChange(option.value)} />
          </HoverCard.Root>
        ) : (
          <ProviderPill
            key={option.value} {...option}
            onClick={option.value === 'codex' && value === option.value ? () => onChange(option.value) : undefined}
          />
        ))}
      </RadioGroup.Root>
    </div>
  );
}
