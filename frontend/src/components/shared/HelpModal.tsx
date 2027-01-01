import * as Tabs from '@radix-ui/react-tabs';
import * as Collapsible from '@radix-ui/react-collapsible';
import {
  ChevronDown, Download, ExternalLink, FileText,
  MessageSquare, Settings, Sparkles, Video,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { productGuide } from '@/config/productGuide';
import { repositoryUrl } from '@/hooks/useGithubStats';
import { Button } from './Button';
import { Modal } from './Modal';
import { ShowcaseGallery } from './ShowcaseGallery';

const labels = {
  zh: {
    help: '使用帮助', setup: '快速开始', features: '功能指南', gallery: productGuide.zh.gallery.title,
    setupSteps: [
      ['配置模型', '打开设置，选择服务商，填写服务地址和 API Key。分别选择文本、图像生成和图像描述模型。'],
      ['按需配置文件解析和导出', '使用 MinerU 解析文档时填写 Token。导出可编辑 PPTX 时，在项目设置中选择元素提取和背景处理方式，按所选服务配置密钥。'],
      ['测试并开始创作', '保存设置并运行服务测试。回到创作台输入主题，或导入已有大纲，点击「下一步」检查页面结构。'],
    ],
    settings: '前往设置', tutorial: '设置图文教程', issue: '反馈问题',
    more: '查看更多案例',
  },
  en: {
    help: 'Help', setup: 'Quick start', features: 'Features', gallery: productGuide.en.gallery.title,
    setupSteps: [
      ['Connect your models', 'Open Settings, choose a provider, and enter the API base and key. Select models for text, image generation and captioning.'],
      ['Set up parsing and export as needed', 'Add your token for MinerU document parsing. For editable PPTX, choose the extraction and background methods in Project Settings and configure credentials for those services.'],
      ['Test and create', 'Save your settings and test the services. Back in the studio, enter a topic or import an outline. Select Next to review the structure.'],
    ],
    settings: 'Open settings', tutorial: 'Setup tutorial', issue: 'Report an issue',
    more: 'More examples',
  },
};

const tutorial = 'https://ziy68cvfvu3.feishu.cn/wiki/GiNawdmpiinSRqkGspocqEWAnkh?from=from_copylink';
const icons = { flexiblePaths: Sparkles, materialParsing: FileText, vibeEditing: MessageSquare, easyExport: Download, video: Video };

function HelpLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="control h-9 px-1 text-[13px]">
      {children}<ExternalLink size={13} />
    </a>
  );
}

export function HelpModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { i18n } = useTranslation();
  const language = i18n.language?.startsWith('zh') ? 'zh' : 'en';
  const copy = labels[language];
  const { topics, gallery } = productGuide[language];
  const { pathname } = useLocation();
  const navigate = useNavigate();

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={copy.help} size="lg">
      <Tabs.Root defaultValue="setup">
        <Tabs.List aria-label={copy.help} className="mb-5 grid grid-cols-3 rounded-lg bg-background-tertiary p-1">
          {(['setup', 'features', 'gallery'] as const).map(key => (
            <Tabs.Trigger
              key={key} value={key}
              className="control h-9 text-[13px] data-[state=active]:bg-background-elevated data-[state=active]:text-action data-[state=active]:shadow-sm"
            >
              {copy[key]}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        <Tabs.Content value="setup">
          <ol className="space-y-5 py-2">
            {copy.setupSteps.map(([title, description], index) => (
              <li key={title} className="flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-action-tint text-sm font-semibold text-action">{index + 1}</span>
                <div>
                  <h3 className="mb-1 font-semibold">{title}</h3>
                  <p className="text-sm leading-relaxed text-foreground-secondary">{description}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
            <HelpLink href={tutorial}>{copy.tutorial}</HelpLink>
            <Button icon={<Settings size={16} />} onClick={() => {
              onClose();
              if (pathname !== '/settings') navigate('/settings', { state: { from: pathname } });
            }}>{copy.settings}</Button>
          </div>
        </Tabs.Content>
        <Tabs.Content value="features" className="divide-y divide-border-secondary">
          {Object.entries(topics).map(([name, { title, description, steps }], index) => {
            const Icon = icons[name as keyof typeof icons];
            return (
              <Collapsible.Root key={title} defaultOpen={index === 0}>
                <Collapsible.Trigger className="group flex w-full items-center gap-3 py-4 text-left text-sm font-semibold">
                  <Icon size={18} className="text-action" />{title}
                  <ChevronDown size={16} className="ml-auto transition-transform group-data-[state=open]:rotate-180" />
                </Collapsible.Trigger>
                <Collapsible.Content className="pb-4 pl-8 text-sm leading-relaxed text-foreground-secondary">
                  {description}
                  <ul className="mt-1 list-disc space-y-0.5 pl-4">
                    {steps.map(step => <li key={step}>{step}</li>)}
                  </ul>
                </Collapsible.Content>
              </Collapsible.Root>
            );
          })}
        </Tabs.Content>
        <Tabs.Content value="gallery">
          <ShowcaseGallery labels={gallery} />
          <div className="mt-2 text-center"><HelpLink href={repositoryUrl + '/issues/2'}>{copy.more}</HelpLink></div>
        </Tabs.Content>
      </Tabs.Root>
      <footer className="mt-5 flex items-center justify-between border-t border-border-secondary pt-3">
        <HelpLink href={repositoryUrl}>GitHub</HelpLink>
        <HelpLink href={repositoryUrl + '/issues'}>{copy.issue}</HelpLink>
      </footer>
    </Modal>
  );
}
