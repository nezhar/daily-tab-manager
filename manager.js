// Names by collection key ("YYYY-MM-DD-timestamp"), refreshed by displayTabs
let collectionNames = {};

function getSearchQuery() {
  const searchInput = document.getElementById("searchInput");
  return searchInput ? searchInput.value.trim() : "";
}

function getDateFilterSelect() {
  return document.getElementById("dateFilterSelect");
}

function refreshDateFilterOptions(tabsByDay) {
  const select = getDateFilterSelect();
  if (!select || !window.TabDateFilters) {
    return window.TabDateFilters
      ? window.TabDateFilters.DEFAULT_DATE_FILTER
      : "months:3";
  }

  const previousValue = select.value || window.TabDateFilters.DEFAULT_DATE_FILTER;
  const options = window.TabDateFilters.getDateFilterOptions(tabsByDay);
  const hasPreviousValue = options.some(
    (option) => option.value === previousValue
  );

  select.innerHTML = "";
  options.forEach((option) => {
    const optionElement = document.createElement("option");
    optionElement.value = option.value;
    optionElement.textContent = option.label;
    select.appendChild(optionElement);
  });

  select.value = hasPreviousValue
    ? previousValue
    : window.TabDateFilters.DEFAULT_DATE_FILTER;

  return select.value;
}

document.addEventListener("DOMContentLoaded", () => {
  document
    .getElementById("collectButton")
    .addEventListener("click", async () => {
      try {
        const response = await chrome.runtime.sendMessage({
          action: "collectTabs",
        });
        if (response && response.count > 0) {
          alert(`Successfully collected ${response.count} tabs!`);
          displayTabs();
        } else {
          alert("No valid tabs to collect");
        }
      } catch (error) {
        alert("Error collecting tabs: " + error.message);
      }
    });

  document.getElementById("exportButton").addEventListener("click", exportTabs);
  document
    .getElementById("pasteMarkdownButton")
    .addEventListener("click", importCollectionFromMarkdown);
  
  // Add search functionality
  const searchInput = document.getElementById("searchInput");
  searchInput.addEventListener("input", () => {
    displayTabs(getSearchQuery());
  });

  const dateFilterSelect = getDateFilterSelect();
  if (dateFilterSelect) {
    dateFilterSelect.addEventListener("change", () => {
      displayTabs(getSearchQuery());
    });
  }

  displayTabs();
  setInterval(() => displayTabs(getSearchQuery()), 60000);
});

