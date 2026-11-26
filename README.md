# 알파에이지 — 초개인화 건강분석

건강보험공단 검진·문진·복용약물·진료비를 받아 **생체나이 · 질환별 위험나이 · 암 위험 · 약물-영양 · 체형·식단 · 진료비**를 분석하고,
결과지(8쪽 + 근거 문헌 부록)를 웹 화면·PDF·이메일로 제공합니다. 모바일·태블릿·PC 반응형입니다.

## 빠른 시작

```bash
npm install
cp .env.example .env          # AUTH_SECRET 등 채우기, 시연은 ALLOW_DEMO_LOGIN=true
npx prisma db push
npm run db:seed               # 약품 DB 28,359개 제품 + 설정표 + 근거 문헌 + 데모 사용자(홍길동)
npm run dev                   # http://localhost:3000
npm test                      # 엔진 단위 테스트 (문서 예시값 검증)
```

## 기획서 대응표

| 기획서 | 구현 |
|---|---|
| 1. URL 모바일·태블릿·PC | Next.js 반응형 웹. 결과지는 A4 레이아웃, 700px 이하에서 1열로 재배치 |
| 2. 카카오·네이버·구글 자동가입 + 이메일 인증·전화·이름·성별 | `src/auth.ts` (Auth.js), `/onboarding` (6자리 이메일 코드, `/api/email/*`) |
| 3-1) 공단 API (검진·문진·복용약·진료비) | `src/lib/server/nhis.ts` — 간편인증 2단계 공급자 인터페이스. `MOCK`(시연) / `CODEF` 어댑터. 서버 간 적재 API `POST /api/nhis/import` |
| 3-2) 공단 데이터 수기 입력 | `/input/manual` (검진 17항목·요단백·간염, 공단 문진, 암 추가 문진 남6/여10, 식습관, 복용약 검색, 3년 진료비) |
| 3-3) 사진으로 검진·약 입력 | `/input/photo` → `POST /api/ocr` (Claude 비전 + 구조화 출력) → 입력 화면에 채워 확인 후 저장 |
| 4. 웹 결과 + PDF 다운로드 + 본인 이메일 | `/report/[id]`, `GET /api/reports/[id]/pdf` (헤드리스 크로미움, 넘치는 쪽 자동 맞춤), `POST /api/reports/[id]/email` |
| 5쪽1 생체나이 = 동일 성·연령 평균 대비 | 같은 성별·나이 평균 대비 표준정규분포 환산 — `engine/bioAge.ts` (아래 「생체나이 계산 로직」) |
| 5쪽2 가장 먼저 챙길 3가지 (위험 순, 모두 건강하면 중요 순) | `engine/priorities.ts` + `ImportanceItem` 표 |
| 5쪽3 바꿀 습관 = 논문 기반 콘텐츠 DB + 룰 | `HabitContent` 표(트리거 위험요인 + 근거 문헌) |
| 6쪽 지표별 나이 + 가중치 합산 | 지표 나이(±10세) → 영역·종합 = 지표 나이 가중평균(±10세). 질환 나이 = Σ(지표 나이 × ln 위험비) ÷ Σ ln 위험비 |
| 7쪽 질환 나이의 원인 지표 표시, 진단·조절 상태 제거, '위험을 올린 원인' 강조 | 3쪽: 질환별 원인 지표 카드(+/−세), 진단 카드 삭제, 원인→질환 연결도 강조 |
| 8쪽 논문 근거 표시 | 4쪽 암별 [번호] + 하단 논문 근거, 9쪽 전체 근거 문헌 |
| 10쪽 약 성분 → 고갈 영양소, 보고 확실한 것만 | 약품 DB `추천엔진사용=Y`(근거 A·B)만 사용, C 등급 제외, 복용기간 조건 확인 |
| 11쪽 BMI·허리 체형 + 질환·식단 DB 룰 매칭 | 8체형 `BodyType`, 16개 `DietTag`, `DietPattern`, `DietLibraryItem`, 도시락 `MealProduct` 매칭 |
| 12쪽 동일 연령 3년 진료비 + 5년 예상(질환 추가 진료비) | `engine/cost.ts` — 질환별 추가 진료비를 같은 성·연령 대비 위험도로 가중. 결과지에는 확률 대신 위험도(높음·다소 높음·평균)로 표시 |

