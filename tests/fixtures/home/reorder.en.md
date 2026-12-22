---
title: Mixed composition reorder fixture
description: Synthetic mixed composition fixture.
translationKey: cms-home-reorder
draft: false
blocks:
  - _template: hero
    preset: text
    title: CMS mixed composition
  - _template: projects
    id: cms-mixed-projects
    title: Featured projects
    source:
      type: manual
    projectItems:
      - title: CMS mini-site
        href: /projects/cms-mini/
        linkText: CMS mini-site
  - _template: publications
    id: cms-mixed-publications
    title: Latest publications
    publicationSource: all
    limit: 24
  - _template: features
    id: cms-mixed-categories
    title: Explore topics
    preset: cards
    source:
      type: blogCategories
      limit: 24
---