async function displayTabs(searchQuery) {
  // A refresh would discard a name that is being edited
  if (isEditingCollectionName()) return;

  try {
    const container = document.getElementById("container");
    const effectiveSearchQuery =
      typeof searchQuery === "string" ? searchQuery : getSearchQuery();
    const data = await chrome.storage.local.get([
      "tabsByDay",
      "highlightedCollections",
      "collectionNames",
      "collapsedDays",
    ]);

    // Editing may have started while the data was loading
    if (isEditingCollectionName()) return;

    const tabsByDay = data.tabsByDay || {};
    const highlightedCollections = data.highlightedCollections || {};
    collectionNames = data.collectionNames || {};
    const collapsedDays = data.collapsedDays || {};
    const selectedDateFilter = refreshDateFilterOptions(tabsByDay);
    const filteredTabsByDay = window.TabDateFilters.buildFilteredTabsByDay(
      tabsByDay,
      selectedDateFilter,
      effectiveSearchQuery,
      new Date(),
      collectionNames
    );

    // Sort days in reverse chronological order
    const sortedDays = Object.keys(filteredTabsByDay).sort().reverse();

    container.innerHTML = "";

    sortedDays.forEach((day) => {
      const filteredTabs = filteredTabsByDay[day];

      const dayBox = document.createElement("div");
      dayBox.className = "day-box";

      // Create header
      const dayHeader = document.createElement("div");
      dayHeader.className = `day-header ${
        collapsedDays[day] ? "collapsed" : ""
      }`;

      // Add click handler to the entire header
      dayHeader.addEventListener("click", (e) => {
        // Only toggle if the click was on the header itself or the toggle icon
        // not on any other interactive elements that might be in the header
        if (e.target.closest(".button-group") === null) {
          toggleDayCollapse(day);
        }
      });

      const headerLeft = document.createElement("div");
      headerLeft.className = "header-left";

      // Add collapse toggle icon (now just visual, not interactive)
      const toggleIcon = document.createElement("span");
      toggleIcon.className = "collapse-toggle";
      toggleIcon.innerHTML = collapsedDays[day] ? "&#9654;" : "&#9660;";
      headerLeft.appendChild(toggleIcon);

      const dayTitle = document.createElement("div");
      dayTitle.className = "day-title";
      dayTitle.textContent = formatDate(day);

      const tabCount = document.createElement("div");
      tabCount.className = "tab-count";
      tabCount.textContent = `${filteredTabs.length} tabs`;

      headerLeft.appendChild(dayTitle);
      headerLeft.appendChild(tabCount);
      dayHeader.appendChild(headerLeft);
      dayBox.appendChild(dayHeader);

      // Create content container
      const dayContent = document.createElement("div");
      dayContent.className = `day-content ${
        collapsedDays[day] ? "collapsed" : ""
      }`;

      // Group tabs by collection (timestamp)
      const collections = groupByCollection(filteredTabs);

      collections.forEach((collectionTabs, timestamp) => {
        const collectionHeader = document.createElement("div");
        collectionHeader.className = "collection-header";

        // Check if collection is highlighted
        const collectionKey = `${day}-${timestamp}`;
        const isHighlighted = highlightedCollections[collectionKey];
        if (isHighlighted) {
          collectionHeader.classList.add("highlighted");
        }

        const collectionTitle = createCollectionTitle(
          day,
          timestamp,
          collectionNames[collectionKey]
        );

        const buttonGroup = document.createElement("div");
        buttonGroup.className = "button-group";

        const highlightButton = document.createElement("button");
        highlightButton.className = `button highlight-button ${
          isHighlighted ? "active" : ""
        }`;
        highlightButton.title = isHighlighted ? "Unhighlight" : "Highlight";
        highlightButton.addEventListener("click", () => {
          toggleCollectionHighlight(day, timestamp);
        });

        const openCollectionButton = document.createElement("button");
        openCollectionButton.className = "button open-button";
        openCollectionButton.title = "Open Collection";
        openCollectionButton.addEventListener("click", () => {
          openAndRemoveCollection(day, timestamp);
        });

        const copyCollectionButton = document.createElement("button");
        copyCollectionButton.className = "button copy-markdown-button";
        copyCollectionButton.title = "Copy Collection as Markdown";
        copyCollectionButton.addEventListener("click", async () => {
          await copyCollectionAsMarkdown(day, timestamp);
        });

        const deleteCollectionButton = document.createElement("button");
        deleteCollectionButton.className = "button delete-button";
        deleteCollectionButton.title = "Remove Link";
        deleteCollectionButton.addEventListener("click", async () => {
          await removeCollection(day, timestamp);
          displayTabs(effectiveSearchQuery);
        });

        buttonGroup.appendChild(highlightButton);
        buttonGroup.appendChild(openCollectionButton);
        buttonGroup.appendChild(copyCollectionButton);
        buttonGroup.appendChild(deleteCollectionButton);

        collectionHeader.appendChild(collectionTitle);
        collectionHeader.appendChild(buttonGroup);

        const tabList = createTabList(collectionTabs, day);
        if (isHighlighted) {
          tabList.classList.add("highlighted");
        }

        dayContent.appendChild(collectionHeader);
        dayContent.appendChild(tabList);
      });

      dayBox.appendChild(dayContent);
      container.appendChild(dayBox);
    });
  } catch (error) {
    console.error("Error in displayTabs:", error);
  }
}

async function toggleDayCollapse(day) {
  try {
    const data = await chrome.storage.local.get("collapsedDays");
    const collapsedDays = data.collapsedDays || {};

    if (collapsedDays[day]) {
      delete collapsedDays[day];
    } else {
      collapsedDays[day] = true;
    }

    await chrome.storage.local.set({ collapsedDays });
    // Get the current search query and pass it to displayTabs
    const searchInput = document.getElementById("searchInput");
    await displayTabs(searchInput.value.trim());
  } catch (error) {
    console.error("Error toggling day collapse:", error);
  }
}