## 데이터베이스 (업로드 자료를 DB화)

- **약품 DB** (`약품 약제분류·영양소DB.xlsx`): `scripts/xlsx_to_json.py` → `prisma/data/*.json(.gz)` → `DrugProduct`(28,359) · `DrugIngredient`(2,630) · `DrugClass`(174) · `NutrientDepletion`(50) · `DrugCaution` · `Nutrient` · 근거문헌 R01~R26.
  새 엑셀이 오면: `python3 -I scripts/xlsx_to_json.py <파일.xlsx> prisma/data && gzip -f prisma/data/drug_products.json prisma/data/drug_ingredients.json && npm run db:seed`
- **생체나이·질환별 위험나이 산출 로직** → `Indicator`, `IndicatorNorm`, `Disease`, `DiseaseFactor`, `Setting`
- **국가검진 기반 암 위험도 예측 설계안** → `Cancer`(A/B/제외 등급·성별), `CancerFactor`(위험비·근거), `RiskFactor`
- **체형·질환 맞춤 식단 추천 로직** → `BodyType`, `DietTag`, `DietPattern`, `DietLibraryItem`, `InteractionRule`, `DiyMeal`, `MealProduct`
- **근거 문헌** → `Citation` (문서에서 "서지 확인 필요"로 표시된 것은 `checked=false`, 결과지에 "(서지 확인 중)")

설정표의 원본은 `prisma/seed-data/knowledge.ts`·`citations.ts` 입니다. 판정 기준값은 코드가 아니라 이 표에 있습니다.

## 생체나이 계산 로직

1. **지표 나이 (기초 임상 데이터)** — 실제 나이·성별이 같은 사람의 평균·표준편차와 비교합니다.
   - z = (내 값 − 같은 성별·나이 평균) ÷ 같은 성별·나이 표준편차 (중성지방·간수치는 로그 척도)
   - 지표 나이 차이 = 20 × (Φ(z) − 0.5) — Φ 는 표준정규 누적분포. 평균이면 0세, +1 표준편차 약 +6.8세, +2 표준편차 약 +9.5세, **최대 ±10세**
   - 높을수록 나쁜 지표는 높으면 +, 낮을수록 나쁜 지표(HDL·eGFR)는 낮으면 +
   - **복용약으로 보정하지 않습니다.** 혈압약을 먹어도 측정 혈압을 그대로 같은 나이 평균과 비교합니다.
   - 나이별 평균·표준편차는 5세 구간 중앙값 사이를 보간해 실제 나이(예: 40세) 값을 씁니다.
   - 예외: BMI 저체중(18.5 미만)은 평균보다 낮아도 떨어진 만큼 + 로, 요단백은 분포가 없는 범주형(음성 −1 · 약양성 +3 · 양성 +6세)
2. **영역(신체·혈관·간·신장) 나이·종합 생체나이** = Σ(지표 나이 × 가중치) ÷ Σ 가중치, 최대 ±10세 (`Indicator.weight`, 기본 1)
3. **질환 나이 (대사증후군·치매·뇌혈관·관상동맥, 심혈관 = 뇌혈관·관상동맥 중 큰 값)**
   - = Σ(지표 나이 × 가중치) ÷ Σ 가중치, 최대 ±10세. 지표 나이는 1번과 같은 값
   - 가중치 = ln(논문 위험비) (`DiseaseFactor.hr`) — 예: 뇌혈관은 수축기 혈압 2.0, 공복혈당 1.8, 흡연 1.7, 총콜레스테롤 1.1
   - 흡연·과음·운동 부족 같은 예/아니오 요인: 해당하면 ln(위험비) ÷ β_age 세(최대 10), 아니면 0세
