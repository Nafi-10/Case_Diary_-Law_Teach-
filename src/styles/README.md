# Case Diary styles

`src/main.tsx` imports only `index.css`. The entry point loads fonts, design tokens,
shared components, layout, and feature owners. Add future rules to their owner
instead of appending a new site-wide override sheet.

- `tokens.css`: forest/gold branding, surfaces, text, the light record status
  palette, typography, spacing, radii, and shared elevation. The original short
  custom-property names remain aliases for compatibility.
- `base.css`: document defaults, native inputs, global focus treatment,
  screen-reader helpers, and the reduced-motion preference.
- `components/`: reusable controls, identity (brand/avatar/badge), panels, forms,
  data navigation, search, feedback, overlays, hearing rows, status records, section
  guides, the project footer, startup animation, and persistence feedback.
- `layout/`: sidebar navigation, topbar, and workspace/viewport layout.
- `features/`: each screen's rules and its responsive variants. Shared plan
  cards and the public product preview have their own owners; public pricing
  adds its page context to the shared plans. Public section/pricing container
  geometry belongs to `public-layout.css`.

## Cascade conventions

Shared primitives load before feature contexts. Record themes follow the generic
table/card features, and case-specific treatments follow record themes. Public
pricing follows shared plan cards. Section guide, project footer, and startup
styles retain their final contextual position.

Rules moved from the old base, public, and compact sheets retain their source
order inside each owner. Comma-separated rules spanning owners are split into
equivalent selector groups. Responsive rules stay beside their component, and
only adjacent identical media conditions are combined: overlapping width and
height conditions must retain their relative order. Some repeated selectors are
intentional later adjustments and are preserved to avoid changing that cascade.

The sidebar search carries both `.global-search` and `.sidebar-search`, so their
rules share `components/search.css`. Likewise, `.public-section` and the base
`.public-pricing` container share `features/public-layout.css`. These pairs have
equal-specificity declarations whose mobile behavior depends on source order.

Spacing and text tokens use the existing pixel values so responsive geometry
stays stable. Distinct editorial colors and unusual geometry remain local to
their feature rather than being rounded into a different design.

`--status-ink`, `--status-wash`, `--status-accent`, and `--status-badge` are local
record aliases. Set them through `.status-*` or `[data-tone]` using the semantic
`--status-active-*`, `--status-pending-*`, `--status-closed-*`,
`--status-archived-*`, and `--status-attention-*` tokens. This keeps badges, tables,
and mobile cards on the same palette.
