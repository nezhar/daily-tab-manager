(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.TabTrash = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  // Saved tabs and trash have the same structure: a list of tabs for each day.
  // Tabs of a day with the same timestamp belong to one collection.

  // Takes a collection, or only its tabs with the given URL, out of a list
  function takeTabs(tabsByDay, day, timestamp, url) {
    const isMatch = (tab) =>
      String(tab.timestamp || 0) === String(timestamp || 0) &&
      (url === undefined || tab.url === url);
    const dayTabs = tabsByDay[day] || [];
    const remainingTabs = dayTabs.filter((tab) => !isMatch(tab));

    if (remainingTabs.length > 0) {
      tabsByDay[day] = remainingTabs;
    } else {
      delete tabsByDay[day];
    }

    return dayTabs.filter(isMatch);
  }

  function addTabs(tabsByDay, day, tabs) {
    if (tabs.length > 0) {
      tabsByDay[day] = [...(tabsByDay[day] || []), ...tabs];
    }
  }

  function moveToTrash(tabsByDay, trashByDay, now, day, timestamp, url) {
    const collection = takeTabs(tabsByDay, day, timestamp);
    const deletedTabs = [];
    const remainingTabs = [];

    collection.forEach((tab, position) => {
      if (url === undefined || tab.url === url) {
        deletedTabs.push({ ...tab, deletedAt: now, position });
      } else {
        remainingTabs.push(tab);
      }
    });

    addTabs(tabsByDay, day, remainingTabs);
    addTabs(trashByDay, day, deletedTabs);
  }

  function restoreFromTrash(tabsByDay, trashByDay, day, timestamp, url) {
    const deletedTabs = takeTabs(trashByDay, day, timestamp, url);
    const collection = takeTabs(tabsByDay, day, timestamp);

    // Undo the latest deletion first, so that the positions are correct again
    deletedTabs
      .sort((a, b) => b.deletedAt - a.deletedAt || a.position - b.position)
      .forEach(({ deletedAt, position, ...tab }) => {
        collection.splice(position, 0, tab);
      });

    addTabs(tabsByDay, day, collection);
  }

  // Lists the collections in the trash, most recently deleted first
  function getDeletedCollections(trashByDay) {
    const collections = new Map();

    Object.keys(trashByDay).forEach((day) => {
      trashByDay[day].forEach((tab) => {
        const timestamp = tab.timestamp || 0;
        const collectionKey = `${day}-${timestamp}`;
        const collection = collections.get(collectionKey) || {
          day,
          timestamp,
          deletedAt: 0,
          tabs: [],
        };

        collection.tabs.push(tab);
        collection.deletedAt = Math.max(collection.deletedAt, tab.deletedAt);
        collections.set(collectionKey, collection);
      });
    });

    return Array.from(collections.values()).sort(
      (a, b) => b.deletedAt - a.deletedAt
    );
  }

  // Removes names or highlights of collections without tabs in any of the lists
  function removeUnused(valuesByCollection, ...tabLists) {
    const usedKeys = new Set();
    tabLists.forEach((tabsByDay) => {
      Object.keys(tabsByDay).forEach((day) => {
        tabsByDay[day].forEach((tab) => {
          usedKeys.add(`${day}-${tab.timestamp || 0}`);
        });
      });
    });

    Object.keys(valuesByCollection).forEach((collectionKey) => {
      if (!usedKeys.has(collectionKey)) {
        delete valuesByCollection[collectionKey];
      }
    });
  }

  return {
    takeTabs,
    moveToTrash,
    restoreFromTrash,
    getDeletedCollections,
    removeUnused,
  };
});