4. 등급: 좋음(−) · 보통(0) · 주의(+4세 미만) · 위험(+4세 이상) — `RISK_YEARS` (`engine/bioAge.ts`)

## ⚠ 교체가 필요한 임시값 (`provisional`)

문서가 "기준 인구로 보정 필요 / 원문 표에서 옮겨야 함 / 제안값"으로 남긴 값은 동작 확인용 임시값으로 넣고 `provisional=true` 로 표시했습니다. 임시값이 쓰이면 결과지 부록에 안내가 붙습니다.

1. `IndicatorNorm` — 허리둘레·혈압·공복혈당·중성지방·HDL·LDL·총콜레스테롤·eGFR 은 **국민건강보험공단 한국인 참조표준** 곡선(`prisma/seed-data/nhis-norms.json`)을 씁니다.
   AST·ALT·감마GTP 는 국민건강영양조사·통계연보 요약 초안값, BMI·크레아티닌·요단백은 임시값입니다(`provisional`).
   참조표준 곡선이 바뀌면 `scripts/import-nhis-reference.ts` 로 다시 만드세요(곡선 정의 파일 경로를 인자로 받음).
2. `DiseaseFactor` — 뇌혈관(KSRP)·관상동맥(KHS) 위험비 일부와 β_age, 대사증후군 5요소 가중치(현재 같은 비중). 치매는 Lancet 2024 위험비 사용.
3. `CancerFactor` — 문서에 수치가 있는 항목(폐 4배, B형간염 24.3/54.4배, γ-GTP 6.67/7.57, 공복혈당 1.91, BMI 1.38/1.39/1.80, 여성 흡연 폐 2.5)은 그대로, 나머지는 임시 점수. `Cancer.popMeanRR` 로 평균=1.0 정규화.
4. `CostStat`, `DiseaseCost` — 건강보험통계연보 성·연령별 1인당 진료비, 질환별 진료비·5년 발생률.

## 외부 연동 설정

- **간편가입**: 카카오·네이버·구글 개발자 콘솔에서 Redirect URI `https://<도메인>/api/auth/callback/{kakao|naver|google}` 등록 후 `.env` 에 ID/SECRET.
- **공단 연동**: `NHIS_PROVIDER=CODEF` + 계약 후 받은 상품 경로(`CODEF_PATH_*`). 응답 필드 매핑은 `nhis.ts` 의 `mapCodef*` 에서 상품 문서에 맞춰 확인하세요. 계약 전에는 `MOCK` 으로 전체 흐름이 동작합니다.
- **사진 판독**: `ANTHROPIC_API_KEY`. 모델 `claude-opus-5-5`, 서버측 대체 모델(fallbacks: default) 사용.
- **메일**: `SMTP_*`. 비어 있으면 `.mail-outbox/` 에 .eml 로 저장만 합니다.
- **PDF**: 크로미움 경로 `CHROMIUM_PATH` (Docker 에서는 playwright 이미지 권장).
- **운영 DB**: `schema.prisma` 의 provider 를 `postgresql` 로 바꾸고 `DATABASE_URL` 지정.

## 구조

```
prisma/          schema.prisma · seed.ts · seed-data/(설정표·근거·데모) · data/(약품 DB 변환본)
src/lib/engine/  순수 분석 엔진 (facts → bioAge · disease · cancer · drugs · diet · cost · priorities) + 테스트
src/lib/server/  DB·인증 보조·공단 연동·사진 판독·PDF·메일·입력 저장
src/components/report/  결과지 9쪽 (웹·인쇄·PDF 공용)
src/app/         화면(/, /onboarding, /dashboard, /input/*, /report/[id]) · API(/api/*)
```

본 서비스의 결과는 의학 통계 기반 예측이며 진단이 아닙니다. 문구·기준값은 의료진·약사 검토 후 적용하세요.