async function toggleCollectionHighlight(day, timestamp) {
  try {
    const data = await chrome.storage.local.get([
      "tabsByDay",
      "highlightedCollections",
    ]);
    const highlightedCollections = data.highlightedCollections || {};

    const collectionKey = `${day}-${timestamp}`;

    if (highlightedCollections[collectionKey]) {
      delete highlightedCollections[collectionKey];
    } else {
      highlightedCollections[collectionKey] = true;
    }

    await chrome.storage.local.set({ highlightedCollections });
    // Get the current search query and pass it to displayTabs
    const searchInput = document.getElementById("searchInput");
    await displayTabs(searchInput.value.trim());
  } catch (error) {
    console.error("Error toggling highlight:", error);
  }
}

function createCollectionTitle(day, timestamp, name) {
  const renameButton = document.createElement("button");
  renameButton.className = "collection-title rename-button";
  renameButton.title = "Rename Collection";

  if (name) {
    const nameLabel = document.createElement("span");
    nameLabel.className = "collection-name";
    nameLabel.textContent = name;
    renameButton.appendChild(nameLabel);
  }

  const timeLabel = document.createElement("span");
  timeLabel.className = "time-label";
  timeLabel.textContent = formatTime(timestamp);
  renameButton.appendChild(timeLabel);

  renameButton.addEventListener("click", () => {
    editCollectionName(renameButton, day, timestamp, name || "");
  });

  return renameButton;
}

function isEditingCollectionName() {
  return document.querySelector(".collection-name-input") !== null;
}

function editCollectionName(renameButton, day, timestamp, currentName) {
  const nameInput = document.createElement("input");
  nameInput.type = "text";
  nameInput.className = "collection-name-input";
  nameInput.value = currentName;
  nameInput.maxLength = 100;
  nameInput.placeholder = "Collection name";
  nameInput.setAttribute("aria-label", "Collection name");

  const editor = document.createElement("div");
  editor.className = "collection-title";
  editor.append(nameInput, renameButton.querySelector(".time-label"));

  let isFinished = false;
  const finishEditing = (name, keepFocus) => {
    // Removing the input can trigger another blur event
    if (isFinished) return;
    isFinished = true;

    // Only swap the title: rendering the whole list again would swallow the
    // click that ended the editing
    const newTitle = createCollectionTitle(day, timestamp, name);
    editor.replaceWith(newTitle);
    if (keepFocus) newTitle.focus();

    if (name !== currentName) {
      renameCollection(day, timestamp, name);
    }
  };

  nameInput.addEventListener("keydown", (event) => {
    if (event.isComposing) return;

    if (event.key === "Enter") {
      event.preventDefault();
      finishEditing(nameInput.value.trim(), true);
    } else if (event.key === "Escape") {
      finishEditing(currentName, true);
    }
  });
  nameInput.addEventListener("blur", () => {
    finishEditing(nameInput.value.trim(), false);
  });

  renameButton.replaceWith(editor);
  nameInput.focus();
  nameInput.select();
}

async function renameCollection(day, timestamp, name) {
  try {
    await updateCollectionNames((names) => {
      const collectionKey = `${day}-${timestamp}`;
      if (name) {
        names[collectionKey] = name;
      } else {
        delete names[collectionKey];
      }
    });
  } catch (error) {
    console.error("Error renaming collection:", error);
    alert("Error renaming collection: " + error.message);
    await displayTabs();
  }
}

// All changes to the names go through this lock, so that two changes at the
// same time, even in different windows, cannot overwrite each other
async function updateCollectionNames(applyChanges) {
  await navigator.locks.request("collectionNames", async () => {
    const data = await chrome.storage.local.get("collectionNames");
    const names = data.collectionNames || {};
    applyChanges(names);
    await chrome.storage.local.set({ collectionNames: names });
    collectionNames = names;
  });
}

function groupByCollection(tabs) {
  const collections = new Map();
  tabs.forEach((tab) => {
    const timestamp = tab.timestamp || 0;
    if (!collections.has(timestamp)) {
      collections.set(timestamp, []);
    }
    collections.get(timestamp).push(tab);
  });
  return new Map([...collections.entries()].sort().reverse());
}

