import { useCallback, useState } from "react";

const STORAGE_KEY = "uscpa-sidebar-collapsed";

const readCollapsed = (): boolean => {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
};

/**
 * PC表示の左サイドバーを畳んでいるか。
 * 次に開いたときも同じ状態にするため localStorage に残す。
 */
export function useSidebarCollapsed(): {
  collapsed: boolean;
  toggle: () => void;
} {
  const [collapsed, setCollapsed] = useState<boolean>(readCollapsed);

  const toggle = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        // 保存できなくても、この画面の中では切り替える
      }
      return next;
    });
  }, []);

  return { collapsed, toggle };
}
