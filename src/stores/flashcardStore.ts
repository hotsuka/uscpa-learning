import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { practiceStorage } from "@/lib/storage/practiceStorage";
import type { FlashcardReview } from "@/types/flashcards";

interface FlashcardState {
  /** 自己採点の記録（古い順） */
  reviews: FlashcardReview[];
  addReview: (review: FlashcardReview) => void;
}

export const useFlashcardStore = create<FlashcardState>()(
  persist(
    (set) => ({
      reviews: [],

      addReview: (review) => {
        set((state) => ({ reviews: [...state.reviews, review] }));
      },
    }),
    {
      name: "uscpa-flashcards",
      // localStorage はiPadで容量があふれたため IndexedDB に保存する（practiceStorage.ts）
      storage: createJSONStorage(() => practiceStorage.stateStorage),
      onRehydrateStorage: () => practiceStorage.onRehydrate("uscpa-flashcards"),
      version: 1,
    },
  ),
);
