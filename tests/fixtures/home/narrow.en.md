---
title: Mixed narrow layout fixture
description: Synthetic card layout at narrow and intermediate widths.
translationKey: cms-home-narrow
draft: false
blocks:
  - _template: features
    id: cms-narrow-features
    title: CMS feature cards
    preset: cards
    source:
      type: manual
    featureItems:
      - title: CMSFeatureWithAnUnbrokenTechnicalIdentifierForResponsiveTestingAcrossBrowserWidths20261223
        description: https://example.invalid/releases/download/ExtremelyLongFictionalArtifactIdentifierThatIsDisplayedInFullWithoutSpacesForThisTest20261223
        href: /about/
      - title: CMS normal feature
        description: Neighboring feature card.
  - _template: projects
    id: cms-narrow-projects
    title: CMS project cards
    columns: 2
    source:
      type: manual
    projectItems:
      - title: CMSProjectWithAnUnbrokenTechnicalIdentifierForResponsiveTestingAcrossBrowserWidths20261223
        description: https://example.invalid/releases/download/ExtremelyLongFictionalArtifactIdentifierThatIsDisplayedInFullWithoutSpacesForThisTest20261223
        href: /publications/
        linkText: Open synthetic project
      - title: CMS normal project
        description: Neighboring project card.
---
