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
  - _template: steps
    enabled: true
    id: cms-widget-steps
    title: CMS widget steps
    preset: vertical
    image: /images/hero-infrastructure_dark.png
    imageAlt: CMS steps illustration
    stepItems:
      - title: CMS step prepare
        description: Synthetic first step.
      - title: CMS step review
        description: Synthetic second step.
  - _template: timeline
    enabled: true
    id: cms-widget-timeline
    title: CMS widget timeline
    layout: vertical
    timelineItems:
      - date: Spring 2024
        title: CMS timeline start
        description: Synthetic first event.
        highlight: true
---
