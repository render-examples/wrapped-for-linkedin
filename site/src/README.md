# Wrapped for LinkedIn Architecture

This document describes how the site is structured and how data moves through it. The site parses the analytics file in the browser, and the file never leaves the browser. The site has no backend. The top post shows in a LinkedIn embed, which the browser loads from linkedin.com.

The site uses React 19, TypeScript, and Vite. It runs on [Render](https://render.com/).

## Contents

- [Overview](#overview)
- [Directory Structure](#directory-structure)
- [Data Flow](#data-flow)
- [Components](#components)
- [Excel Parsing](#excel-parsing)
- [State](#state)
- [Utilities](#utilities)
- [Styles](#styles)
- [Deployment](#deployment)

## Overview

- All data stays in the browser. There is no backend for analytics data.
- React components show the data. Parsers in `utils/excel/` read the file. Code in `exports/` makes PNG and PDF files.
- The site uses strict TypeScript.
- The story cards work like Instagram stories. They autoplay, pause when you press and hold, and change when you tap or swipe.

## Directory Structure

```
src/
├── art/
│   └── palette.ts       # Brand colors and the card colorways
├── wraps/               # Wrapping paper, drawn with canvas 2D
│   ├── glyphData.ts     # LinkedIn's reactions and system icons as layered paths
│   ├── glyphs.ts        # Draw a glyph in brand colors, with heavier outlines
│   ├── patterns.ts      # The wraps: reaction repeats, icons on shapes, abstract prints, grain
│   ├── calendar.ts      # A wrap printed with the user's months, for the best month card
│   ├── prints.ts        # What a card is printed with: a wrap or the calendar
│   ├── curtain.ts       # The page curtain's layers of paper
│   └── stickers.ts      # One reaction on a disc, for the badges
├── cloth/               # Sheets of wrapping paper with cloth physics
│   ├── sheet.ts         # XPBD cloth pinned at its center, carried by a frame, brushed by the pointer
│   ├── scene.ts         # Camera, lighting, shadow, hit testing, and drawing every sheet
│   ├── choreo.ts        # Where the sheets go: a carousel, a curtain, or a scatter
│   └── gl.ts            # WebGL2 helpers
├── components/          # React UI components
│   ├── WrappedStories/  # Story cards and sharing
│   │   ├── WrappedStoriesContainer.tsx # The story stage, and the hidden deck of cards to export
│   │   ├── StageCopy.tsx           # The copy for each card on the story stage
│   │   ├── StoryCard.tsx           # One 4:5 share card, as exported
│   │   ├── ShareButton.tsx         # Export and share menu
│   │   ├── IosSharePrompt.tsx      # iPhone and iPad share prompt
│   │   ├── AndroidSharePrompt.tsx  # Share prompt for other phones
│   │   ├── CopyStatus.tsx          # Copy result, and the post text when the copy fails
│   │   ├── InAppBrowserNote.tsx    # Note for the LinkedIn app browser
│   │   ├── DownloadInstructions.tsx # Desktop share steps
│   │   ├── ShareModal.tsx          # Native dialog used by the two share modals
│   │   └── ShareModalHeader.tsx    # Header shared by the two share modals
│   ├── Header.tsx            # App header, which takes the color of the section under it
│   ├── FileUpload.tsx        # Landing page: the page-wide drop target, the steps, and the wraps
│   ├── HeroWraps.tsx         # The landing deck of wraps, moved by the wheel and by dragging
│   ├── BurnText.tsx          # Headline that burns in letter by letter
│   ├── PageCurtain.tsx       # Layers of wrapping paper that unwrap the page between pages
│   ├── ClothCanvas.tsx       # A canvas of cloth sheets driven by a choreography
│   ├── UnifiedDashboard.tsx  # Dashboard container
│   ├── YearSummary.tsx       # Summary metrics, and a bar chart of the year by month
│   ├── BadgesSection.tsx     # Earned badges
│   ├── BadgeEmblem.tsx       # One badge sticker
│   ├── TopPostsDisplay.tsx   # Top posts
│   ├── PostEmbed.tsx         # LinkedIn post embed, or a message when LinkedIn cannot show the post
│   ├── DemographicsView.tsx  # Audience demographics
│   ├── FinalMessage.tsx      # Closing section, with sheets tossed around the sign-off
│   ├── Icon.tsx              # SVG icon set
│   └── ErrorDisplay.tsx      # Error display
├── exports/             # PNG and PDF export (see exports/README.md)
│   ├── imageExport.ts   # Export one card as PNG
│   ├── batchImageExporter.ts # Export many cards
│   ├── pdfExport.ts     # Export cards as PDF
│   ├── cardFiles.ts     # Export all cards as PNG files for one share
│   └── imageCache.ts    # Cache for exported images
├── hooks/               # React hooks
│   ├── useCache.ts      # Save and clear cached data
│   ├── useShortcutKeys.ts # Window key shortcuts that skip modals, menus, and text fields
│   ├── useStoryNavigation.ts # Current story card and moves between cards
│   ├── useMediaQuery.ts # Whether a media query matches
│   ├── usePrefersReducedMotion.ts # The system's reduced motion setting
│   └── useSampleData.ts # Load the demo file
├── styles/              # Component styles
├── types/               # TypeScript types
│   ├── index.ts         # Shared types
│   └── wrappedStories.ts # Story card types
├── utils/               # Helper functions
│   ├── excel/           # Excel parsing, one parser per sheet
│   ├── badges.ts        # Badge rules
│   ├── bestMonthCalculator.ts # Find the best month
│   ├── cardDataMapper.ts # Map parsed data to story cards
│   ├── currentYear.ts   # The current year, for the edition chip, footer, and links
│   ├── formatters.ts    # Number and date formatting
│   ├── linkedinEmbed.ts # Build LinkedIn embed URLs
│   ├── linkedinShareLink.ts # Build LinkedIn share URLs
│   ├── monthlySeries.ts # Sum daily impressions and engagements by month
│   ├── storageManager.ts # localStorage wrapper
│   ├── storyTouch.ts    # Decide which taps change the story card
│   ├── venueComparison.ts # Compare reach to venue sizes
│   └── webShare.ts      # Share files through the system share sheet, or download them
├── App.tsx              # Root component
├── main.tsx             # Entry point
├── index.css            # Global styles and design tokens
├── App.css              # Page layout and footer styles
└── README.md            # This file
```

## Data Flow

### File Upload

```
User drops or selects an .xlsx file
        ↓
FileUpload calls processExcelFile(file)
        ↓
SheetJS reads the workbook
        ↓
One parser per sheet
├── parseDiscovery → Date range, impressions, members reached
├── parseFollowers → New followers
├── parseTopPosts → Top posts
├── parseDemographics → Audience demographics
└── parseEngagement → Impressions and engagements by day
        ↓
ParsedExcelData
        ↓
Saved to localStorage and passed to App
        ↓
App shows UnifiedDashboard
```

### Component Tree

```
App
├── Header
├── FileUpload (before upload, shows parse errors inline)
│   └── HeroWraps
├── UnifiedDashboard (after upload)
│   ├── WrappedStoriesContainer (the story stage, full screen below 1024px)
│   ├── YearSummary (summary metrics, your year by month)
│   ├── BadgesSection
│   ├── TopPostsDisplay
│   ├── DemographicsView
│   └── FinalMessage
└── PageCurtain (while the page changes)
```

## Wraps and cloth

Every card is printed with a wrap, a repeating pattern drawn in `wraps/patterns.ts`, except the best month card, which is printed with a calendar of the user's months. The wraps come in three kinds:

- Reaction repeats. `wraps/glyphData.ts` holds LinkedIn's six reactions as layered paths, each layer naming a color role. `wraps/glyphs.ts` prints them in brand colors with heavier outlines, which reads friendlier at wrap scale without changing the drawing.
- Icons on shapes. LinkedIn's system icons (people, briefcase, message, bell, video, image) sit on circles, arches, rounded squares, and leaves in brand lights. Each card's icon matches its stat: people for reach, briefcases for industry, bells for followers, posts for impressions, and globes and pins for the audience.
- Abstract prints, such as waves, dots, stripes, moons, and confetti.

Every print gets a layer of paper grain, renders once per size, and is cached. `wrapCanvas` takes a `density`, so a big sheet such as the curtain gets more motifs rather than bigger ones.

The best month calendar in `wraps/calendar.ts` has one tile per month, filled from the bottom to its engagements, with the best month in vermilion under a celebrate reaction. It lays out 3 × 4 on a sheet and 6 × 2 in the share card's art band.

The sheets are cloth. `cloth/sheet.ts` pins each sheet at its center and carries it with a frame: a position, two axes, and a normal. Stiffness pulls the sheet back toward the frame's plane, air drag and gusts make it billow as the frame moves, and the pointer brushes the sheet with its velocity instead of grabbing it. A loose sheet is softer and billows more. `cloth/scene.ts` draws every sheet in one canvas, with lighting, a paper back face, and a soft shadow, and tells whether a point is over a sheet, for the grab cursor.

A choreography in `cloth/choreo.ts` sets each sheet's frame every frame:

- `Carousel` lines sheets up along a lane. With `yaw`, the lane recedes; with `arc`, it bends, and the sheets turn with it; with spacing under 1, the sheets overlap; and `jitter` sets each sheet a little off its neighbors' angle. Together they fan the landing deck out on an arc in perspective. The wheel glides it, the user can drag and fling it, and `goTo` springs it to a sheet. A drag moves the grabbed sheet at the pointer's pace, scaled for how deep in the scene it sits, and also pulls it and its neighbors off the lane like a rubber band; they wobble back on release. The landing page and the story stage use it.
- `Curtain` sweeps layers of loose paper across the window, one over another, then peels them away, top first. `App` swaps the page while the top layer covers it. The curtain's canvas is `stacked`: each layer draws over the ones before it, because loose paper billows farther than the gap between layers and would cut through them.
- `Scatter` tosses sheets into slots around a box when it comes on screen, then lets them sway and drift with the scroll. The closing section uses it.

The landing deck's planes must not line up with its lane, or neighboring sheets cut through each other. Keep the lane's direction a clear angle off the sheets' faces when changing `yaw` or `turn`.

Without WebGL2, the landing page and the closing section leave out the sheets, the story stage shows each card's print flat, and the page changes without the curtain. With reduced motion, the sheets are still, the scatter shows its sheets in place, and the curtain is skipped.

### Export

```
User opens the share menu
    ↓
ShareButton exports the cards
├── PNG → imageExport.ts → html-to-image
├── All cards on desktop → pdfExport.ts → jsPDF
├── All cards on phones → cardFiles.ts → one PNG per card
├── Android PNG → share sheet → LinkedIn → paste text
├── Android all cards → share sheet with every card → LinkedIn → paste text
├── iPhone PNG → Save photo → share sheet → Save Image → Photos
├── iPhone all cards → Save photos → share sheet with every card → Save Images → Photos
├── iPhone prompt → Open LinkedIn → copied post text → LinkedIn
├── Phone download → linkedinShareLink.ts → copied post text → LinkedIn
└── Desktop → download → linkedinShareLink.ts → copied post text and pre-filled share URL
```

The LinkedIn app ignores the text in the share URL, so every **Open LinkedIn** button also copies the post text to the clipboard. It copies on every device, because iPadOS with a trackpad opens the app but does not report a touch screen. When Safari restores the page from its back-forward cache, `ShareButton` closes the share modal.

On phones, `ShareButton` shows one of two prompts. `isIOS()` in `webShare.ts` picks the prompt. "Android" means every touch device that `isIOS()` does not match.

On touch devices, the share menu offers all cards as PNG photos in place of the PDF. Desktop keeps the PDF.

- `IosSharePrompt` shows each step above its button. For one card, the user saves the photo, opens LinkedIn, and attaches the photo. For all cards, the steps are the same, but **Save photos** opens the share sheet with every card. If that share fails, the prompt downloads the cards. The share menu on iPhone says that sharing works best on a computer or an Android phone. The prompt says that the app is not natively supported on iPhone and tells the user to use Safari outside the LinkedIn app.
- `AndroidSharePrompt` has no save step. A tap on either menu option opens the share sheet at once when the files are ready, and the prompt opens only when they are not ready or the share fails. The LinkedIn app drops the text from a share with files, so the user pastes the copied text into the post.

The page cannot open LinkedIn or copy text when the export finishes, because phone browsers allow `window.open` and clipboard writes only during a tap.

## Components

### App.tsx

- Holds the parsed data and the error message in state.
- Shows `FileUpload` when there is no data, and `UnifiedDashboard` when there is.
- The logo and the Escape key return to the home page and clear the cache. Escape does nothing while a modal or menu is open.

`main.tsx` clears the cache when a new tab opens. It does this before the first render, so `FileUpload` cannot load old data.

### FileUpload.tsx

- Accepts `.xlsx` files dropped anywhere on the landing page, or chosen with the file picker.
- Shows an error inline when the file is not `.xlsx` or can't be read.
- Shows the **Open your analytics** and **Upload** buttons, an underlined sample data link, the export steps, and the privacy note.
- Holds the lane for the `HeroWraps` deck: beside the copy on desktop, and a band below it on smaller screens.
- Loads cached data on mount, and saves uploaded data to the cache.

On desktop, the landing page fits the window: the footer floats at the bottom over a progressive blur, so the wheel moves the deck instead of scrolling the page. The deck's canvas covers the window, and the sheets pass under the header and the footer. A faint engineering grid fades in from the window's top left and bottom right corners behind them.

`App` changes between the landing page and the dashboard behind `PageCurtain`, and draws the curtain's prints ahead of time when the browser is idle.

### Header.tsx

The header shows the title with the current year in a chip, and a Built on Render link. Over paper, a progressive blur and a paper tint keep it readable. A section can set `data-header-fg` to take the header over: the header drops its paper and uses that color for its type. The story stage sets it to the current card's type color and runs up under the header; the closing section sets it to paper.

### FinalMessage.tsx

The closing section is a window of ink with "See you in" the next year in the middle. Its heading burns in when it comes on screen, and a `Scatter` tosses sheets of wrapping paper around it.

### UnifiedDashboard.tsx

- Builds the story cards and the earned badges from the parsed data.
- Shows each section only when its data exists.
- Below 1024px, opens the stories full screen first. After the user closes them, a band at the top plays them again.

### YearSummary.tsx

Shows a band of total impressions, members reached, new followers, total engagements, best month, and median daily impressions. Below it, a bar chart shows impressions or engagements by month, with the best month in Iris. Pointing at a bar shows its value, and screen readers get each month's value.

### TopPostsDisplay.tsx

Shows the top posts in the order of the export, which ranks them by engagements. Each post with a post ID shows a LinkedIn embed and an **Open post** link.

### DemographicsView.tsx

Shows job titles, locations, industries, seniority levels, company sizes, and companies, each with percentage bars.

### WrappedStories/

- `WrappedStoriesContainer.tsx` is the story stage. The whole stage takes the current card's colorway, and the next card's ground wipes across the last one. The copy sits on the left and the card's sheet hangs on the right, in a carousel that springs to the current card. Labeled progress segments run along the top, and the controls and share button along the bottom. Cards autoplay every 6.5 seconds by default.
- Below 1024px, the stage covers the screen like a stories app, with the sheet above the copy and a close button. Escape also closes it.
- Press and hold the stage to pause. Tap the right side for the next card or the left third for the last one, or swipe. Taps on buttons, links, progress bars, and menus do not change the card.
- The arrow keys change cards and Space pauses, except when the focus is in a modal, menu, or text field.
- `StageCopy.tsx` renders the copy for each card type on the stage.
- `StoryCard.tsx` renders the 4:5 share card in its colorway. The stage keeps every card in a hidden deck offscreen, and the share button exports from there.
- `ShareButton.tsx` exports cards as PNG or PDF on desktop, or as PNG photos on phones, and opens the share flow.
- `IosSharePrompt.tsx` tells iPhone and iPad users how to share the cards to LinkedIn. If the share of all cards fails, it downloads them.
- `AndroidSharePrompt.tsx` shares the cards to LinkedIn on other phones.
- `DownloadInstructions.tsx` shows the steps to attach a downloaded card on desktop, or when sharing fails.

## Excel Parsing

`processExcelFile(file)` in `utils/excel/excelProcessor.ts` reads the file into an `ArrayBuffer`, parses it with SheetJS, and calls one parser per sheet. Every sheet is optional.

| Parser                  | Sheet                                 | Result                                                                                        |
| ----------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------- |
| `discoveryParser.ts`    | Discovery                             | Date range, total impressions, and members reached                                            |
| `followersParser.ts`    | Followers                             | Sum of new followers                                                                          |
| `topPostsParser.ts`     | Top posts                             | Posts in export order, which ranks them by engagements                                        |
| `demographicsParser.ts` | Demographics or Audience demographics | Items grouped by category and sorted by percentage. Category names can be singular or plural. |
| `engagementParser.ts`   | Engagement                            | Impressions and engagements by day, total engagements, and median daily impressions           |

`generateShareableCards(data)` in `utils/cardDataMapper.ts` turns `ParsedExcelData` into the list of story cards.

## State

`App.tsx` holds the state with `useState` and passes it to child components as props:

```typescript
const [data, setData] = useState<ParsedExcelData | null>(null);
const [error, setError] = useState<string | null>(null);
```

`hooks/useCache.ts` stores the parsed data in localStorage with an upload timestamp. `App.tsx` reads it before the first render, so a reload in the same tab goes straight back to the cards. A new tab clears it.

`hooks/useSampleData.ts` loads the demo file from `public/demo-data/`. Its dates run from December 2025 to December 2026. The cards read their years from these dates. The header, footer, and links use the current year from `utils/currentYear.ts`.

## Utilities

- `storageManager.ts` wraps localStorage.
- `formatters.ts` formats numbers and dates.
- `venueComparison.ts` compares reach to the capacity of a known venue.
- `linkedinShareLink.ts` builds LinkedIn share URLs with pre-filled text.
- `webShare.ts` shares files through the system share sheet, or downloads them.
- `badges.ts` decides which badges the user earned.
- `bestMonthCalculator.ts` finds the month with the most engagement.

## Styles

The design follows the Render brand system: PP Neue Montreal and its Mono, ink on paper, and Iris as the interface accent. Each story card has its own colorway, a brand ground with a light for its labels, defined in `art/palette.ts`. The wraps use the full brand palette.

Most components have one CSS file in `styles/`. `ShareModal.css` holds the styles for both share modals. `fonts.css` loads the fonts. `index.css` defines the color, type, radius, and motion tokens, base element styles, the shared `.button`, `.link`, `.overline`, and section heading styles, and the shared keyframes. Story cards size everything in container query units, so a card lays out the same on screen and in the 1080 × 1350 export.

## Deployment

`render.yaml` at the repository root defines the static site. Render runs `npm ci` and `npm run build` in `site/`, then serves `site/dist/`. All paths rewrite to `index.html`.

## Resources

- [Render docs](https://render.com/docs)
- [React docs](https://react.dev)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [Vite docs](https://vite.dev/)
- [SheetJS docs](https://docs.sheetjs.com/)
