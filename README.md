# JSON Format

**Read API responses, extract fields, and see what changed between requests in Chrome.**

Open a URL that returns a JSON object or array. JSON Format turns the response into a collapsible tree right in the tab. Check a cover image, download a list of IDs, or compare the response with an earlier one without copying the whole payload into another tool.

**[Add to Chrome](https://chromewebstore.google.com/detail/json-format/cacimhdphkcihjfpnpmmndgjjnnfoobm)** · [Try the web editor](https://json.001024.com/) · [Watch the 35-second demo](https://www.youtube.com/watch?v=9PYJRRRqBBY) · [中文](README_CN.md)

![Hovering over an album cover URL in a JSON response reveals the image, dimensions, and file size](store-assets-3.3/screenshots/01-image-preview.png)

## Inspect a response in place

- **Did the API return the right cover image?** Hover over an image URL to see the image, dimensions, and available file details. MP4 links play a muted preview. Color values get a swatch.
- **Where does this field belong?** Use **Expand to level** to see the outer structure, then click the arrow or the space to the right of a node to explore it. Line numbers stay fixed when you collapse a branch.
- **Need just one object?** Right-click and choose **Copy node JSON**, or copy a single key or value. Switch to **Raw** to check exactly what the server returned.

## Try it yourself — extract every photo ID in an album

[Open the sample in the web editor](https://json.001024.com/#json=%7B%22photos%22%3A%5B%7B%22id%22%3A2401%2C%22title%22%3A%22Sunset%20Lake%22%7D%2C%7B%22id%22%3A2402%2C%22title%22%3A%22Boreal%20Forest%22%7D%5D%7D). You can try this without installing the extension.

1. Click **Filter**, type `photos.i`, and press **Tab** to complete `photos.id`. The path matches across the array without an index for each item.
2. Both panes show only matching branches, preserving their structure and order. The input is read-only until you clear or close the filter.
3. Choose **Copy JSON** to reuse the filtered object in another request, or download just the IDs as text.

| Action | Sample result (JSON shown without indentation) |
| --- | --- |
| **Copy JSON** | `{"photos":[{"id":2401},{"id":2402}]}` |
| **Comma list** | `2401,2402` |
| **One per line** | `2401` on the first line and `2402` on the second |

The extension offers the [same filter and export options](store-assets-3.3/screenshots/03-filter-and-export.png) under **Filter by field** in the response sidebar. Text exports keep commas and line breaks inside values as written. Objects and arrays use compact JSON.

## What changed since the last request?

Open the endpoint again in Chrome. Under **History**, select an earlier response from the same site. The current response appears on the left and the saved one on the right. Both panes scroll and collapse together, with separate highlights for added, removed, and changed fields.

In this example, `published` changed from `false` to `true` and the image width grew from `960` to `1440`. The API also added `featured` and removed `draft`.

![Side-by-side comparison highlighting publication status, image dimensions, and added and removed fields](store-assets-3.3/screenshots/04-history-diff.png)

## Already have JSON on your clipboard?

Click the extension icon, press `Alt + J`, or open the [web editor](https://json.001024.com/). Paste JSON from logs or DevTools on the left to see the formatted result on the right. **Automatic response formatting and history comparisons require the Chrome extension.**

- The [two-pane editor](store-assets-3.3/screenshots/02-editor-and-copy.png) scrolls both sides together. In JSON view, hovering over either pane highlights the corresponding line in both.
- Select **Keep escapes** to preserve sequences such as `\u4e2d`. Switch the output format to copy XML, [YAML](store-assets-3.3/screenshots/05-yaml-dark.png), or TOML. The TOML converter displays a warning when it turns `null` into the string `"null"`.
- At 10,000 expanded lines, the tree renders only the rows in and around the viewport. Browser Find can only see rendered rows. Search the input pane or the **Raw** response for full-text matches.

## Data and privacy

Formatting, filtering, and comparisons run in your browser. The extension saves up to 17 recent responses and their URLs in the current site's `localStorage`. Click **Clear all** next to **History** to remove that site's records.

Hovering over a media link requests the original URL. Hovering over a public IP sends that address to `json.001024.com/ipquery` for location and ISP details unless the result is cached. Both the editor and the extension classify private and special-use addresses locally.

## Run from source

Clone this repository, open `chrome://extensions/`, enable **Developer mode**, click **Load unpacked**, and select the project root containing `manifest.json`.

To build `JsonFormat.zip`, run these commands in the project root.

```bash
npm ci
node build.js
```

[Web editor and deployment guide (Chinese)](web/README.md) · ISC license
