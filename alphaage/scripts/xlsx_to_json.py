"""업로드된 '약품 약제분류·영양소 DB' 엑셀을 시드용 JSON 으로 변환합니다.

사용법: python3 -I scripts/xlsx_to_json.py <약품DB.xlsx> [출력폴더=prisma/data]
"""
import json, os, sys
import openpyxl

SHEETS = {
    "제품DB": "drug_products.json",
    "성분DB": "drug_ingredients.json",
    "검토필요(미분류·생약)": "drug_ingredients_review.json",
    "약효군표": "drug_classes.json",
    "영양소소모": "nutrient_depletions.json",
    "복용주의": "drug_cautions.json",
    "영양소코드": "nutrients.json",
    "근거문헌": "drug_references.json",
}


def cell(v):
    if v is None:
        return None
    s = str(v).strip()
    return s if s not in ("", "-", "—") else None


def main():
    src = sys.argv[1]
    out = sys.argv[2] if len(sys.argv) > 2 else "prisma/data"
    os.makedirs(out, exist_ok=True)
    wb = openpyxl.load_workbook(src, read_only=True, data_only=True)
    for sheet, fname in SHEETS.items():
        ws = wb[sheet]
        rows = ws.iter_rows(values_only=True)
        header = [cell(h) for h in next(rows)]
        data = []
        for r in rows:
            vals = [cell(v) for v in r]
            if not any(vals):
                continue
            if sheet == "제품DB":
                # 성분 1..N 열 묶음은 압축 저장: [DUR, 성분명, ATC, 약효군ID]
                base = dict(zip(header[:9], vals[:9]))
                ings = []
                i = 9
                while i + 5 < len(header) + 1 and i < len(vals):
                    grp = vals[i:i + 6]
                    if grp and grp[0]:
                        ings.append([grp[0], grp[1], grp[2], grp[3]])
                    i += 6
                base["ings"] = ings
                data.append(base)
            else:
                data.append(dict(zip(header, vals)))
        with open(os.path.join(out, fname), "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
        print(sheet, len(data), "->", fname)


if __name__ == "__main__":
    main()
