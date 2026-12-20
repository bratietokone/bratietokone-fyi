---
title: CMS widget settings fixture
description: Synthetic document for widget configuration.
translationKey: cms-widget-settings
draft: false
layout:
  spacing: compact
blocks:
  - _template: hero
    enabled: true
    id: cms-widget-hero
    preset: text
    spacing: inherit
    title: CMS widget settings hero
    subtitle: Synthetic widget configuration.
    image: /images/hero-infrastructure_dark.png
    imageAlt: CMS widget settings illustration
  - _template: content
    enabled: true
    id: cms-widget-content-image
    layoutMode: split
    title: CMS Content illustration
    content: Synthetic illustrated Content.
    image: /images/hero-infrastructure_dark.png
    imageAlt: CMS Content split illustration
  - _template: content
    enabled: true
    id: cms-widget-content-reading
    layoutMode: split
    title: CMS Content reading
    content: Synthetic reading-width Content.
  - _template: publications
    enabled: true
    id: cms-widget-publications
    title: CMS widget publications
    preset: latest
    publicationSource: all
    featuredOnly: false
    limit: 24
    emptyMessage: CMS widget has no matching publications
---
