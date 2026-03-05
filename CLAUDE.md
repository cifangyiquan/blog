# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Hexo-based blog (hexo v5.3.0) for "此方一泉" (cifangyiquan) personal blog. The blog uses markdown files for posts with frontmatter for metadata.

## Directory Structure

- `public/cifangyiquan.net/` - Active Hexo blog directory (source, config, theme)
- `posts/` - Markdown blog posts backup (source of truth for content)
- `scripts/` - Publishing scripts
- `bak/` - Old environment backup
- `public/eastcloud_ai/` - Platform-specific versions (weixin, zhihu, juejin)
- `public/cifangyiquan.net/source/_posts/` - Actual posts used for generation

## Blog Commands

All commands run from the blog directory, e.g., `public/cifangyiquan.net/`:

```bash
npm run build    # Generate static site (hexo generate)
npm run server   # Start local dev server (hexo server)
npm run deploy   # Deploy to git (hexo deploy)
npm run clean    # Clean cache (hexo clean)
```

## Writing Posts

Posts are written in Markdown with YAML frontmatter:

```yaml
---
title: Post Title
date: YYYY-MM-DD HH:MM:SS
tags:
- tag1
- tag2
categories:
- category-name
mathjax: true
katex: true
---
```

Post format supports:
- Math rendering: MathJax and KaTeX enabled
- Emoji: markdown-it-emoji
- Footnotes: markdown-it-footnote
- Table of contents: `[toc]` tag

## URL Structure

Posts are organized by category: `/:category/:title/`

## Theme

Uses `terminal_theme` theme located at `themes/terminal_theme/`

## Configuration

Main config: `_config.yml`
- Site: cifangyiquan.net
- Language: Chinese (cn)
- Deployment: Git to Coding.net

## Publishing Commands

Posts are sourced from `posts/blog_posts/` and published to multiple platforms:

```bash
# From blog root directory
node scripts/publish.js --help

# Publish to all platforms
node scripts/publish.js --all

# Publish to specific platform
node scripts/publish.js --platform weixin   # WeChat
node scripts/publish.js --platform zhihu     # Zhihu
node scripts/publish.js --platform juejin    # Juejin
node scripts/publish.js --platform hexo       # Hexo blog

# Publish specific post
node scripts/publish.js --platform weixin --post ai/mcp.md
```

Output directories:
- Hexo: `public/cifangyiquan.net/source/_posts/`
- WeChat: `public/eastcloud_ai/weixin/`
- Zhihu: `public/eastcloud_ai/zhihu/`
- Juejin: `public/eastcloud_ai/juejin/`
