import type { TBSQuestion } from "@/types/tbs";
import type { TBSMockSet } from "../bar";
import mock1 from "./mock/mock-1.json";
import mock2 from "./mock/mock-2.json";
import mock3 from "./mock/mock-3.json";
import mock4 from "./mock/mock-4.json";
import mock5 from "./mock/mock-5.json";
import mock6 from "./mock/mock-6.json";

// REG TBS は通し模試用（4択72問＋TBS 8問）の6回分だけを持つ。⑤は①〜④で落とした判断の類題。一覧画面では「初見用」として1問ずつ並べる。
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
  {
    id: "reg-mock-tbs-5",
    name: "通し模試⑤",
    questions: mock5 as TBSQuestion[],
  },
  {
    id: "reg-mock-tbs-6",
    name: "通し模試⑥",
    questions: mock6 as TBSQuestion[],
  },
];
