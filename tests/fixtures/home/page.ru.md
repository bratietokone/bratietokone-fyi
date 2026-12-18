---
title: Тест композиции главной
description: Synthetic home composition fixture.
translationKey: cms-home-composition
draft: false
blocks:
  - _template: hero
    preset: text
    title: Тестовый авторский блог
  - _template: projects
    id: cms-home-projects
    title: Избранные проекты
    source:
      type: manual
    projectItems:
      - title: Русский мини-сайт
        href: /ru/projects/cms-russian-mini/
        linkText: Русский мини-сайт
  - _template: publications
    id: cms-home-publications
    title: Свежие публикации
    publicationSource: all
    limit: 6
  - _template: features
    id: cms-home-categories
    title: Темы блога
    preset: cards
    source:
      type: blogCategories
      limit: 3
  - _template: support
    id: cms-home-support
    title: Поддержать проект
    placement: blocks
---
