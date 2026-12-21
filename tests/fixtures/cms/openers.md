---
title: CMS openers fixture
description: Synthetic proof, command and countdown blocks.
translationKey: cms-openers
draft: false
blocks:
  - _template: socialProof
    id: cms-opener-proof
    layout: strip
    proofItems:
      - value: CMS Rating
        label: Synthetic reviews
        rating: 2
      - value: CMS Reference
        label: Synthetic logo
        image: /images/bratietokone_logo_micro.png
        imageAlt: CMS reference image
        href: /about/
  - _template: quickStart
    id: cms-opener-quick
    title: CMS quick start
    prompt: '>'
    copyLabel: CMS copy command
    copiedLabel: CMS commands copied
    commands:
      - command: echo first
        comment: CMS first comment
      - command: echo second
        comment: CMS second comment
  - _template: countdown
    id: cms-opener-clock
    title: CMS countdown
    date: '2040-01-02T03:04:00Z'
    expiredText: CMS event started
    countdownLabels:
      days: CMS Days
      hours: CMS Hours
      minutes: CMS Minutes
      seconds: CMS Seconds
---
