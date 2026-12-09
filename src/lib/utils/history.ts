export function fetchBrowsingHistory(
  startTime: number,
  endTime: number,
  maxResults = 1500,
): Promise<chrome.history.HistoryItem[]> {
  return new Promise((resolve, reject) => {
    chrome.history.search(
      {
        text: "",
        startTime,
        endTime,
        maxResults,
      },
      (historyItems) => {
        if (chrome.runtime.lastError) {
          reject(new Error(chrome.runtime.lastError.message));
          return;
        }
        resolve(historyItems);
      },
    );
  });
}
