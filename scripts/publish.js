#!/usr/bin/env node

/**
 * 多平台发布脚本
 * 支持发布到：Hexo博客、微信公众号、知乎、掘金
 */

const fs = require('fs');
const path = require('path');

// 配置路径
const ROOT_DIR = path.resolve(__dirname, '..');
const POSTS_DIR = path.join(ROOT_DIR, 'posts', 'blog_posts');
const HEXO_POSTS_DIR = path.join(ROOT_DIR, 'public', 'cifangyiquan.net', 'source', '_posts');
const OUTPUT_DIR = path.join(ROOT_DIR, 'public', 'eastcloud_ai');

// 平台输出目录
const PLATFORMS = {
  hexo: HEXO_POSTS_DIR,
  weixin: path.join(OUTPUT_DIR, 'weixin'),
  zhihu: path.join(OUTPUT_DIR, 'zhihu'),
  juejin: path.join(OUTPUT_DIR, 'juejin')
};

// 平台对应的 frontmatter 模板
const FRONTMATTER_TEMPLATES = {
  hexo: (metadata) => `---
title: ${metadata.title}
date: ${metadata.date}
tags:
${(metadata.tags || []).map(t => '- ' + t).join('\n')}
categories:
${(metadata.categories || []).map(c => '- ' + c).join('\n')}

mathjax: true
katex: true
---

`,
  zhihu: (metadata) => `---
title: ${metadata.title}
author: 此方一泉
permission: ${metadata.permission || 'original'}
---

`,
  juejin: (metadata) => `---
title: ${metadata.title}
date: ${metadata.date}
tags:
${(metadata.tags || []).map(t => '- ' + t).join('\n')}
categories:
${(metadata.categories || []).map(c => '- ' + c).join('\n')}
---

`,
  weixin: (metadata) => `---
title: ${metadata.title}
author: 此方一泉
cover: ${metadata.cover || ''}
date: ${metadata.date}
---

> 注意：图片在微信编辑器中需要手动上传或使用永久链接

`
};

/**
 * 扫描 posts 目录下所有 md 文件
 */
function scanPosts() {
  const posts = [];

  function walkDir(dir) {
    const files = fs.readdirSync(dir);

    for (const file of files) {
      const fullPath = path.join(dir, file);
      const stat = fs.statSync(fullPath);

      if (stat.isDirectory()) {
        walkDir(fullPath);
      } else if (file.endsWith('.md') && file.toLowerCase() !== 'readme.md') {
        const relativePath = path.relative(POSTS_DIR, fullPath);
        posts.push({
          relativePath,
          fullPath,
          filename: file.replace('.md', '')
        });
      }
    }
  }

  if (!fs.existsSync(POSTS_DIR)) {
    console.error(`错误: 源文章目录不存在: ${POSTS_DIR}`);
    process.exit(1);
  }

  walkDir(POSTS_DIR);
  return posts;
}

/**
 * 解析文章内容，提取标题和正文
 */
function parsePost(content) {
  const lines = content.split('\n');
  let title = '';
  let bodyStartIndex = 0;

  // 查找标题（# 开头）
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith('# ')) {
      title = line.substring(2).trim();
      bodyStartIndex = i + 1;
      break;
    }
  }

  // 获取正文
  const body = lines.slice(bodyStartIndex).join('\n').trim();

  return { title, body };
}

/**
 * 生成默认 metadata
 */
function generateMetadata(post, content) {
  const { title, body } = parsePost(content);

  // 从文件路径推断分类
  const category = post.relativePath.split(path.sep)[0] || 'uncategorized';

  // 提取第一张图片作为封面图
  const imageRegex = /!\[([^\]]*)\]\(([^)]+)\)/;
  const imageMatch = content.match(imageRegex);
  const cover = imageMatch ? imageMatch[2] : '';

  return {
    title: title || post.filename,
    date: new Date().toISOString().slice(0, 19).replace('T', ' '),
    tags: [category],
    categories: [category],
    cover: cover
  };
}

/**
 * 检测图片链接类型
 */
function detectImageLinks(content) {
  const imageRegex = /!\[([^\]]*)\]\(([^)]+)\)/g;
  const images = [];
  let match;

  while ((match = imageRegex.exec(content)) !== null) {
    images.push({
      alt: match[1],
      url: match[2]
    });
  }

  return images;
}

/**
 * 检查图片链接是否可能失效
 */
function checkUnstableImages(images) {
  const unstablePatterns = [
    'github.com',
    'medium.com',
    'nvidia.com',
    'aminer.cn',
    'wikipedia.org',
    'localhost'
  ];

  const unstable = [];

  for (const img of images) {
    for (const pattern of unstablePatterns) {
      if (img.url.includes(pattern)) {
        unstable.push({
          ...img,
          reason: `外部链接 (${pattern}) 可能失效`
        });
        break;
      }
    }
  }

  return unstable;
}

/**
 * 转换文章内容
 */
