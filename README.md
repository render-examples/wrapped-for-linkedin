# Wrapped for LinkedIn

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/render-examples/wrapped-for-linkedin)

Wrapped for LinkedIn turns your LinkedIn analytics export into a year-in-review story, inspired by Spotify Wrapped. It shows your top posts, who saw your posts, and the badges you earned this year.

Wrapped for LinkedIn runs entirely in your browser. Your analytics file never leaves your device, and there is no backend. You can deploy your own copy to [Render](https://render.com/) for free.

Created by [Shifra Williams](https://www.linkedin.com/in/shifra-williams/) and [Venkata Naga Sai Kumar Bysani](https://www.linkedin.com/in/saibysani18/).

> [!NOTE]
> This project is not affiliated with, endorsed by, or connected to LinkedIn or Microsoft.

🫶 _Made with love for the developer community_

## Features

- **Shareable cards**: Download story cards as PNG or PDF and post them on LinkedIn. On phones, share one card or all cards as photos to the LinkedIn app from the share sheet.
- **Top posts**: See your posts ranked by engagements, with their impressions.
- **Badges**: Earn badges for 1M+ impressions, a 100K+ impression post, 1,000+ new followers, 20+ posts with 10+ engagements, or engagement in all 12 months.
- **Audience demographics**: See who saw your posts by job title, location, industry, seniority, company size, and company.
- **Story navigation**: Swipe through cards like Instagram stories. Cards autoplay, and you can press and hold to pause.
- **Demo data**: Try the app with sample data before you upload your own file.
- **Local caching**: The app caches your data in your browser, so it loads again when you reload the page. A new tab starts empty.

## Get your Wrapped for LinkedIn

1. Export your [LinkedIn analytics](https://www.linkedin.com/analytics/creator/content/?metricType=ENGAGEMENTS&timeRange=past_365_days) as an Excel file. The [Wrapped for LinkedIn landing page](https://wrappedforlinkedin.onrender.com/) has step-by-step instructions.
1. Open [wrappedforlinkedin.onrender.com](https://wrappedforlinkedin.onrender.com/) and upload the file.
1. Look through your stories and share the cards you like. On a computer, download one card as a PNG or all cards as a PDF. On a phone, share one card or all cards as photos. Pick LinkedIn in the share sheet, then paste the copied post text into your post.

## Run locally

You need Node.js 22.18 or later. Node runs the TypeScript files in `site/og/` and `site/fixtures/` directly, without a build step.

```bash
git clone https://github.com/render-examples/wrapped-for-linkedin.git
cd wrapped-for-linkedin
npm install --prefix site
bin/preview.sh
```

Open `http://localhost:5173`.

### Tests

```bash
npm test --prefix site
```

To check that Safari exports include the card art, run the WebKit test. Install the browser once with `npx playwright install webkit`.

```bash
npm run test:webkit --prefix site
```

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        File[LinkedIn analytics file] --> Site[React app]
        Site --> Cards[PNG and PDF exports]
        Embed[Top post embed]
    end
    LinkedIn[linkedin.com] --> Embed
```

The app runs entirely in your browser. The React app parses the file, builds the cards, and renders the PNG and PDF files on your device. The file and its contents are never sent to a server.

The top post shows in a LinkedIn embed, which your browser loads from linkedin.com like an embed on any other site. If the post is not public, LinkedIn shows an error in the embed.

## Project structure

| Path             | Contents                                                                        |
| ---------------- | ------------------------------------------------------------------------------- |
| `site/`          | React, TypeScript, and Vite app. See `site/src/README.md` for its architecture. |
| `render.yaml`    | Render Blueprint for the static site.                                           |
| `bin/preview.sh` | Starts the site's development server.                                           |

## Deploy to Render

Click **Deploy to Render** at the top of this README. The Blueprint creates one static site, `wrappedforlinkedin`. Render hosts static sites for free.

## Contribute

1. Fork the repository.
1. Create a feature branch.
1. Commit your changes.
1. Push the branch and open a pull request.

## License

This project uses the MIT License. See [LICENSE](LICENSE).

## Native support

The app is natively supported on desktop browsers and Android phones. It is not natively supported on iPhone. For the best experience on iPhone, use Safari outside the LinkedIn app and follow the manual share steps.
