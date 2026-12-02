import type { TBSQuestion } from "@/types/tbs";
import type { TBSMockSet } from "../bar";
import mock1 from "./mock/mock-1.json";
import mock2 from "./mock/mock-2.json";

// REG TBS は通し模試用（4択72問＋TBS 8問）の2回分だけを持つ。一覧画面では「初見用」として1問ずつ並べる
export const regTBSQuestions: TBSQuestion[] = [];

export const regMockTBSSets: TBSMockSet[] = [
  { id: "reg-mock-tbs-1", name: "通し模試①", questions: mock1 as TBSQuestion[] },
  { id: "reg-mock-tbs-2", name: "通し模試②", questions: mock2 as TBSQuestion[] },
];