function convertContent(content, platform, warnUnstable = true) {
  let converted = content;

  // 检测图片并警告不稳定链接
  const images = detectImageLinks(content);
  const unstableImages = checkUnstableImages(images);

  if (warnUnstable && unstableImages.length > 0) {
    console.log(`  ⚠️  检测到 ${unstableImages.length} 个可能失效的图片链接:`);
    unstableImages.slice(0, 3).forEach(img => {
      console.log(`     - ${img.url.substring(0, 60)}...`);
    });
    if (unstableImages.length > 3) {
      console.log(`     ... 还有 ${unstableImages.length - 3} 个`);
    }
  }

  switch (platform) {
    case 'weixin':
      // 微信公众号
      // 1. 移除可点击链接，保留文本
      converted = converted.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');

      // 2. 保留图片，但转换为微信支持的格式
      // 腾讯云COS图片应该是永久链接，保留
      // 外部链接保留但添加警告注释

      // 3. 保留 toc 但转为文本
      converted = converted.replace(/\[toc\]/gi, '');

      // 4. 移除 mermaid 图表（微信公众号不支持）
      converted = converted.replace(/```mermaid[\s\S]*?```/g, '');
      break;

    case 'zhihu':
      // 知乎：保留完整内容
      // 移除 mermaid
      converted = converted.replace(/```mermaid[\s\S]*?```/g, '');
      break;

    case 'juejin':
      // 掘金：保留完整内容
      break;

    case 'hexo':
    default:
      // Hexo 保持原样
      break;
  }

  return converted;
}

/**
 * 发布到指定平台
 */
function publishPost(post, platform) {
  const content = fs.readFileSync(post.fullPath, 'utf-8');
  const metadata = generateMetadata(post, content);
  const convertedContent = convertContent(content, platform);

  // 生成输出文件
  const outputDir = PLATFORMS[platform];
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const outputPath = path.join(outputDir, post.filename + '.md');

  // 添加 frontmatter
  let output;
  const template = FRONTMATTER_TEMPLATES[platform];
  if (template) {
    output = template(metadata) + convertedContent;
  } else {
    output = convertedContent;
  }

  fs.writeFileSync(outputPath, output, 'utf-8');
  console.log(`✓ 已发布到 ${platform}: ${outputPath}`);
}

/**
 * 发布所有文章到指定平台
 */
function publishToPlatform(platform) {
  console.log(`\n正在发布到 ${platform}...`);
  const posts = scanPosts();

  for (const post of posts) {
    try {
      publishPost(post, platform);
    } catch (error) {
      console.error(`✗ 发布失败 ${post.relativePath}: ${error.message}`);
    }
  }
}

/**
 * 发布所有平台
 */
function publishAll() {
  console.log('开始发布到所有平台...\n');

  const platforms = ['hexo', 'weixin', 'zhihu', 'juejin'];
  for (const platform of platforms) {
    publishToPlatform(platform);
  }

  console.log('\n✓ 所有平台发布完成！');
}

/**
 * 显示帮助信息
 */
function showHelp() {
  console.log(`
多平台发布脚本

用法:
  node scripts/publish.js [选项]

选项:
  --all           发布到所有平台
  --platform <平台>  仅发布到指定平台
                    可选值: hexo, weixin, zhihu, juejin
  --post <文章>     指定文章路径 (需要配合 --platform 使用)
  --help          显示帮助信息

示例:
  node scripts/publish.js --all
  node scripts/publish.js --platform weixin
  node scripts/publish.js --platform zhihu --post ai/mcp.md
`);
}

// 主函数
function main() {
  const args = process.argv.slice(2);

  if (args.length === 0 || args.includes('--help')) {
    showHelp();
    return;
  }

  if (args.includes('--all')) {
    publishAll();
    return;
  }

  const platformIndex = args.indexOf('--platform');
  const postIndex = args.indexOf('--post');

  if (platformIndex !== -1 && args[platformIndex + 1]) {
    const platform = args[platformIndex + 1];

    if (!PLATFORMS[platform]) {
      console.error(`错误: 未知平台 "${platform}"`);
      console.error('可选平台: hexo, weixin, zhihu, juejin');
      process.exit(1);
    }

    if (postIndex !== -1 && args[postIndex + 1]) {
      // 发布指定文章
      const postPath = args[postIndex + 1];
      const fullPath = path.join(POSTS_DIR, postPath);

      if (!fs.existsSync(fullPath)) {
        console.error(`错误: 文章不存在: ${fullPath}`);
        process.exit(1);
      }

      const post = {
        relativePath: postPath,
        fullPath,
        filename: path.basename(postPath, '.md')
      };

      console.log(`正在发布 "${post.filename}" 到 ${platform}...`);
      publishPost(post, platform);
      console.log(`✓ 发布完成！`);
    } else {
      // 发布所有文章到指定平台
      publishToPlatform(platform);
      console.log(`\n✓ ${platform} 发布完成！`);
    }
    return;
  }

  showHelp();
}

main();
