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
  - _template: featureTabs
    enabled: true
    id: cms-widget-tabs
    title: CMS widget feature tabs
    orientation: vertical
    isReversed: true
    tabItems:
      - title: CMS tab overview
        description: Synthetic first tab.
        image: /images/hero-infrastructure_dark.png
        imageAlt: CMS overview illustration
      - title: CMS tab detail
        description: Synthetic second tab.
        image: /images/hero-infrastructure_dark.png
        imageAlt: CMS detail illustration
  - _template: bento
    enabled: true
    id: cms-widget-bento
    title: CMS widget Bento grid
    columns: 3
    bentoItems:
      - title: CMS Bento image card
        description: Synthetic grid card.
        image: /images/hero-infrastructure_dark.png
        imageAlt: CMS Bento illustration
        span: 1
        rowSpan: 1
  - _template: gallery
    enabled: true
    id: cms-widget-gallery
    title: CMS widget gallery
    columns: 3
    lightbox: true
    galleryImages:
      - src: /images/hero-infrastructure_dark.png
        alt: CMS gallery infrastructure
        caption: CMS gallery first frame
      - src: /images/bratietokone_logo_main.png
        alt: CMS gallery logo
        caption: CMS gallery second frame
  - _template: integrations
    enabled: true
    id: cms-widget-integrations
    title: CMS widget integrations
    columns: 3
    integrationItems:
      - name: CMS integration with icon
        icon: tabler:server
      - name: CMS integration with image
        image: /images/bratietokone_logo_main.png
        imageAlt: CMS integration logo
  - _template: stats
    enabled: true
    id: cms-widget-stats
    title: CMS widget stats
    countUp: false
    statItems:
      - title: CMS proof metric
        amount: 40%
  - _template: brands
    enabled: true
    id: cms-widget-brands
    title: CMS widget brands
    variant: grid
    grayscale: false
    boxed: false
    brandImages:
      - src: /images/bratietokone_logo_main.png
        alt: CMS brand mark
  - _template: quote
    enabled: true
    id: cms-widget-quote
    quote: CMS original proof quote.
    name: CMS example author
    job: CMS example role
    rating: 1
  - _template: testimonials
    enabled: true
    id: cms-widget-testimonials
    title: CMS widget testimonials
    layout: grid
    columns: 3
    testimonialItems:
      - name: CMS first reviewer
        job: CMS example reviewer role
        testimonial: CMS short review.
        rating: 2
      - name: CMS second reviewer
        testimonial: CMS longer review with several additional words.
        logoIcon: tabler:server
  - _template: team
    enabled: true
    id: cms-widget-team
    title: CMS widget team
    columns: 3
    members:
      - name: CMS example contributor
        role: CMS maintainer
        bio: CMS example team biography.
        image: /images/bratietokone_logo_main.png
        imageAlt: CMS team image
        socials:
          - icon: tabler:world
            href: /blog/
            ariaLabel: CMS contributor blog
      - name: CMS example collaborator
        role: CMS reviewer
  - _template: support
    enabled: true
    id: cms-widget-support
    title: CMS widget author support
    placement: blocks
---
