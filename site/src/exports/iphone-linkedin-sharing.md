# Sharing a card to LinkedIn on iPhone

December 9, 2026

## Why the card shares as a photo

The earlier single-card share passed the PNG and a caption containing the Wrapped website URL. The reported LinkedIn draft showed a link preview in place of the card. The caption URL was a likely cause. LinkedIn documents that a link preview and a photo compete for the same attachment. Opening LinkedIn separately with the caption in a feed URL could open the app, but the URL carried no image. [Caption and feed URL](../utils/linkedinShareLink.ts) · [LinkedIn photo sharing guide](https://www.linkedin.com/help/linkedin/answer/a527229)

The site now sends only the PNG and copies the caption separately, as it does when sharing all cards on iPhone. The user chooses LinkedIn in the share sheet. The browser cannot select or rank the destination app, and LinkedIn decides how to open the incoming image. [Export flow](./README.md#iphone-png) · [W3C Web Share specification](https://www.w3.org/TR/web-share/#share-targets)

If LinkedIn appears under **More**, the user can tap **Edit**, add LinkedIn to **Favorites**, and drag it to the front. If the app is unavailable, **Save Image** saves the card to Photos for the user to select under **Post → Photo** in LinkedIn. [Apple’s share menu guide](https://support.apple.com/guide/iphone/customize-sharing-options-iphc572ca489/ios) · [LinkedIn photo sharing guide](https://www.linkedin.com/help/linkedin/answer/a527229)

## Check on an iPhone

From `site/`, `npm run test:ios-share` uses Google Chrome with iPhone emulation to check the exported PNG, the clipboard write, and the tap that starts each share. Use a physical iPhone to check what LinkedIn does with the image.

1. Use the [mock export](../../fixtures/all-badges.xlsx) on an iPhone with LinkedIn installed. Record the iOS, browser, and LinkedIn versions.
2. Open **Share** and allow the current card to render. Tap **This card**, choose **LinkedIn** in the share sheet, and choose to share in a post if LinkedIn asks.
3. Check the draft before pasting. It should show the exported card as a photo. Paste the caption and check that the photo stays attached. Discard the draft.
4. Switch cards and tap **This card** while the PNG is rendering. Once the prompt appears, tap **Share to LinkedIn** and choose **Save Image**. Confirm the saved card appears in the LinkedIn photo picker.