function createTabList(tabs, day) {
  const tabList = document.createElement("div");
  tabList.className = "tab-list";

  tabs.forEach((tab, index) => {
    const tabItem = document.createElement("div");
    tabItem.className = "tab-item";

    const tabContent = document.createElement("div");
    tabContent.className = "tab-content";

    const tabTitle = document.createElement("div");
    tabTitle.className = "tab-title";
    tabTitle.textContent = tab.title || new URL(tab.url).hostname;
    tabTitle.addEventListener("click", () => {
      openAndRemoveTab(day, tab.timestamp, tab.url);
    });

    const tabUrlContainer = document.createElement("div");
    tabUrlContainer.className = "tab-url-container";

    const tabUrl = document.createElement("div");
    tabUrl.className = "tab-url";
    tabUrl.textContent = tab.url;
    tabUrl.title = tab.url; // Add tooltip

    tabUrlContainer.appendChild(tabUrl);

    const deleteButton = document.createElement("button");
    deleteButton.className = "button delete-button";
    deleteButton.title = "Remove Link";
    deleteButton.addEventListener("click", async () => {
      await removeTab(day, tab.timestamp, tab.url);
      // Get the current search query and pass it to displayTabs
      const searchInput = document.getElementById("searchInput");
      await displayTabs(searchInput.value.trim());
    });

    tabContent.appendChild(tabTitle);
    tabContent.appendChild(tabUrlContainer);
    tabItem.appendChild(tabContent);
    tabItem.appendChild(deleteButton);
    tabList.appendChild(tabItem);
  });

  return tabList;
}

function formatDate(dateString) {
  const options = {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  };
  return new Date(dateString).toLocaleDateString(undefined, options);
}

function formatTime(timestamp) {
  if (!timestamp) return "Older tabs";
  const date = new Date(timestamp);
  return date.toLocaleTimeString();
}

async function openAndRemoveTab(day, timestamp, url) {
  try {
    await chrome.tabs.create({ url });
    await removeTab(day, timestamp, url);
    // Get the current search query and pass it to displayTabs
    const searchInput = document.getElementById("searchInput");
    await displayTabs(searchInput.value.trim());
  } catch (error) {
    console.error("Error in openAndRemoveTab:", error);
  }
}

async function openAndRemoveCollection(day, timestamp) {
  try {
    const data = await chrome.storage.local.get("tabsByDay");
    const tabsByDay = data.tabsByDay || {};

    if (tabsByDay[day]) {
      const collectionTabs = tabsByDay[day].filter(
        (tab) => parseInt(tab.timestamp) === parseInt(timestamp)
      );

      // Open all tabs in the collection
      const openPromises = collectionTabs.map((tab) =>
        chrome.tabs.create({ url: tab.url })
      );

      // Wait for all tabs to open
      await Promise.all(openPromises);

      // Then remove the collection
      await removeCollection(day, timestamp);
      // Get the current search query and pass it to displayTabs
      const searchInput = document.getElementById("searchInput");
      await displayTabs(searchInput.value.trim());
    }
  } catch (error) {
    console.error("Error in openAndRemoveCollection:", error);
  }
}

async function removeTab(day, timestamp, url) {
  try {
    const data = await chrome.storage.local.get("tabsByDay");
    const tabsByDay = data.tabsByDay || {};

    if (tabsByDay[day]) {
      tabsByDay[day] = tabsByDay[day].filter(
        (tab) => !(tab.timestamp === timestamp && tab.url === url)
      );

      if (tabsByDay[day].length === 0) {
        delete tabsByDay[day];
      }

      await chrome.storage.local.set({ tabsByDay });

      // Remove name with the last tab of a collection
      if (!tabsByDay[day]?.some((tab) => tab.timestamp === timestamp)) {
        await renameCollection(day, timestamp || 0, "");
      }
    }
  } catch (error) {
    console.error("Error in removeTab:", error);
  }
}

