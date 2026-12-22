---
title: CMS offer widgets fixture
description: Synthetic pricing, comparison and FAQ for editor checks.
translationKey: cms-offer-widgets
draft: false
blocks:
  - _template: pricing
    id: cms-offer-pricing
    title: CMS pricing plans
    currency: '€'
    billingLabels:
      monthly: CMS monthly
      yearly: CMS yearly
    plans:
      - title: CMS Starter
        price: '7'
        period: / month
        hasRibbon: true
        ribbonTitle: CMS starter badge
        highlight: true
        callToAction:
          text: CMS read about Starter
          href: /about/
        features:
          - title: CMS shared notes
            description: CMS plan feature details.
      - title: CMS Basic
        price: '0'
        period: / month
  - _template: comparison
    id: cms-offer-comparison
    title: CMS plan comparison
    mode: features
    firstColumnLabel: CMS capabilities
    comparisonColumns:
      - title: CMS Starter
        highlight: true
      - title: CMS Basic
      - title: CMS Other
    comparisonRows:
      - label: CMS availability
        group: CMS core features
        values:
          - type: yes
          - type: no
          - type: text
            text: CMS limited
  - _template: faq
    id: cms-offer-faq
    title: CMS common questions
    collapsible: true
    defaultOpen: -1
    schema: false
    faqItems:
      - title: CMS first question?
        description: CMS first answer.
      - title: CMS second question?
        description: CMS second answer.
  - _template: cta
    id: cms-offer-cta
    title: CMS get started
    layout: card
    actions:
      - text: CMS read the blog
        href: /blog/
        variant: primary
      - text: CMS see projects
        href: /projects/
        variant: secondary
  - _template: stickyCta
    id: cms-offer-sticky
    text: CMS sticky action
    label: CMS sticky label
    href: /projects/
    showAfter: 400
    mobileOnly: true
  - _template: contact
    id: cms-offer-contact
    title: CMS example contact
    inputs:
      - type: text
        name: cms-reply
        label: CMS reply address
        autocomplete: email
    textarea:
      label: CMS message
      name: cms-message
      rows: 4
    disclaimer: CMS sample consent
    button: CMS example send
  - _template: newsletter
    id: cms-offer-newsletter
    title: CMS example newsletter
    button: CMS sample subscribe
    fieldName: cms-signup
    placeholder: CMS example email
    method: post
    layout: band
  - _template: faq
    id: cms-offer-faq-grid
    title: CMS layout questions
    collapsible: true
    columns: 2
    schema: false
    faqItems:
      - title: CMS first layout question?
        description: CMS layout answer to edit.
      - title: CMS second layout question?
        description: CMS second layout answer.
      - title: CMS third layout question?
        description: CMS third layout answer.
  - _template: faq
    id: cms-offer-faq-empty
    title: CMS empty questions
    collapsible: false
    schema: false
    faqItems: []
---
