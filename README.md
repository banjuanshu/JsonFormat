[![JSON Format 3.3 for Chrome](store-assets-3.3/promo/marquee-1400x560.png)](https://www.youtube.com/watch?v=9PYJRRRqBBY)

# JSON Format - Easy & Powerful Viewer

[中文](./README_CN.md) · [Watch the 35-second demo](https://www.youtube.com/watch?v=9PYJRRRqBBY) · [Screenshots](store-assets-3.3/screenshots) · [Try the web editor](https://json.001024.com/)

A lightweight, high-performance, and feature-rich JSON formatter extension for Chrome, fully compatible with Manifest V3.

This extension automatically detects raw JSON content in your browser and presents it in a beautifully formatted, collapsible tree view. It helps developers debug and view JSON data efficiently.

## Key Features

- **Auto-Formatting**: Automatically formats JSON responses into a readable tree structure.
- **JSON Editor**: A dedicated page (`editor.html`) for manual JSON input and formatting.
- **Keyboard Shortcuts**: Press `Alt + J` to quickly open the JSON Editor from any page.
- **Collapsible Trees**: Click the arrow or the empty space on an object or array's opening line to toggle it. Line numbers stay aligned with the fully expanded JSON.
- **Syntax Highlighting**: Color-coded output for keys, strings, numbers, booleans, and null values.
- **Response Sidebar**: Switch between Formatted and Raw, expand to a specific depth, or copy the result.
- **Field Filters**: Press Tab to complete a field path, keep matching branches, and export values separated by commas or line breaks.
- **Conversion**: View the result as XML, YAML, or TOML.
- **Previews**: Hover over an image or MP4 URL to preview it. Hovering over a public IP sends the address to `json.001024.com/ipquery` for location and ISP details unless cached. Private and special addresses are classified locally.
- **History Records**: Automatically saves your recent JSON views. Access them from the sidebar to revisit previous data.
- **Diff Comparison**: Compare the current JSON with any historical record side-by-side.
  - **Synchronized Scrolling**: Both sides scroll together for easier comparison.
  - **Aligned View**: Keys are aligned for easy comparison.
  - **Color Coding**: Visual indicators for Added (Green), Removed (Red), and Changed (Yellow) fields.
  - **Synchronized Collapsing**: Collapsing a node in the comparison view keeps the structure aligned.
- **Clickable URLs**: Automatically detects URLs in strings and converts them into clickable links.
- **History Management**: 
  - Collapsible sidebar panel to save space.
  - View timestamps and source URLs for each record.
  - Resize the panel by dragging.
  - Clear history with a single click.

## Installation

### From Chrome Web Store
[Download from Chrome Web Store](https://chromewebstore.google.com/detail/json-format/cacimhdphkcihjfpnpmmndgjjnnfoobm)

### Manual Installation (Developer Mode)

1. Clone or download this repository.
2. Open Chrome and navigate to `chrome://extensions/`.
3. Enable **Developer mode** in the top right corner.
4. Click **Load unpacked**.
5. Select the project directory (`JsonFormat`).

## Usage

1. Open any URL that returns a raw JSON response (e.g., API endpoints).
2. The extension will automatically format the JSON.
3. Use the **Right Panel** to access history.
4. Click on a history item to enter **Diff Mode**.
5. Drag the border of the history panel to resize it.

## Build

To build the project for the Chrome Web Store (minifies JS/CSS and creates a ZIP):

```bash
npm install
node build.js
```

The output `JsonFormat.zip` will be generated in the project root.

## License

ISC
