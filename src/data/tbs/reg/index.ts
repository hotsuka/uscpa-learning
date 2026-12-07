import type { TBSQuestion } from "@/types/tbs";
import type { TBSMockSet } from "../bar";
import mock1 from "./mock/mock-1.json";
import mock2 from "./mock/mock-2.json";
import mock3 from "./mock/mock-3.json";
import mock4 from "./mock/mock-4.json";

// REG TBS は通し模試用（4択72問＋TBS 8問）の4回分だけを持つ。一覧画面では「初見用」として1問ずつ並べる。
// 1問は本番の過去問どおり1画面・解答欄5〜10個（作問ルール: docs/tbs-authoring-rules-reg.md）
export const regTBSQuestions: TBSQuestion[] = [];

export const regMockTBSSets: TBSMockSet[] = [
  {
    id: "reg-mock-tbs-1",
    name: "通し模試①",
    questions: mock1 as TBSQuestion[],
  },
  {
    id: "reg-mock-tbs-2",
    name: "通し模試②",
    questions: mock2 as TBSQuestion[],
  },
  {
    id: "reg-mock-tbs-3",
    name: "通し模試③",
    questions: mock3 as TBSQuestion[],
  },
  {
    id: "reg-mock-tbs-4",
    name: "通し模試④",
    questions: mock4 as TBSQuestion[],
  },
];
