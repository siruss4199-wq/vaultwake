# Pocket Foundry 2.0 — Handoff (2026-12-12)

**Салбар:** `pocket-foundry` · **Эх суурь:** `a312b85` (CI 48926059930 ногоон) · **Тоглох:** `v4/machine.html` эсвэл `v4/index.html?design=machine` · **Офлайн файл:** CI artifact `pocket-foundry-2-machine-html` → `Pocket_Foundry_Machine.html` (~100 KB, сүлжээгүй ажиллана).

## Юу хийгдсэн (кодлогдсон + автомат тестлэгдсэн)
- Merge → машин угсрах → бодит үйлдвэрийн шугам. Press → Assembler → Packer, буфер 6/6, хайрцаг автоматаар зарагдана. Шугамын анимэйшн зөвхөн бодит ажлын явцаас хөдөлнө (хуурамч урсгалгүй).
- Эхний минут: 2 metal blank-ыг нийлүүлж Gear → Build & Install → ~9 сек-д анхны хайрцаг (+5 G). Бодит хугацаагаар хэмжсэн: 9.0–9.1 сек.
- L2–L4 сайжруулалт, өмнө/дараах орлого (G/min) харуулна; Standard/Precision сонголт; гацаа (bottleneck) зөвлөмж.
- Workshop (5×5, L3, stock assist), commission (3 яг тодорхой эд анги → тогтмол шагнал, хугацаагүй, алгасахад үнэгүй), Export bay (6×6, Fluid/Electronics, L4).
- Save: `pocket-foundry-v2`, баталгаажуулалттай; эвдэрсэн save → шинэ эхлэл + backup. v1 save хөндөгдөхгүй.
- Анхны SVG арт (20 эд анги, 3 машин × 4 түвшин), дуу нь WebAudio-р синтезлэгдсэн. Гадны asset байхгүй.
- Локал телеметр (Settings → Download playtest log). Юу ч гадагш илгээхгүй.

## Нотолгоо
- `tests/pf2-core.test.mjs` 25 тест (rate, overflow, reload, 10k fuzz).
- `tests/pf2-browser.cjs` 320/360/390/430 утас + 768/1280 desktop, touch + mouse, reload, hide/resume, офлайн build.
- `scripts/pf2-economy-sim.mjs` — bot симуляц (хүний өгөгдөл биш). Үр дүн: `docs/PF2_EXPERIMENTS.md`.

## Шийдвэрүүд
- Quick sale **хассан**: stock үнэгүй тул tap-farm болно (360 G/min > үйлдвэр 90 G/min).
- Commission нэмсэн: bot-ын "хийх юмгүй" үйлдэл 100 → 39 (3 сек/үйлдэл).
- L4 gate-ыг Export bay руу шилжүүлсэн (Line 2 хараахан хийгдээгүй).

## Хязгаарлалт / blocker
- **Хүний playtest байхгүй** → Gate 1–3 UNVALIDATED. Ретеншн тоо зохиогоогүй.
- Line 2 хийгдээгүй: хурдан тоглогчийн контент ~10–15 мин-д дуусна.
- Арт эхний хувилбар; бодит утсан дээр эзэмшигчийн үнэлгээ хэрэгтэй.
- Нэр "Pocket Foundry"-ийн бүртгэл/давхцлыг шалгаагүй. Нийтлээгүй, мөнгө зарцуулаагүй.

## Дараагийн алхам
1. 5–10 шинэ тоглогч: машинаа ойлгосон уу, 30 сек-д суулгасан уу, 60 сек-д анхны хайрцаг харсан уу. Playtest log JSON цуглуулах.
2. Gate 1 давбал Line 2 (engine аль хэдийн 2 шугамыг дэмждэг).
