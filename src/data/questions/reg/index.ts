import type { FARQuestion, QuestionSet } from "@/types/questions";

// Proactive AICPA過去問DB（Multiple Choice Core: REG）の全問をチャプターのセクション単位で収録したもの。
// 2011〜2021年の Recently Released（正解のみ公開）は、Core MC と重複しない問題に英日の解説を付けて同じ単元へ追記した。
// 解説は出典の英文解説を元にし、選択肢ラベルの参照は選択肢の文面に置き換えてある（画面で選択肢をシャッフルするため）
import individualTaxation from "./individual-taxation.json";
import corporateTaxation from "./corporate-taxation.json";
import partnershipTaxation from "./partnership-taxation.json";
import trustsGiftExempt from "./trusts-gift-exempt.json";
import propertyTransactions from "./property-transactions.json";
import taxEthics from "./tax-ethics.json";
import contracts from "./contracts.json";
import salesContracts from "./sales-contracts.json";
import bankruptcy from "./bankruptcy.json";
import businessStructure from "./business-structure.json";
import agency from "./agency.json";
import federalRegulation from "./federal-regulation.json";

// ブループリントにあるのに過去問に無い・薄い論点（FBAR・FCPA・ACA・暗号資産・QBI・改正税法など）の補強用に作問したセット
import drillArea1 from "./drill-area1.json";
import drillArea2 from "./drill-area2.json";
import drillArea3 from "./drill-area3.json";
import drillArea4 from "./drill-area4.json";
import drillArea5 from "./drill-area5.json";

// 初見模試用（演習画面には出さず、模試の「初見」モードだけで出題する）
import freshMockArea1 from "./fresh-mock-area1.json";
import freshMockArea2 from "./fresh-mock-area2.json";
import freshMockArea3 from "./fresh-mock-area3.json";
import freshMockArea4 from "./fresh-mock-area4.json";
import freshMockArea5 from "./fresh-mock-area5.json";
import type { RegArea } from "./regScope";

// 並びは出典の過去問DBのチャプター順に合わせる（教材テキストと突き合わせやすいため）
export const regQuestionSets: QuestionSet[] = [
  individualTaxation,
  corporateTaxation,
  partnershipTaxation,
  trustsGiftExempt,
  propertyTransactions,
  taxEthics,
  contracts,
  salesContracts,
  bankruptcy,
  businessStructure,
  agency,
  // Core MC に章が無い雇用税・労働者区分などの連邦法規（ブループリント Area II-D）。RR 由来の問題だけ
  federalRegulation,
  drillArea1,
  drillArea2,
  drillArea3,
  drillArea4,
  drillArea5,
] as QuestionSet[];

// 初見模試用のセット。既存の問題は全問を演習済みで初見の実力が測れないため、演習画面には含めない
export const regFreshMockQuestionSets: { set: QuestionSet; area: RegArea }[] = [
  { set: freshMockArea1 as QuestionSet, area: "I" },
  { set: freshMockArea2 as QuestionSet, area: "II" },
  { set: freshMockArea3 as QuestionSet, area: "III" },
  { set: freshMockArea4 as QuestionSet, area: "IV" },
  { set: freshMockArea5 as QuestionSet, area: "V" },
];

// 模試の誤答レビューで問題IDから本文を引くための索引（初見模試用も含む）
const regQuestionById = new Map<string, FARQuestion>(
  [
    ...regQuestionSets,
    ...regFreshMockQuestionSets.map(({ set }) => set),
  ].flatMap((set) =>
    set.questions.map((q) => [q.id, q] as const),
  ),
);

export function getRegQuestionById(id: string): FARQuestion | undefined {
  return regQuestionById.get(id);
}
