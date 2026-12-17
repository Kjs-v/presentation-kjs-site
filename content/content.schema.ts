/**
 * THE single source of truth for what content the site has.
 *
 * - The frontend reads content that matches this schema (src/lib/content.ts).
 * - `npm run check:content` validates content/content.json against it (also runs on every build).
 * - Later, the backend will validate saves with it, and the admin page will generate its forms from it.
 *
 * To add or change a field:
 *   1. Change it here.
 *   2. Update content/content.json to match.
 *   3. Use it in the UI.
 * Use `.describe('...')` for a plain-English label. The admin page will show it to non-technical staff.
 */
import { z } from 'zod';

/**
 * A picture, video or PDF: either a file in the site (/media/...) or a file uploaded through the admin page
 * (stored on Vercel Blob, https://<store>.public.blob.vercel-storage.com/...).
 */
const mediaPath = z
  .string()
  .regex(
    /^(\/media\/|https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/).+\.(jpe?g|png|webp|svg|gif|mp4|webm|pdf)$/i,
    'Must be a /media/... file or an uploaded file',
  );
const sitePath = z.string().regex(/^\//, 'Must start with /');
const url = z.string().url();
const slug = z.string().regex(/^[a-z0-9-]+$/, 'Lowercase letters, numbers and dashes only');

const titleBody = z.object({
  title: z.string().min(1).describe('Title'),
  body: z.string().describe('Text (can be left empty when there are bullet points)'),
  points: z.array(z.string()).optional().describe('Bullet points under the text (optional)'),
});

const stat = z.object({
  value: z.union([z.number(), z.string()]).describe('Value'),
  prefix: z.string().optional().describe('Before the value, e.g. ₹'),
  suffix: z.string().optional().describe('After the value, e.g. + or acres'),
  label: z.string().describe('Label'),
});

const button = z.object({
  label: z.string().describe('Button text'),
  path: z.union([sitePath, url]).describe('Opens page (/gallery) or website (https://...)'),
  style: z.enum(['primary', 'secondary']).describe('Style'),
  newTab: z.boolean().optional().describe('Open in a new tab'),
});
/** One colour theme. Values are CSS colours (hex), or a CSS gradient where the name says so. */
const palette = z.object({
  bg: z.string().describe('Page background'),
  surface: z.string().describe('Cards and panels'),
  surfaceStrong: z.string().describe('Raised panels'),
  text: z.string().describe('Text'),
  muted: z.string().describe('Secondary text'),
  edge: z.string().describe('Borders'),
  accent: z.string().describe('Highlight (saffron buttons, current page)'),
  onAccent: z.string().describe('Text on the highlight colour'),
  heading: z.string().describe('Section headings'),
  eyebrow: z.string().describe('Small text above titles'),
  link: z.string().describe('Links'),
  headerBg: z.string().describe('Header background'),
  footerBg: z.string().describe('Footer background'),
  photoBg: z.string().describe('Background behind product photos'),
  scrim: z.string().describe('See-through background for labels over photos'),
  heroOverlay: z.string().describe('Gradient over big photos, so text stays readable'),
  heroText: z.string().describe('Text over big photos'),
  heroMuted: z.string().describe('Secondary text over big photos'),
  heroMutedBg: z
    .string()
    .describe('See-through strip behind the secondary text over big photos (e.g. the Unit subtitle), so it reads on any picture'),
  heroShadow: z.string().describe('Shadow under big titles (CSS text-shadow, or none)'),
  menuRing: z.string().describe('Faint dots and rings'),
  menuGlow: z.string().describe('Soft glow behind highlights'),
  shadow: z.string().describe('Shadows'),
});

const partner = z.object({
  name: z.string().describe('Name'),
  logo: mediaPath.describe('Logo'),
  link: sitePath
    .optional()
    .describe('Page opened by clicking the logo, e.g. a partner pitch (/pitches/mayora/)'),
});

export const siteSchema = z.object({
  name: z.string().describe('Company name'),
  tagline: z.string().describe('Tagline'),
  logo: mediaPath.describe('Logo (white lettering, for dark backgrounds)'),
  logoOnLight: mediaPath.describe('Logo with dark lettering, for white backgrounds (footer)'),
  icon: mediaPath.describe('Round logo mark shown alone in the header'),
  contact: z.object({
    phone: z.string().describe('Phone'),
    email: z.string().email().describe('Email'),
    address: z.string().describe('Address shown in the footer (each new line shows on its own line)'),
    mapLabel: z.string().describe('Map button text, e.g. Find us'),
    locations: z
      .array(
        z.object({
          label: z.string().describe('Name, e.g. Unit 1'),
          address: z.string().describe('Full address'),
          mapUrl: url.describe('Google Maps link'),
        }),
      )
      .min(1)
      .describe('Places offered by the Find us button (each opens its map)'),
  }),
  links: z
    .array(
      z.object({
        label: z.string().describe('Text (also read out by screen readers)'),
        url,
        icon: z
          .enum(['logo', 'linkedin', 'link'])
          .describe('logo = show the KJS logo instead of text; linkedin = LinkedIn icon; link = plain link'),
      }),
    )
    .describe('Footer links, after phone, email and map'),
  nav: z
    .array(z.object({ label: z.string().describe('Text'), path: sitePath.describe('Opens page') }))
    .describe('Header links, in order (the logo always links to the home page)'),
  partners: z.array(partner).describe('Client logos (slides and Customers sections)'),
  menu: z.object({
    notesLabel: z.string().describe('Notes button text'),
    themeToggleLabel: z.string().describe('Colour switch label (read out by screen readers)'),
    colour: z
      .object({
        whiteLabel: z.string().describe('Option that puts the site back to white'),
        multiLabel: z.string().describe('Option that opens the colour palette'),
        swatches: z
          .array(
            z.object({
              label: z.string().describe('Colour name'),
              color: z
                .string()
                .regex(/^#[0-9a-fA-F]{6}$/, 'A hex colour like #1c3a9e')
                .describe('Background colour (hex)'),
            }),
          )
          .min(1)
          .describe('Background colours offered in the palette'),
        customLabel: z.string().describe('Label of the "pick any colour" control'),
        scopeQuestion: z.string().describe('Question asked after picking a colour'),
        thisPage: z.string().describe('Answer: only this page'),
        allPages: z.string().describe('Answer: every page'),
        cancel: z.string().describe('Cancel button'),
      })
      .describe('Colour menu in the header'),
    download: z
      .object({
        label: z.string().describe('Download button text'),
        thisPage: z.string().describe('Option: save the page on screen as PDF'),
        fullProfile: z.string().describe('Option: save the whole company profile as one PDF'),
        preparing: z.string().describe('Shown while the full profile is being prepared'),
        offline: z.string().describe('Option: save the whole site on this device so it runs without internet'),
        offlineSaving: z
          .string()
          .describe('Shown while saving for offline; {done} and {total} become the file counts'),
        offlineReady: z.string().describe('Shown when the site is saved and can run without internet'),
        offlineFailed: z
          .string()
          .describe('Shown when some files could not be saved; {count} becomes how many'),
        offlineUnsupported: z.string().describe('Shown when this browser cannot run the site offline'),
      })
      .describe('Download menu in the header (PDF and Run Offline)'),
    pager: z
      .object({
        previous: z.string().describe('Read out for the left arrow, e.g. Previous page'),
        next: z.string().describe('Read out for the right arrow, e.g. Next page'),
      })
      .describe('Faint arrows at the left and right screen edges that go through the header pages in order'),
  }),
  theme: z.object({
    default: z.string().describe('Theme shown first (id of one of the palettes)'),
    fontHeading: z.string().describe('Heading font'),
    fontBody: z.string().describe('Body font'),
    googleFonts: z.array(z.string()).describe('Google Fonts to load (names), if any'),
    palettes: z
      .array(z.object({ id: slug.describe('ID'), label: z.string().describe('Name'), colors: palette }))
      .min(1)
      .describe('Colour themes. The corner menu switch cycles through them.'),
  }),
});

/** Home page ("/"): client logos and rotating packs, then key figures. */
export const homeSchema = z.object({
  intro: z.boolean().describe('Show loading intro on first visit'),
  title: z.string().describe('Big title, e.g. Trusted by global leaders'),
  clients: z
    .array(z.object({ name: z.string().describe('Client name'), logo: mediaPath.describe('Logo') }))
    .describe('Client logos under the title, in order'),
  summary: z.string().optional().describe('Text under the logos (optional; leave empty for none)'),
  buttons: z.array(button).describe('Buttons'),
  packs: z
    .array(
      z.object({
        name: z.string().describe('Product name'),
        brand: z.string().describe('Client'),
        image: mediaPath.describe('Pack photo with a see-through background'),
      }),
    )
    .min(3)
    .describe('Packs that turn in a circle next to the title'),
  stats: z.array(stat).describe('Key figures under the top section'),
});

/** Products, shown in the Gallery's Products tab ("/gallery/products"): rotating best sellers on top, the full catalogue below. */
export const productsPageSchema = z.object({
  title: z.string().describe('Title over the rotating products'),
  rotationSeconds: z.number().min(10).max(600).describe('Seconds for one full rotation (bigger = slower)'),
  catalogTitle: z.string().describe('Heading of the full product list'),
  allLabel: z.string().describe('Filter button that shows every group'),
  viewLabel: z.string().describe('Button that opens a product'),
});

/** The sections a unit page can show. Add a new id here (and a renderer in src/pages/unit.ts) for a new tab type. */
export const unitTabIds = [
  'products',
  'customers',
  'about',
  'machinery',
  'supply-chain',
  'certifications',
] as const;

export const unitSchema = z.object({
  id: slug.describe('ID (used in the URL, e.g. unit-1)'),
  title: z.string().describe('Title'),
  subtitle: z.string().describe('Subtitle'),
  summary: z.string().describe('Summary'),
  photo: mediaPath.describe('Big photo'),
  video: mediaPath
    .optional()
    .describe(
      'Optional: short silent video that loops over the big photo (mp4; the photo shows while it loads and in the PDF)',
    ),
  videoPoster: mediaPath
    .optional()
    .describe(
      "Optional: the video's first frame as a picture. Shown instead of the big photo while the video loads, so the video starts without a visible jump",
    ),
  videoLight: mediaPath
    .optional()
    .describe(
      'Optional: a smaller copy of the video (e.g. 960 px wide), played instead when the viewer is on a slow or data-saving connection',
    ),
  videoFullscreenLabel: z
    .string()
    .optional()
    .describe(
      'Optional: turns on the full-screen icon button at the bottom right of the video; this text is its tooltip and what screen readers say, e.g. Watch full screen',
    ),
  photoCaption: z.string().optional().describe("Label on the photo, e.g. Architect's render"),
  mapUrl: url.optional().describe('Google Maps link to this unit'),
  tabs: z
    .array(
      z.object({
        id: z.enum(unitTabIds).describe('Section'),
        label: z.string().describe('Button text'),
        url: url
          .optional()
          .describe('Optional: open this web address in a new tab instead of showing the section'),
        showAllLabel: z
          .string()
          .optional()
          .describe(
            'Optional (Products / Customers): show one row per group, with this button to open the rest',
          ),
        showLessLabel: z
          .string()
          .optional()
          .describe('Optional (Products / Customers): button that folds a group back to one row'),
      }),
    )
    .describe('Buttons over the photo (in order). Remove one to hide that section.'),
  productPacks: z
    .object({
      title: z.string().describe('Heading, e.g. Unit-1 products'),
      packs: z.array(slug).min(1).describe('Client packs shown, in order (clientPacks ids)'),
      showAllLabel: z.string().describe('Button that opens the full list'),
      showLessLabel: z.string().describe('Button that folds it back to one row'),
    })
    .optional()
    .describe('Optional: packs shown at the top of the Products section (one row, then "Show all")'),
  stats: z.array(stat).describe('Key numbers (About section)'),
  highlights: z.array(titleBody).describe('Highlights (About section)'),
});

export const productSchema = z.object({
  id: slug.describe('ID'),
  name: z.string().describe('Product name'),
  group: z.string().describe('Group, e.g. Wafers'),
  unit: slug.describe('Made in unit (unit id)'),
  description: z.string().describe('Description'),
  image: mediaPath.describe('Photo'),
  featured: z.boolean().describe('Best seller (shown in the rotating products)'),
  featuredImage: mediaPath.optional().describe('Cut-out image with a transparent background'),
  specs: z
    .array(z.object({ label: z.string().describe('Label'), value: z.string().describe('Value') }))
    .describe('Details, e.g. Item no. / Net weight / Pack'),
  order: z.number().int().describe('Display order'),
});

export const clientPackSchema = z.object({
  id: slug,
  name: z.string().describe('Pack name'),
  brand: z.string().describe('Client brand'),
  unit: slug.describe('Unit (unit id)'),
  image: mediaPath.describe('Photo'),
  order: z.number().int().describe('Display order'),
});

export const machinerySchema = z.object({
  id: slug,
  name: z.string().describe('Machine name'),
  description: z.string().describe('Description'),
  unit: slug.describe('Unit (unit id)'),
  image: mediaPath.describe('Photo'),
  order: z.number().int().describe('Display order'),
});

/** The extra sections the Gallery page can show (as buttons next to its title). */
export const galleryTabIds = ['machinery', 'products'] as const;

export const gallerySchema = z.object({
  tabs: z
    .array(
      z.object({
        id: z.enum(galleryTabIds).describe('Section'),
        label: z.string().describe('Button text'),
      }),
    )
    .describe('Buttons next to the Gallery title (in order). Remove one to hide that section.'),
  closeLabel: z.string().describe('Read out for the ✕ button that closes an open section'),
  videos: z
    .array(z.object({ src: mediaPath, poster: mediaPath, caption: z.string().describe('Caption') }))
    .describe('Videos (the first one is shown large)'),
  photos: z.array(z.object({ src: mediaPath, caption: z.string() })),
});

/** A certificate (e.g. food safety or quality), shown in the Certifications section of each unit it covers. */
export const certificationSchema = z.object({
  id: slug,
  name: z.string().describe('Certificate name'),
  issuer: z.string().describe('Issued by'),
  description: z.string().describe('What it covers'),
  validUntil: z.string().optional().describe('Valid until, e.g. March 2027'),
  image: mediaPath.optional().describe('Certificate or logo image (optional)'),
  units: z.array(slug).min(1).describe('Units it covers (unit ids)'),
  order: z.number().int().describe('Display order'),
});

/** Supply Chain (Unit 2 → Supply Chain): a 3D scene of the dispatch dock, then trucks driving across an India map. */
const latLon = z.tuple([z.number().describe('Latitude'), z.number().describe('Longitude')]);
export const supplyChainSchema = z.object({
  eyebrow: z.string().describe('Small text above the title'),
  title: z.string().describe('Title'),
  intro: z.string().describe('Text under the title'),
  steps: z
    .array(z.string())
    .length(3)
    .describe('The three step labels above the scene: loading, dispatched, delivered'),
  mapOutline: mediaPath.describe(
    'India outline (SVG with one path; mainland first, then each island as its own M…Z part; x = longitude, y = minus latitude)',
  ),
  origin: z.object({
    name: z.string().describe('Plant name'),
    city: z.string().describe('City, e.g. Hyderabad (Patancheru), Telangana'),
    mapLabel: z.string().describe('Label next to the plant on the map'),
    lat: z.number().describe('Latitude'),
    lon: z.number().describe('Longitude'),
  }),
  destinations: z
    .array(
      z.object({
        city: z.string().describe('City'),
        region: z.string().describe('Region, e.g. North'),
        lat: z.number().describe('Latitude'),
        lon: z.number().describe('Longitude'),
        via: z
          .array(latLon)
          .describe('Highway waypoints between the plant and the city (latitude, longitude)'),
        labelSide: z
          .enum(['left', 'right', 'top', 'bottom'])
          .describe('Where the city name sits next to its pin'),
      }),
    )
    .min(1)
    .describe('Cities the trucks deliver to'),
  chapters: z
    .array(
      z.object({
        kind: z
          .enum(['loading', 'dispatch', 'region', 'delivered'])
          .describe(
            'loading = dock scene; dispatch = truck leaves; region = deliveries to some cities; delivered = final map',
          ),
        railLabel: z.string().describe('Short label on the progress bar'),
        speed: z
          .number()
          .min(0.25)
          .max(5)
          .optional()
          .describe('Playback speed of this chapter (1 = normal, 2.2 = 2.2 times faster)'),
        title: z.string().describe('Title in the side panel'),
        caption: z.string().describe('Caption on the scene'),
        text: z.string().describe('Text in the side panel'),
        cities: z
          .array(z.string())
          .optional()
          .describe('Region chapters: the cities delivered in this chapter'),
        camera: z
          .object({
            lat: z.number().describe('Look at latitude'),
            lon: z.number().describe('Look at longitude'),
            distance: z.number().describe('Camera distance (bigger = further away)'),
            turn: z.number().describe('Camera turn in radians (small numbers, e.g. -0.12)'),
          })
          .optional()
          .describe('Region chapters: where the camera looks'),
      }),
    )
    .min(4)
    .describe('Chapters, in order: loading, dispatch, one or more regions, delivered'),
  regions: z
    .array(z.object({ label: z.string().describe('Text'), lat: z.number(), lon: z.number() }))
    .describe('Region names shown on the final map'),
  stats: z.array(stat).describe('Numbers shown when everything is delivered'),
  labels: z
    .object({
      stage: z.string().describe('Description of the scene for screen readers'),
      loadMeter: z.string().describe('Load meter label on the scene, e.g. Pallets'),
      loadedTag: z.string().describe('Tag shown when the truck is sealed'),
      chapter: z.string().describe('Word before the chapter number'),
      loadFactor: z.string().describe('Panel row: load factor'),
      palletsOnDock: z.string().describe('Panel row: pallets still on the dock'),
      truckStatus: z.string().describe('Panel row: truck status'),
      statusLoading: z.string().describe('Status while loading'),
      statusSealed: z.string().describe('Status once doors are sealed'),
      statusDeparted: z.string().describe('Status once the truck leaves'),
      delivered: z.string().describe('Panel row: delivered count, and the tag under each city'),
      onRoad: z.string().describe('Panel row: trucks on the road'),
      distance: z.string().describe('Panel row: distance covered'),
      km: z.string().describe('Unit after distances, e.g. km'),
      play: z.string().describe('Play button'),
      pause: z.string().describe('Pause button'),
      previous: z.string().describe('Previous chapter button (screen readers)'),
      next: z.string().describe('Next chapter button (screen readers)'),
      replay: z.string().describe('Replay button'),
      autoAdvance: z.string().describe('Auto-advance checkbox'),
      note: z.string().optional().describe('Small note under the controls (optional)'),
      noWebgl: z.string().describe('Shown when the browser cannot draw 3D'),
    })
    .describe('Words used on the page'),
});

/** KJS India ("/about", header link "KJS India"): the company story in sections that zig-zag across a curved line. */
const hexColour = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'A colour like #f2b43c');
export const aboutSchema = z.object({
  eyebrow: z.string().describe('Small text above the title'),
  title: z.string().describe('Title'),
  intro: z.string().describe('Text under the title'),
  colours: z
    .object({
      left: hexColour.describe('Left side (light)'),
      right: hexColour.describe('Right side (dark)'),
      accent: hexColour.describe('Curved line and highlights'),
    })
    .describe('Page colours'),
  fonts: z
    .object({
      heading: z.string().describe('Title font (CSS font-family)'),
      body: z.string().describe('Text font (CSS font-family)'),
      googleFonts: z.array(z.string()).describe('Google Fonts to load for this page (names)'),
    })
    .describe('Page fonts'),
  welcome: z
    .object({
      image: mediaPath.describe('Photo (fills the whole screen)'),
      alt: z.string().describe('What the photo shows'),
      seconds: z.number().min(1).max(60).describe('Seconds it stays before shrinking into the arrow button'),
      showAgainLabel: z.string().describe('Arrow button tooltip (and screen readers), e.g. Show the photo'),
    })
    .optional()
    .describe(
      'Full-screen photo shown when the page opens (optional). A key, a tap or scrolling tucks it into an arrow button at the top right; the arrow brings it back',
    ),
  sections: z
    .array(
      z.object({
        label: z.string().describe('Small label above the title, e.g. 01 · 2020'),
        title: z.string().describe('Title'),
        points: z.array(z.string()).min(1).describe('Bullet points under the title, in order'),
        media: z
          .discriminatedUnion('kind', [
            z.object({
              kind: z.literal('photo'),
              image: mediaPath.describe('Photo (shown in a circle)'),
              alt: z.string().describe('What the photo shows'),
              focus: z
                .string()
                .optional()
                .describe('Which part stays in the circle, e.g. 30% 50% (left-right, top-bottom)'),
            }),
            z.object({
              kind: z.literal('clients'),
              hubLabel: z.string().describe('Text in the middle of the turning client logos'),
            }),
          ])
          .describe('Circle: a photo, or the client logos (from Site settings → partners) turning'),
        stat: z
          .object({ value: z.string().describe('Big number, e.g. 95%'), label: z.string().describe('Label') })
          .optional()
          .describe('Big number (optional)'),
        link: z
          .object({ label: z.string().describe('Link text'), path: sitePath.describe('Page it opens') })
          .optional()
          .describe('Link under the text (optional)'),
      }),
    )
    .min(1)
    .describe('Sections, in order (photos alternate left and right)'),
});

/**
 * JV Partner pitch ("/jvpartner"): a PIN screen, then the market deck, one picture per slide, with a PDF download.
 * (Kept under the key "marico" so the database and any PIN saved in the admin page carry over.)
 */
export const maricoSchema = z.object({
  pageTitle: z.string().describe('Browser tab title'),
  lock: z.object({
    title: z.string().describe('Title on the PIN screen'),
    text: z.string().describe('Text on the PIN screen'),
    error: z.string().describe('Shown after a wrong PIN'),
    pinLength: z.number().int().min(4).max(8).describe('Number of digits'),
    pinHash: z
      .string()
      .regex(/^[0-9a-f]{64}$/, 'A SHA-256 hash (64 hex characters)')
      .describe('SHA-256 of the PIN (never the PIN itself)'),
  }),
  labels: z
    .object({
      stage: z.string().describe('Description of the deck for screen readers'),
      back: z.string().describe('Back button'),
      next: z.string().describe('Next button'),
      fullScreen: z.string().describe('Full screen button'),
      exitFullScreen: z.string().describe('Exit full screen button'),
      slide: z.string().describe('Word before the slide number, e.g. Slide'),
      of: z.string().describe('Word between slide numbers, e.g. of'),
      downloadPdf: z.string().describe('Download PDF button'),
      fileName: z.string().describe('Downloaded file name, without .pdf'),
      comingSoon: z.string().describe('Shown after the PIN while the deck has no slides yet'),
    })
    .describe('Words used on the page'),
  deck: z
    .object({
      slides: z
        .array(
          z.object({
            image: mediaPath.describe('Slide picture (16:9)'),
            alt: z.string().describe('What the slide says, for screen readers'),
          }),
        )
        .describe('Slides, in order (none yet: the coming-soon text is shown)'),
      pdf: mediaPath.optional().describe('The whole deck as a PDF, for the Download button (optional)'),
    })
    .describe('The deck'),
});

/** Slides are a "discriminated union": each `kind` has its own fields. Add a new kind here to add a new slide layout. */
const slideBase = { id: slug, title: z.string(), summary: z.string().optional() };
export const slideSchema = z.discriminatedUnion('kind', [
  z.object({ ...slideBase, kind: z.literal('cover'), image: mediaPath }),
  z.object({ ...slideBase, kind: z.literal('facts'), items: z.array(titleBody) }),
  z.object({ ...slideBase, kind: z.literal('logos') }),
  z.object({ ...slideBase, kind: z.literal('products'), productIds: z.array(slug) }),
]);

/** Every content section. Each key is one row in the database (sections table) and one form in the admin page. */
// The section names (describe) are what the admin page shows in its sidebar.
export const contentSections = z.object({
  site: siteSchema.describe('Site settings'),
  home: homeSchema.describe('Home page'),
  about: aboutSchema.describe('KJS India (about us)'),
  productsPage: productsPageSchema.describe('Products (in Gallery)'),
  units: z.array(unitSchema).describe('Units'),
  products: z.array(productSchema).describe('Products'),
  clientPacks: z.array(clientPackSchema).describe('Client packs'),
  machinery: z.array(machinerySchema).describe('Machinery'),
  gallery: gallerySchema.describe('Gallery'),
  supplyChain: supplyChainSchema.describe('Supply chain'),
  certifications: z.array(certificationSchema).describe('Certifications'),
  marico: maricoSchema.describe('JV Partner pitch'),
  slides: z.array(slideSchema).describe('Presentation slides'),
});

export type SectionKey = keyof typeof contentSections.shape;
export const sectionKeys = Object.keys(contentSections.shape) as SectionKey[];

/** The whole site: all sections, plus checks that span sections (e.g. a product must point at a real unit). */
export const contentSchema = contentSections.superRefine((c, ctx) => {
  const themeIds = c.site.theme.palettes.map((p) => p.id);
  if (!themeIds.includes(c.site.theme.default))
    ctx.addIssue({
      code: 'custom',
      path: ['site', 'theme', 'default'],
      message: `Unknown theme "${c.site.theme.default}"`,
    });
  const unitIds = new Set(c.units.map((u) => u.id));
  const productIds = new Set(c.products.map((p) => p.id));
  const checkUnit = (list: { unit: string }[], key: string) =>
    list.forEach((item, i) => {
      if (!unitIds.has(item.unit))
        ctx.addIssue({ code: 'custom', path: [key, i, 'unit'], message: `Unknown unit "${item.unit}"` });
    });
  checkUnit(c.products, 'products');
  checkUnit(c.clientPacks, 'clientPacks');
  checkUnit(c.machinery, 'machinery');
  const packIds = new Set(c.clientPacks.map((p) => p.id));
  c.units.forEach((u, i) =>
    u.productPacks?.packs.forEach((id, j) => {
      if (!packIds.has(id))
        ctx.addIssue({
          code: 'custom',
          message: `No client pack with id "${id}"`,
          path: ['units', i, 'productPacks', 'packs', j],
        });
    }),
  );
  c.certifications.forEach((cert, i) =>
    cert.units.forEach((u, j) => {
      if (!unitIds.has(u))
        ctx.addIssue({
          code: 'custom',
          path: ['certifications', i, 'units', j],
          message: `Unknown unit "${u}"`,
        });
    }),
  );
  const cities = new Set(c.supplyChain.destinations.map((d) => d.city));
  c.supplyChain.chapters.forEach((ch, i) =>
    (ch.cities ?? []).forEach((city, j) => {
      if (!cities.has(city))
        ctx.addIssue({
          code: 'custom',
          path: ['supplyChain', 'chapters', i, 'cities', j],
          message: `Unknown destination "${city}"`,
        });
    }),
  );
  c.slides.forEach((s, i) => {
    if (s.kind === 'products')
      s.productIds.forEach((id, j) => {
        if (!productIds.has(id))
          ctx.addIssue({
            code: 'custom',
            path: ['slides', i, 'productIds', j],
            message: `Unknown product "${id}"`,
          });
      });
  });
});

export type Content = z.infer<typeof contentSchema>;
export type Site = Content['site'];
export type Product = Content['products'][number];
export type Unit = Content['units'][number];
export type UnitTabId = (typeof unitTabIds)[number];
export type GalleryTabId = (typeof galleryTabIds)[number];
export type Slide = Content['slides'][number];
export type SupplyChain = Content['supplyChain'];
export type JvPartner = Content['marico'];
export type About = Content['about'];
export type Certification = Content['certifications'][number];
