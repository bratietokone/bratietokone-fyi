---
title: Home composition fixture
description: Synthetic home composition fixture.
translationKey: cms-home-composition
draft: false
blocks:
  - _template: hero
    preset: text
    title: Synthetic author blog
  - _template: projects
    id: cms-home-projects
    title: Featured projects
    source:
      type: manual
    projectItems:
      - title: CMS mini-site
        href: /projects/cms-mini/
        linkText: CMS mini-site
  - _template: publications
    id: cms-home-publications
    title: Latest publications
    publicationSource: all
    limit: 6
  - _template: features
    id: cms-home-categories
    title: Explore topics
    preset: cards
    source:
      type: blogCategories
      limit: 3
  - _template: support
    id: cms-home-support
    title: Support this work
    placement: blocks
---
