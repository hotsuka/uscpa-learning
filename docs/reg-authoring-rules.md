# REG作問ルール（4択・TBS、2026年12月受験用）

範囲は `reference/AICPA_Blueprints_2026.pdf` の REG節（p47-64）。タスク文に無い論点は出さない。
贈与税・遺産税・信託所得税、like-kind exchange、§1231/1245/1250 の詳細、法人の清算・再編・redemption、
パートナーシップ持分の売却・清算分配、passive activity の詳細計算は TCP 側なので出題しない。

## 法律の年度（最重要）

- AICPA は 2024・2025年発効の規定（OBBBA = P.L. 119-21）を 2026-07-01 から、それより後に発効する規定は発効の6か月後から出題対象としている。
  2026-01-01 発効の規定も対象とみなす
- 既存の過去問・古い教材は改正前の法律で書かれているので、数字や扱いをそのまま写さない。
  改正に関わる論点は irs.gov または law.cornell.edu / congress.gov を WebFetch して確認し、確認できなければその論点を使わない
- **インフレ調整される金額・税率は暗記を求めない**（ブループリント REG3）。使うときは問題文に与える
  （標準控除、§179上限、QBIの閾値、401(k)・HSA上限、Social Security賃金上限、税率表など）
- 2025年と2026年で扱いが違う規定（下記★）を問うときは、問題文に課税年度を明記する
- 賃金に残業代・チップは含まれない前提（ブループリント REG3）なので、チップ・残業代控除は出題しない

要注意の改正（作問時に各自で裏を取ること）:
100%ボーナス償却の恒久化（2025-01-19 より後に取得した資産）／§179上限引上げ／国内R&Dの即時費用化 §174A（2025年以後開始）／
§163(j) ATI が EBITDA ベースに復帰／SALT上限引上げとMAGIによる縮小／65歳以上の追加控除（2025〜2028）／QBI恒久化★2026年からの最低控除／
雑多な項目別控除・人的控除の恒久停止／住宅ローン利子75万ドル枠の恒久化★PMI／★法人寄附の1%下限・個人寄附の0.5%下限・非項目別の寄附控除（2026）／
★賭博損失90%（2026）／★ACA前払税額控除の返還上限撤廃（2026）／★Form 1099-NEC・MISC の $2,000 基準（2026支払分）／クリーンエネルギー系税額控除の終了

## 4択

出力: `src/data/questions/reg/_staging/<section>.json`。トップレベルは配列。

```json
{
  "id": "reg-fresh1-001",
  "topic": "<指定の topic 値>",
  "subtopic": "<English 短い論点名>",
  "stem": "...",
  "choices": [{ "label": "A", "text": "..." }, { "label": "B", "text": "..." }, { "label": "C", "text": "..." }, { "label": "D", "text": "..." }],
  "correctAnswer": "B",
  "explanation": "English",
  "explanationJa": "日本語",
  "references": ["IRC §179(b)"],
  "difficulty": "basic | intermediate | advanced",
  "source": "Original - REG Practice"
}
```

公開過去問（2011〜2021年）の統計に形を合わせる:

| | 語数（stem） | 計算問題（選択肢が数値） | 難易度 basic/int/adv |
| --- | --- | --- | --- |
| Area I・II | 中央値25〜40、上限90 | 5〜10% | 35/45/20 |
| Area III〜V | 中央値45〜55、上限90 | 50〜55% | 25/45/30 |

- 1問＝1論点。1〜3段の計算で終わらせ、長い多段計算にしない（BAR初見模試v1は長すぎて作り直しになった）
- stem の表は「 | 」区切りの行で書く（Markdown表 `|---|` は不可）。組合せ選択肢は stem 末尾に列見出し行 `X | Y` を置き、選択肢を `Yes | No` とする
- 誤答は典型的な誤りから逆算し、解説で「なぜその値・文言が誤りか」に触れる
- 正解の位置を A〜D に均等に散らす
- 正解だけが目立って長い・詳しい選択肢にしない
- 解説で選択肢をラベルで参照しない（`Choice B` `選択肢B` `(A)` 不可。シャッフル表示のため値・文言で参照する）
- 解説に疑念語句を書かない（Wait / Hmm / Let me … / not among the choices / closest answer / doesn't match / do not match）
- 計算問題は解説に計算式と正解の値を必ず書く
- 曖昧にしない。「正解になりうる選択肢がちょうど1つ」を、各誤答に対して自分で反証してから確定する
- 前提（material participation、filing status、年度、basis の有無、UCC 適用の有無、契約類型など）を問題文に明記する
- 既存問題の複製は禁止。人名・会社名・数字・状況はすべて新しく作る
- 冒頭の文型や主人公名（Smith / Jones など）を使い回さない

## TBS

基本は `docs/tbs-authoring-rules.md`（執筆順序・検算スクリプト・スキーマ・絶対禁止）を読む。REGの差分:

| 項目 | REG |
| --- | --- |
| 出力先 | `src/data/tbs/reg/_staging/<file>.json`、検算 `src/data/tbs/reg/_staging/calc/<id>.calc.mjs` |
| subject / id / source | `"REG"` / `reg-tbs-<slug>-00N` / `"REG TBS Practice (original)"` |
| タスク数・時間 | 4〜6個、`estimatedMinutes` 14〜16（本番は8問を約120分） |
| Exhibit | 2〜4枚、ダミー情報を含む |
| research型 | **使わない**（採点が数字だけなので IRC §199A などを判別できない）。リサーチは条文・規則の抜粋を Exhibit に置き、根拠の条項を select で選ばせる |
| references | IRC / Treas. Reg. / Circular 230 / UCC |

- Form 1040・1120・1120S・1065・Schedule M-1 のレビュー、source documents（W-2、1099、K-1、固定資産台帳、試算表）との突き合わせ、
  「自動診断チェックが出したメッセージの解消（誤りか・正しいか・訂正額）」を積極的に使う
- number型の指示に "(in whole dollars, no commas)" を明記。負の値を求めるなら符号の付け方を明記
- 税率・閾値など必要な年度数値はすべて Exhibit に与える

検証: `node scripts/check-tbs.mjs --strict src/data/tbs/reg/_staging`、`node scripts/verify-tbs-calc.mjs src/data/tbs/reg/_staging`
