let intervalId: ReturnType<typeof setInterval> | null = null;

export const keepAlive = (active: boolean): void => {
  if (active && !intervalId) {
    chrome.runtime.getPlatformInfo().catch(() => {});
    intervalId = setInterval(() => {
      chrome.runtime.getPlatformInfo().catch(() => {});
    }, 20000);
  } else if (!active && intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
};
