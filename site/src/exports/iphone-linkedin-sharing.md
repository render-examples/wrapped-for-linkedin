# Sharing a card to LinkedIn on iPhone

December 9, 2026

## Why the card shares as a photo

The earlier single-card share passed the PNG and a caption containing the Wrapped website URL. The reported LinkedIn draft showed a link preview in place of the card. The caption URL was a likely cause. LinkedIn documents that a link preview and a photo compete for the same attachment. Opening LinkedIn separately with the caption in a feed URL could open the app, but the URL carried no image. [Caption and feed URL](../utils/linkedinShareLink.ts) · [LinkedIn photo sharing guide](https://www.linkedin.com/help/linkedin/answer/a527229)

**This card** sends the PNG with a caption that omits the Wrapped URL. It copies the same caption for drafts where LinkedIn drops the text. The user chooses LinkedIn in the share sheet. The browser cannot select or rank the destination app, and LinkedIn decides how to handle the image and text it receives. [Export flow](./README.md#iphone-png) · [W3C Web Share specification](https://www.w3.org/TR/web-share/#share-targets)

If LinkedIn appears under **More**, the user can tap **Edit**, add LinkedIn to **Favorites**, and drag it to the front. To use Photos instead, choose **Save Image** from the site’s menu, then **Save Image** in the image-only share sheet. The saved card is available under **Post → Photo** in LinkedIn. [Apple’s share menu guide](https://support.apple.com/guide/iphone/customize-sharing-options-iphc572ca489/ios) · [LinkedIn photo sharing guide](https://www.linkedin.com/help/linkedin/answer/a527229)

## Check on an iPhone

From `site/`, `npm run test:ios-share` uses Google Chrome with iPhone emulation to check the exported PNG, the clipboard write, and the tap that starts each share. Use a physical iPhone to check what LinkedIn does with the image.

1. Use the [mock export](../../fixtures/all-badges.xlsx) on an iPhone with LinkedIn installed. Record the iOS, browser, and LinkedIn versions.
2. Open **Share** and allow the current card to render. Tap **This card**, choose **LinkedIn** in the share sheet, and choose to share in a post if LinkedIn asks.
3. Verify the draft shows the card as a photo. If the caption is missing, paste it. Confirm the caption contains no Wrapped URL and the photo stays attached. Discard the draft.
4. Switch cards and select **Save Image** from the site’s menu. If the card is still rendering, tap again when prompted. Choose **Save Image** in the iPhone share sheet and confirm the saved card appears in LinkedIn’s photo picker.
