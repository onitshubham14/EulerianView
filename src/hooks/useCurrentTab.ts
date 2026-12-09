import { useEffect, useState } from "react";

export interface ActiveTabInfo {
  id?: number;
  url: string;
  title: string;
}

export function useCurrentTab(): ActiveTabInfo {
  const [tabInfo, setTabInfo] = useState<ActiveTabInfo>({
    url: "",
    title: "",
  });

  useEffect(() => {
    const refresh = async () => {
      try {
        const [tab] = await chrome.tabs.query({
          active: true,
          currentWindow: true,
        });
        if (tab?.url) {
          setTabInfo({
            id: tab.id,
            url: tab.url,
            title: tab.title ?? tab.url,
          });
        }
      } catch (err) {
        console.debug("Could not query active tab:", err);
      }
    };

    refresh();

    const onUpdated = (
      _tabId: number,
      changeInfo: chrome.tabs.TabChangeInfo,
      tab: chrome.tabs.Tab,
    ) => {
      if (tab.active && (changeInfo.url || changeInfo.status === "complete")) {
        refresh();
      }
    };

    const onActivated = () => {
      refresh();
    };

    chrome.tabs.onUpdated.addListener(onUpdated);
    chrome.tabs.onActivated.addListener(onActivated);

    return () => {
      chrome.tabs.onUpdated.removeListener(onUpdated);
      chrome.tabs.onActivated.removeListener(onActivated);
    };
  }, []);

  return tabInfo;
}