async function removeCollection(day, timestamp) {
  try {
    const data = await chrome.storage.local.get([
      "tabsByDay",
      "highlightedCollections",
    ]);
    const tabsByDay = data.tabsByDay || {};
    const highlightedCollections = data.highlightedCollections || {};

    if (tabsByDay[day]) {
      tabsByDay[day] = tabsByDay[day].filter(
        (tab) => tab.timestamp !== timestamp
      );

      if (tabsByDay[day].length === 0) {
        delete tabsByDay[day];
      }

      // Remove highlight if exists
      const collectionKey = `${day}-${timestamp}`;
      if (highlightedCollections[collectionKey]) {
        delete highlightedCollections[collectionKey];
      }

      await chrome.storage.local.set({ tabsByDay, highlightedCollections });

      // Remove name if exists
      await renameCollection(day, timestamp, "");
    }
  } catch (error) {
    console.error("Error in removeCollection:", error);
  }
}

function escapeMarkdownText(value) {
  return value.replace(/([\\`*_{}\[\]()#+\-.!|>])/g, "\\$1");
}

function buildCollectionMarkdown(day, timestamp, tabs) {
  const numericTimestamp = Number(timestamp);
  const dateAndTime =
    numericTimestamp > 0
      ? `${formatDate(day)} - ${formatTime(timestamp)}`
      : `${formatDate(day)} - Older tabs`;
  const name = collectionNames[`${day}-${timestamp}`];
  const header = name
    ? `## ${escapeMarkdownText(name)} (${dateAndTime})`
    : `## ${dateAndTime}`;
  const lines = [header, ""];

  tabs.forEach((tab) => {
    const tabTitle = tab.title || new URL(tab.url).hostname;
    const escapedTitle = escapeMarkdownText(tabTitle);
    const safeUrl = tab.url.replace(/>/g, "%3E");
    lines.push(`- [${escapedTitle}](<${safeUrl}>)`);
  });

  return lines.join("\n");
}

async function copyTextToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textArea = document.createElement("textarea");
  textArea.value = text;
  textArea.style.position = "fixed";
  textArea.style.top = "-9999px";
  document.body.appendChild(textArea);
  textArea.focus();
  textArea.select();

  const didCopy = document.execCommand("copy");
  document.body.removeChild(textArea);

  if (!didCopy) {
    throw new Error("Clipboard copy is not supported in this environment.");
  }
}

async function copyCollectionAsMarkdown(day, timestamp) {
  try {
    const data = await chrome.storage.local.get("tabsByDay");
    const tabsByDay = data.tabsByDay || {};

    if (!tabsByDay[day]) {
      throw new Error("Collection not found.");
    }

    const collectionTabs = tabsByDay[day].filter(
      (tab) => String(tab.timestamp) === String(timestamp)
    );

    if (collectionTabs.length === 0) {
      throw new Error("Collection not found.");
    }

    const markdown = buildCollectionMarkdown(day, timestamp, collectionTabs);
    await copyTextToClipboard(markdown);
    alert(`Copied ${collectionTabs.length} links as Markdown.`);
  } catch (error) {
    console.error("Error copying collection as Markdown:", error);
    alert("Error copying collection as Markdown: " + error.message);
  }
}

function unescapeMarkdownText(value) {
  return value.replace(/\\([\\`*_{}\[\]()#+\-.!|>])/g, "$1");
}

function normalizeImportedUrl(rawUrl) {
  try {
    const parsedUrl = new URL(rawUrl);
    if (parsedUrl.protocol === "javascript:") {
      return null;
    }
    return parsedUrl.href;
  } catch (error) {
    return null;
  }
}

function parseMarkdownCollection(markdown) {
  const parsedTabs = [];
  const seen = new Set();
  const lines = markdown.split(/\r?\n/);

  lines.forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed) return;

    let match = trimmed.match(/^[*-]\s+\[(.*)\]\(<([^>]+)>\)\s*$/);
    if (!match) {
      match = trimmed.match(/^[*-]\s+\[(.*)\]\(([^)\s]+)\)\s*$/);
    }

    if (!match) return;

    const title = unescapeMarkdownText(match[1]).trim();
    const normalizedUrl = normalizeImportedUrl(match[2].trim());
    if (!normalizedUrl) return;

    const tabTitle = title || new URL(normalizedUrl).hostname;
    const tabKey = `${tabTitle}|${normalizedUrl}`;
    if (seen.has(tabKey)) return;

    seen.add(tabKey);
    parsedTabs.push({
      title: tabTitle,
      url: normalizedUrl,
    });
  });

  return parsedTabs;
}

async function importCollectionFromMarkdown() {
  try {
    const markdown = prompt(
      "Paste a collection in Markdown format.\n\nExample:\n- [Tab title](<https://example.com>)"
    );

    if (!markdown || !markdown.trim()) {
      return;
    }

    const parsedTabs = parseMarkdownCollection(markdown);
    if (parsedTabs.length === 0) {
      throw new Error("No valid Markdown links were found.");
    }

    const data = await chrome.storage.local.get("tabsByDay");
    const tabsByDay = data.tabsByDay || {};
    const timestamp = Date.now();
    const day = new Date().toISOString().split("T")[0];

    if (!tabsByDay[day]) {
      tabsByDay[day] = [];
    }

    const importedTabs = parsedTabs.map((tab) => ({
      url: tab.url,
      title: tab.title,
      date: day,
      timestamp,
    }));

    tabsByDay[day] = [...tabsByDay[day], ...importedTabs];
    await chrome.storage.local.set({ tabsByDay });

    const searchInput = document.getElementById("searchInput");
    await displayTabs(searchInput ? searchInput.value.trim() : "");
    alert(`Successfully imported ${importedTabs.length} links from Markdown.`);
  } catch (error) {
    console.error("Error importing Markdown collection:", error);
    alert("Error importing Markdown collection: " + error.message);
  }
}

async function exportTabs() {
  try {
    const data = await chrome.storage.local.get([
      "tabsByDay",
      "highlightedCollections",
      "collectionNames",
    ]);
    const exportData = {
      tabsByDay: data.tabsByDay || {},
      highlightedCollections: data.highlightedCollections || {},
      collectionNames: data.collectionNames || {},
      exportDate: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);

    const downloadLink = document.createElement("a");
    downloadLink.href = url;
    downloadLink.download = `tab-manager-export-${
      new Date().toISOString().split("T")[0]
    }.json`;

    document.body.appendChild(downloadLink);
    downloadLink.click();
    document.body.removeChild(downloadLink);

    URL.revokeObjectURL(url);
  } catch (error) {
    console.error("Error exporting tabs:", error);
    alert("Error exporting tabs: " + error.message);
  }
}

// Add new import function
async function importTabs() {
  try {
    // Create file input element
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = ".json";

    // Handle file selection
    fileInput.onchange = async (e) => {
      try {
        const file = e.target.files[0];
        if (!file) {
          return;
        }

        const reader = new FileReader();
        reader.onload = async (event) => {
          try {
            const importedData = JSON.parse(event.target.result);

            // Validate imported data structure
            if (
              !importedData.tabsByDay ||
              typeof importedData.tabsByDay !== "object"
            ) {
              throw new Error(
                "Invalid data format: missing or invalid tabsByDay"
              );
            }

            // Validate each tab entry
            for (const day in importedData.tabsByDay) {
              if (!Array.isArray(importedData.tabsByDay[day])) {
                throw new Error(
                  `Invalid data format: tabs for day ${day} is not an array`
                );
              }

              importedData.tabsByDay[day].forEach((tab, index) => {
                if (!tab.url || !tab.timestamp) {
                  throw new Error(
                    `Invalid tab data at day ${day}, index ${index}`
                  );
                }
              });
            }

            // Get current data
            const currentData = await chrome.storage.local.get([
              "tabsByDay",
              "highlightedCollections",
            ]);
            const currentTabs = currentData.tabsByDay || {};
            const currentHighlights = currentData.highlightedCollections || {};

            // Merge data
            const mergedTabs = { ...currentTabs };
            for (const day in importedData.tabsByDay) {
              if (mergedTabs[day]) {
                // If day exists, append new tabs
                mergedTabs[day] = [
                  ...mergedTabs[day],
                  ...importedData.tabsByDay[day],
                ];
              } else {
                // If day doesn't exist, add all tabs
                mergedTabs[day] = importedData.tabsByDay[day];
              }
            }

            const mergedHighlights = {
              ...currentHighlights,
              ...(importedData.highlightedCollections || {}),
            };

            // Save merged data
            await chrome.storage.local.set({
              tabsByDay: mergedTabs,
              highlightedCollections: mergedHighlights,
            });

            const importedNames = Object.entries(
              importedData.collectionNames || {}
            ).filter(([, name]) => typeof name === "string");
            await updateCollectionNames((names) =>
              Object.assign(names, Object.fromEntries(importedNames))
            );

            // Count imported tabs
            const importedTabCount = Object.values(
              importedData.tabsByDay
            ).reduce((total, dayTabs) => total + dayTabs.length, 0);

            alert(`Successfully imported ${importedTabCount} tabs`);
            displayTabs();
          } catch (error) {
            console.error("Error processing import:", error);
            alert("Error processing import: " + error.message);
          }
        };

        reader.readAsText(file);
      } catch (error) {
        console.error("Error reading file:", error);
        alert("Error reading file: " + error.message);
      }
    };

    // Trigger file selection
    fileInput.click();
  } catch (error) {
    console.error("Error in importTabs:", error);
    alert("Error importing tabs: " + error.message);
  }
}

async function removeAllData() {
  // Show confirmation dialog
  const confirmed = confirm(
    "Are you sure you want to remove all saved tabs and collections?\n\nThis action cannot be undone. You may want to export your data first."
  );

  if (confirmed) {
    try {
      // Clear all data from storage
      await chrome.storage.local.clear();

      // Refresh the display
      await displayTabs();

      alert("All data has been successfully removed.");
    } catch (error) {
      console.error("Error removing data:", error);
      alert("Error removing data: " + error.message);
    }
  }
}

// Add this to your DOMContentLoaded event listener
document.addEventListener("DOMContentLoaded", () => {
  // Existing button listeners...
  document
    .getElementById("collectButton")
    .addEventListener("click", async () => {
      try {
        const response = await chrome.runtime.sendMessage({
          action: "collectTabs",
        });
        if (response && response.count > 0) {
          alert(`Successfully collected ${response.count} tabs!`);
          displayTabs();
        } else {
          alert("No valid tabs to collect");
        }
      } catch (error) {
        alert("Error collecting tabs: " + error.message);
      }
    });

  document.getElementById("exportButton").addEventListener("click", exportTabs);
  document.getElementById("importButton").addEventListener("click", importTabs);

  // Add remove all button listener
  document
    .getElementById("removeAllButton")
    .addEventListener("click", removeAllData);

  displayTabs();
  setInterval(displayTabs, 60000);
});

// Theme toggle functionality
function initThemeToggle() {
  const themeToggle = document.getElementById("themeToggle");
  const toggleText = themeToggle.querySelector(".toggle-text");

  // Function to set theme
  async function setTheme(isDark) {
    if (isDark) {
      document.body.classList.add("dark-theme");
    } else {
      document.body.classList.remove("dark-theme");
    }

    // Save theme preference to storage
    await chrome.storage.local.set({ isDarkTheme: isDark });
  }

  // Toggle theme when button is clicked
  themeToggle.addEventListener("click", async () => {
    const isDarkTheme = document.body.classList.contains("dark-theme");
    await setTheme(!isDarkTheme);
  });

  // Load saved theme preference
  chrome.storage.local.get("isDarkTheme", (data) => {
    const prefersDark =
      data.isDarkTheme !== undefined
        ? data.isDarkTheme
        : window.matchMedia("(prefers-color-scheme: dark)").matches;

    setTheme(prefersDark);
  });
}

// Add this to the DOMContentLoaded event listener section
document.addEventListener("DOMContentLoaded", () => {
  // Initialize theme toggle
  initThemeToggle();

  // Existing code...
  document
    .getElementById("collectButton")
    .addEventListener("click", async () => {
      // ...existing code
    });

  document.getElementById("exportButton").addEventListener("click", exportTabs);
  document.getElementById("importButton").addEventListener("click", importTabs);
  document
    .getElementById("removeAllButton")
    .addEventListener("click", removeAllData);

  displayTabs();
  setInterval(displayTabs, 60000);
});
