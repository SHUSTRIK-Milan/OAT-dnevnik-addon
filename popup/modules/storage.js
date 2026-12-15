// popup/modules/storage.js — промис-обёртки над chrome.storage.local
export function storageGet(defaults) {
  return new Promise((resolve) => {
    chrome.storage.local.get(defaults, (res) => resolve(res || {}));
  });
}

export function storageSet(obj) {
  return new Promise((resolve) => {
    chrome.storage.local.set(obj, () => resolve());
  });
}