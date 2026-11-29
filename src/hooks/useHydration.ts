import { useEffect, useState } from "react";
import { onPracticeStoresSettled } from "@/lib/storage/practiceStoresHydration";

/**
 * 画面を出してよい状態になったかを返すフック。次の2つがそろうと true になる。
 *
 * 1. クライアントでのマウント
 *    Zustand persist ストアのデータがSSRの初期値と異なる場合の
 *    React Error #418（ハイドレーション不一致）を防ぐ。
 * 2. 問題演習系の4ストアの IndexedDB からの読み込み
 *    読み込みは非同期なので、済む前に画面や同期を動かすと空の履歴を前提に動いてしまう。
 */
export function useHydration() {
  const [mounted, setMounted] = useState(false);
  const [storesReady, setStoresReady] = useState(false);

  useEffect(() => {
    setMounted(true);
    return onPracticeStoresSettled(() => setStoresReady(true));
  }, []);

  return mounted && storesReady;
}
