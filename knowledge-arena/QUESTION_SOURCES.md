# KA-020 題庫來源與核對紀錄

2026-11-30：1317 題，共 16 個領域。所有題目為獨立 ID，正解、三個不同干擾項及原創解說；每局抽題與選項皆獨立洗牌。

| 題目來源 | 題數 | 核對方式 |
| --- | ---: | --- |
| 原有題庫 | 98 | 逐題閱讀並修訂容易產生歧義的表述 |
| 世界地理 | 308 | 156 個國家資料；首都英文名稱與兩份公開資料表交叉比對，洲別依七洲分類人工審閱；排除跨洲／首都易有歧義的題目、原有重複題 |
| 元素符號與原子序 | 236 | 與 IUPAC 原子序及元素符號表、公開元素資料表交叉檢查 |
| 英語詞彙 | 170 | 原創組題、依語境核閱常見繁體中文詞義 |
| 成語 | 90 | 依常見詞義人工核閱，參照教育部成語典，原創換句話說 |
| 常識 | 111 | 原創撰寫、人工核閱，排除時效性強與答案有爭議的問題 |
| SI 前綴 | 48 | 24 組 BIPM 標準前綴名稱、大小寫符號及十次方核對 |
| 數學邏輯 | 256 | 16 種題型，獨立以題幹數字重算答案，檢查干擾項不等於正解 |

## 參考

- UN Statistics Pocketbook: https://unstats.un.org/unsd/publications/pocketbook/
- Country/capital data comparison: https://github.com/icyrockcom/country-capitals/blob/master/data/country-list.csv
- Country/capital cross-check: https://github.com/katerinaSo/countries_cities_data/blob/master/country-capitals.csv
- IUPAC Periodic Table: https://iupac.org/what-we-do/periodic-table-of-elements/
- Element Data comparison: https://github.com/Bluegrams/periodic-table-data/blob/master/Periodica.Data/Data/ElementData.csv
- BIPM SI Prefixes: https://www.bipm.org/en/measurement-units/si-prefixes
- 教育部成語典：https://dict.idioms.moe.edu.tw/

## 檢查與限制

- 資料表保存在 `question-data.mjs`；題目由 `question-bank.mjs` 生成，原有題目在 `questions.mjs`。修改題庫資料順序時須同步更新多人協議版本，因為好友已見題目集合使用固定題庫索引的壓縮位元圖。
- `node scripts/test-knowledge-arena-bank.mjs` 檢驗全部題目結構及不同資料類型的對應答案，包含獨立數學重算。
- 官方數據與公開資料的交叉檢查，與人工題意審閱不同；人工題目不是每題都有獨立外部來源，不能把結構測試視為所有常識事實的外部證明。
- 歷史記錄留在當前瀏覽器；房主以雙方未遇過的題目優先出題，自己所有未見題用完後回收最早見過的題目。不清除歷史即可降低近期重複率。
