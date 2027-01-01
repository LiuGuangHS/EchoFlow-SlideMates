export const SHOWCASES = [
  { img: 'https://github.com/user-attachments/assets/d58ce3f7-bcec-451d-a3b9-ca3c16223644', key: 'softwareDev' },
  { img: 'https://github.com/user-attachments/assets/c64cd952-2cdf-4a92-8c34-0322cbf3de4e', key: 'deepseek' },
  { img: 'https://github.com/user-attachments/assets/383eb011-a167-4343-99eb-e1d0568830c7', key: 'prefabFood' },
  { img: 'https://github.com/user-attachments/assets/1a63afc9-ad05-4755-8480-fc4aa64987f1', key: 'moneyHistory' },
] as const;

export const productGuide = {
  zh: {
    gallery: {
      title: '作品示例', previous: '上一个案例', next: '下一个案例',
      cases: { softwareDev: '软件开发最佳实践', deepseek: 'DeepSeek-V3.2 技术展示', prefabFood: '预制菜智能产线装备研发和产业化', moneyHistory: '钱的演变，从贝壳到纸币' },
    },
    topics: {
      flexiblePaths: {
        title: '从哪里开始？',
        description: '按手里的材料选择入口。',
        steps: ['只有主题时用「一句话生成」，日常汇报还可以使用场景预设。', '已有稿件可以从大纲或逐页描述开始。', '旧 PPT 或 PDF 可以用「PPT 翻新」。'],
      },
      materialParsing: {
        title: '怎样用自己的资料？',
        description: '可以同时使用参考文件和图片。',
        steps: ['通过「参考文件」添加 PDF、文档、表格或文字稿。', '图片可以直接粘贴或从素材中心选择。', '选一张模板或描述想要的画面，统一整套演示的风格。'],
      },
      vibeEditing: {
        title: '怎样只改一部分？',
        description: '文字和完成的画面都可以单独调整。',
        steps: ['在大纲或逐页描述底部输入调整要求。', '在预览页点击「编辑」，拖出一个选区作为参考图。', '描述想要的改动，生成后可在历史版本中对比。'],
      },
      easyExport: {
        title: '怎样导出指定页面？',
        description: '可以导出整套演示，也可以挑选几页。',
        steps: ['在缩略图上方开启多选，勾选有图片的页面。', '点击「导出」，选择 PPTX、可编辑 PPTX、PDF 或图片。'],
      },
      video: {
        title: '怎样制作讲解视频？',
        description: '在页面属性里编写旁白，也可以在导出时生成。',
        steps: ['选择讲解视频，调整讲述者、受众和语气。', '选择音色、语速和画面动效，再开始导出。'],
      },
    },
  },
  en: {
    gallery: {
      title: 'Examples', previous: 'Previous example', next: 'Next example',
      cases: { softwareDev: 'Software Development Best Practices', deepseek: 'DeepSeek-V3.2 Technical Showcase', prefabFood: 'Intelligent Production Lines for Prepared Foods', moneyHistory: 'The Evolution of Money from Shells to Paper' },
    },
    topics: {
      flexiblePaths: {
        title: 'Where should I start?',
        description: 'Choose a starting point based on what you have.',
        steps: ['Start with an idea or use a report preset.', 'Bring an outline or individual slide descriptions.', 'Use PPT Renovation for an existing deck or PDF.'],
      },
      materialParsing: {
        title: 'How do I use my own materials?',
        description: 'You can combine reference files with images.',
        steps: ['Add PDFs, documents, spreadsheets or notes as reference files.', 'Paste images or choose them from the library.', 'Select a template or describe a style for a consistent deck.'],
      },
      vibeEditing: {
        title: 'How do I change part of a slide?',
        description: 'Edit the text or refine a generated slide.',
        steps: ['Enter instructions below the outline or descriptions.', 'Choose Edit and drag across a region to attach it as a reference.', 'Describe the change, then use Versions to compare the results.'],
      },
      easyExport: {
        title: 'How do I export selected slides?',
        description: 'Export the whole deck or a few slides.',
        steps: ['Enable multi-select above the thumbnails and select generated slides.', 'Choose Export, then select PPTX, editable PPTX, PDF or images.'],
      },
      video: {
        title: 'How do I create a narrated video?',
        description: 'Write a script in Page Properties or generate it at export.',
        steps: ['Choose the video format and adjust the persona, audience and tone.', 'Select the voice, speed and motion, then start the export.'],
      },
    },
  },
};
