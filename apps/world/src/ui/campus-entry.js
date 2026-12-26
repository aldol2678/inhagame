import { campusUiMode, updateCampusEntry } from './campus-mode.js';

const mode = campusUiMode(location.search, document.documentElement.dataset.campusDefault);
if (mode) {
  updateCampusEntry(document, mode);
  // The classic menu can enable the new lobby without a page reload.
  if (mode !== 'classic' || document.getElementById('world-lobby')) {
    const sheet = document.createElement('link');
    sheet.rel = 'stylesheet';
    sheet.href = '/src/ui/campus-entry.css?v=15';
    document.head.append(sheet);
  }
}
