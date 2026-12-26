# Daily Tab Manager

A Chrome extension that helps you organize and manage your browser tabs by automatically collecting them into a daily timeline. Perfect for users who work with many tabs and want to keep them organized without losing track of important content.

## Features

- **Automatic Tab Organization**: Tabs are automatically saved and organized by day and time of creation
- **Collections**: Group tabs into collections with a single click and give them names
- **Timeline View**: View your tabs in a chronological timeline
- **Highlighting**: Mark important collections for easy reference
- **Markdown Copy**: Copy any saved collection as Markdown links
- **Markdown Paste**: Paste Markdown links to recreate a saved collection
- **Import/Export**: Backup and restore your tab collections
- **Trash**: Restore deleted tabs and collections or delete them permanently
- **Easy Access**: All saved tabs are accessible through a pinned tab

## How It Works

1. **Collection Management**:

   - Click "Collect All Current Tabs" to save all open tabs into a timestamped collection
   - Collections can be highlighted for importance
   - Open entire collections with a single click
   - Remove collections you no longer need

2. **Organization Features**:

   - Expand/collapse days to manage your view
   - Each collection shows the exact time it was created
   - Individual tabs display both title and URL
   - Easily remove individual tabs or entire collections, and restore them from the trash

3. **Data Management**:
   - Export your tab data as JSON for backup
   - Import previously exported data
   - Option to remove all data and start fresh

## Installation

1. Clone this repository or download the source code
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" in the top right
4. Click "Load unpacked" and select the extension directory
5. The extension will create a pinned tab automatically

## Usage

### Basic Operations

- **Save Current Tabs**: Click "Collect All Current Tabs" to save all open tabs
- **View Saved Tabs**: All saved tabs appear in the pinned manager tab
- **Open Tabs**: Click on any tab title to open it
- **Remove Tabs**: Use the red button next to each tab to move it to the trash

### Collections

- **Open Collections**: Click "Open Collection" to restore all tabs in a collection
- **Copy as Markdown**: Click the copy button on a collection to copy it as Markdown
- **Paste from Markdown**: Click "Paste Markdown Collection" and paste Markdown links
- **Highlight Collections**: Use the "Highlight" button to mark important collections
- **Rename Collections**: Click the name or time of a collection to rename it, press Enter to save or Escape to cancel
- **Remove Collections**: Click the red button on a collection to move it to the trash

### Trash

- **Open Trash**: Click "Trash" to see deleted tabs and collections, the most recently deleted first
- **Restore**: Click the green button to put a tab or collection back where it was
- **Delete Permanently**: Click the red button, or "Empty Trash" to delete everything in it

Opening a tab or collection removes it from the list without moving it to the trash. The trash is not part of exports.

### Data Management

- **Export Data**: Click "Export Data" to save your tab collections
- **Import Data**: Click "Import Data" to restore previously exported collections
- **Reset**: Use "Remove All Data" to clear all saved tabs and collections, including the trash

## Storage Structure

Data is stored in Chrome's local storage with the following structure:

```javascript
{
  "tabsByDay": {
    "YYYY-MM-DD": [{
      id: number,
      url: string,
      title: string,
      date: string,
      timestamp: number
    }]
  },
  "trashByDay": {
    "YYYY-MM-DD": [{
      // same as in tabsByDay, and:
      deletedAt: number,
      position: number
    }]
  },
  "highlightedCollections": {
    "YYYY-MM-DD-timestamp": boolean
  },
  "collectionNames": {
    "YYYY-MM-DD-timestamp": string
  },
  "collapsedDays": {
    "YYYY-MM-DD": boolean
  }
}
```

## Permissions

The extension requires the following permissions:

- `tabs`: For accessing and managing browser tabs
- `storage`: For saving tab data locally

## Contributing

Feel free to submit issues and enhancement requests!
