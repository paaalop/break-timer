---
name: 코지하우스 사직점 직원 관리
description: 조용한 엑셀. 빠르게 훑고 바로 고치는 근무표 도구.
colors:
  primary: "#4a3b32"
  primary-hover: "#382c25"
  on-primary: "#ffffff"
  ink: "#2b2b2b"
  text-subtle: "#666666"
  text-muted: "#6f695f"
  disabled: "#a8a29e"
  surface: "#ffffff"
  surface-subtle: "#faf9f7"
  row-stripe: "#f6f4f1"
  muted-bg: "#f0ede8"
  muted-bg-hover: "#ece6de"
  border: "#e8e5e1"
  border-strong: "#c8c4be"
  selection: "#e3ecfd"
  shift-open: "#b45309"
  shift-close: "#1d4ed8"
  shift-oma: "#7e22ce"
  shift-part: "#0f766e"
  weekend: "#b83227"
  danger: "#c0392b"
  danger-surface: "#fdf2f1"
  danger-border: "#f8d7da"
  warning: "#92400e"
  warning-surface: "#fef3c7"
typography:
  page-title:
    fontFamily: "Noto Sans KR, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    lineHeight: "28px"
    letterSpacing: "-0.02em"
  overlay-title:
    fontFamily: "Noto Sans KR, sans-serif"
    fontSize: "18px"
    fontWeight: 700
    lineHeight: "26px"
  section-title:
    fontFamily: "Noto Sans KR, sans-serif"
    fontSize: "16px"
    fontWeight: 700
    lineHeight: "24px"
  body:
    fontFamily: "Noto Sans KR, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: "22px"
  label:
    fontFamily: "Noto Sans KR, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: "20px"
  caption:
    fontFamily: "Noto Sans KR, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: "18px"
    fontFeature: "tnum"
  micro:
    fontFamily: "Noto Sans KR, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    lineHeight: "16px"
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
  xl: "12px"
  overlay: "14px"
  sheet: "18px"
  round: "999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "20px"
  "6": "24px"
  "7": "28px"
  "8": "32px"
  "9": "36px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.lg}"
    padding: "8px 16px"
    height: "40px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "8px 16px"
    height: "40px"
  button-quiet:
    backgroundColor: "{colors.muted-bg}"
    textColor: "{colors.primary}"
    rounded: "{rounded.lg}"
  button-danger:
    backgroundColor: "{colors.danger}"
    textColor: "{colors.on-primary}"
    rounded: "{rounded.lg}"
  button-small:
    typography: "{typography.caption}"
    padding: "4px 12px"
    height: "32px"
  segment:
    backgroundColor: "{colors.muted-bg}"
    textColor: "{colors.text-muted}"
    rounded: "{rounded.lg}"
    padding: "3px"
  segment-selected:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    rounded: "{rounded.md}"
  table-cell:
    typography: "{typography.label}"
    height: "52px"
  table-cell-selected:
    backgroundColor: "{colors.selection}"
  badge-minor:
    backgroundColor: "{colors.warning-surface}"
    textColor: "{colors.warning}"
    typography: "{typography.micro}"
    rounded: "{rounded.sm}"
    padding: "0 4px"
  dialog:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.overlay}"
    width: "480px"
  bottom-sheet:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.sheet}"
  alert-danger:
    backgroundColor: "{colors.danger-surface}"
    textColor: "{colors.danger}"
    rounded: "{rounded.sm}"
    padding: "10px 16px"
---

# Design System: 코지하우스 사직점 직원 관리

## Overview

**Creative North Star: "조용한 엑셀"**

매니저가 한 주, 한 달의 근무를 빠르게 훑고 바로 고치는 업무 도구다. 화면은 잘 정리된 스프레드시트처럼 조용해야 한다. 장식은 없고, 색은 정보를 구분할 때만 쓰며, 평소와 다른 값만 눈에 띈다.

PC에서는 표 위에서 마우스와 키보드로 작업한다. 휴대폰에서는 하루씩 보는 목록과 아래에서 올라오는 시트를 쓴다. 두 화면은 같은 색과 글자를 쓰지만 조작 방식은 각 기기에 맞춘다.

**Key Characteristics:**

- 흰 바탕에 따뜻한 회색, 강조는 짙은 갈색 하나
- 평면: 그림자와 그라데이션 없이 배경 톤과 선으로 구분
- 촘촘하지만 읽히는 표: 한 주(월간은 한 달)가 한 화면에 들어옴
- 예외 강조: 기본값은 흐리게, 달라진 값은 진하게
- 되돌릴 수 있는 조작: 위험한 작업은 확인하고 `Ctrl+Z`로 복구

## Colors

따뜻한 무채색 위에 에스프레소 갈색 하나를 얹고, 근무 타입만 네 가지 색으로 구분한다.

### Primary

- **에스프레소** (`primary`): 화면의 주 버튼, 현재 탭, 오늘 날짜 표시, 선택 테두리, 포커스 테두리.

### Secondary: 근무 타입

글자색으로만 쓴다. 항상 "오픈", "마감" 같은 글자와 함께 나온다.

- **오픈 주황** (`shift-open`)
- **마감 파랑** (`shift-close`)
- **오마 보라** (`shift-oma`)
- **파트 청록** (`shift-part`): 파트, 오파, 마파 공통

### Tertiary

- **주말 빨강** (`weekend`): 토·일 날짜.
- **선택 하늘색** (`selection`): 표에서 선택한 칸의 배경.

### Neutral

- **잉크** (`ink`): 본문, 이름, 강조해야 하는 시간.
- **보조 글자** (`text-subtle`, `text-muted`): 설명, 제목 줄, 기본값 그대로인 시간.
- **바탕** (`surface`): 페이지와 팝업.
- **옅은 바탕** (`surface-subtle`): 표의 제목 줄과 합계 줄.
- **줄무늬** (`row-stripe`): 표의 짝수 행.
- **눌림 바탕** (`muted-bg`, `muted-bg-hover`): 조용한 버튼, 세그먼트, 칸 hover, 표의 세로선.
- **선** (`border`, `border-strong`): 일반 테두리, 그리고 표의 제목·합계 경계.

### 상태

- `danger` 계열: 삭제와 오류. `warning` 계열: 미성년자 표시.

### Named Rules

**근무색 분리 규칙.** 근무 타입 색과 상태 색(`danger`, `warning`)을 서로 빌려 쓰지 않는다. 빨강은 삭제·오류·주말에만 쓴다.

**글자에만 색 규칙.** 근무 타입은 칸을 색으로 칠하지 않고 글자색으로 표시한다. 칸 배경은 줄무늬와 선택 상태의 몫이다.

## Typography

**Body Font:** Noto Sans KR (400, 500, 600, 700)

**Character:** 한 가지 서체를 크기와 굵기로만 구분한다. 자간은 전체 `-0.02em`.

### Hierarchy

- **Page title** (`page-title`): 화면 제목. PC에서는 22px로 키운다.
- **Overlay title** (`overlay-title`): 팝업 제목, 표의 요일·날짜.
- **Section title** (`section-title`): 모바일 목록의 직원 이름, 입력값.
- **Body** (`body`): 설명 문장.
- **Label** (`label`): 버튼, 표의 근무 타입과 이름.
- **Caption** (`caption`): 표의 시간, 안내 문구. 시간과 합계는 `tabular-nums`.
- **Micro** (`micro`): 뱃지. 이보다 작은 글자는 쓰지 않는다.

### Named Rules

**토큰 크기 규칙.** 글자 크기는 `--text-*` 변수만 쓴다. 10.5px나 15px 같은 중간값을 새로 만들지 않는다.

## Layout

- 간격은 4px 단위(`spacing` 1~9).
- 본문 최대 폭 1400px, PC 좌우 여백 40px. 폼 위주 화면은 960px.
- 분기점은 768px 하나다. 이상은 상단 헤더와 표·팝업, 미만은 하단 탭과 목록·바텀시트.
- 터치 기기에서 누르는 요소는 최소 44×44px.

### 표

- 행은 **줄무늬로 구분하고 본문에는 가로선을 긋지 않는다.** 제목 줄 아래와 합계 줄 위에만 2px `border-strong`.
- 세로선은 `muted-bg`로 아주 연하게.
- 정렬: 첫 열(이름)은 왼쪽, 날짜 칸은 가운데, 합계 열은 오른쪽.
- 첫 열은 좁게(124px) 두고 가로 스크롤 때 고정한다.
- 오늘은 열 전체를 칠하지 않고 날짜에만 `primary` 알약을 씌운다.

### 월간 근무시간 캘린더 (예정)

**한 달이 PC 한 화면에 스크롤 없이 들어오는 것이 최우선이다.** 주간 표와 같은 규칙에 다음을 더한다.

- 행은 직원, 열은 1~31일, 마지막 열은 월 합계 시간. 맨 아래 행은 날짜별 인원.
- 칸이 좁으므로 근무 타입은 한두 글자(`오`, `마`, `오마`, `파`)로 줄이고 시간은 칸에 쓰지 않는다.
- 근무시간이 평소와 다른 날만 `ink` 배경 + 흰 글자의 작은 칩으로 표시하고 시간(예: `6h`)을 덧붙인다.
- 직원 열 약 92px, 행 높이 약 40px.

## Elevation & Depth

그림자를 쓰지 않는다. 깊이는 세 가지로만 표현한다.

1. 배경 톤 차이(`surface` / `surface-subtle` / `muted-bg`)
2. 1px 테두리
3. 팝업 뒤의 어두운 막(`rgb(0 0 0 / 45%)`)

### Named Rules

**평면 규칙.** `box-shadow`와 gradient는 쓰지 않는다. `tests/design-system.test.ts`가 컴포넌트 파일을 검사하며, 색상값도 `app/globals.css`에서만 정의한다.

## Shapes

- 뱃지 4px, 칸·세그먼트 안쪽 6px, 버튼·표 8px.
- PC 팝업 14px, 모바일 바텀시트 위쪽 모서리 18px.
- 완전한 원은 아바타와 오늘 날짜 알약뿐이다.
- 선택한 여러 칸은 **묶음의 바깥에만** 2px `primary` 테두리를 두른다. 이웃한 칸 사이에는 선이 없다.

## Components

### Buttons

짧고 단단하게. 화면마다 주 버튼은 하나다.

- 변형: primary(에스프레소), secondary(흰 바탕+테두리), quiet(옅은 바탕), danger. 높이 40px, 작은 크기 32px(터치에서는 44px).
- 가끔 쓰는 보조 동작(요일별 "채우기")은 배경 없는 작은 글자 버튼으로 낮춘다.
- 누르면 `scale(0.97)`, 160ms. 비활성은 투명도 0.65.
- 포커스: 2px `primary` 외곽선.

### 근무표 칸

- 윗줄은 근무 타입(타입 색, 굵게), 아랫줄은 시간(`caption`).
- 기본 시간 그대로면 `text-muted`, 다르면 `ink` + 700.
- 빈 칸은 비워 두고 hover·포커스 때만 `+`.
- 한 번 클릭은 선택, 더블클릭·Enter는 열기. 드래그·Shift·Ctrl로 여러 칸 선택, `Ctrl+C/V`, `Delete`, `Ctrl+Z`.

### 세그먼트 컨트롤

근무 타입 선택과 표·카드 전환에 쓴다. 옅은 바탕 안에서 선택한 항목만 흰 바탕 + 테두리 + 굵은 글자.

### Inputs

- 편집 팝업의 입력칸은 아래 선만 있는 형태.
- PC에서 시간은 직접 타이핑(`1730` → `17:30`), 모바일은 휠.
- 오류는 입력칸 바로 아래에 `danger` 글자로, 무엇을 고쳐야 하는지 적는다.

### 팝업

- PC는 화면 가운데 Dialog, 모바일은 아래에서 올라오는 Bottom Sheet. PC에 바텀시트를 띄우지 않는다.
- 편집 팝업 제목은 "근무 수정" 옆에 날짜를 작게. 대상 이름은 본문에 크게.
- 삭제 버튼에는 첫 포커스를 주지 않는다.

### Navigation

- PC: 56px 상단 바. 현재 탭은 `primary` 글자 + 2px 밑줄.
- 모바일: 하단의 `primary` 탭 바.

### Feedback

- 실패는 작업하던 창 안에 `alert-danger`로, 다음에 할 일과 함께.
- 되돌리기·복사 결과는 표 아래 한 줄로.

### Motion

- 마우스·터치로 연 팝업만 나타나는 전환(Dialog 200ms, Sheet 320ms). **키보드로 연 것은 즉시.**
- 표 안의 이동과 선택에는 전환을 넣지 않는다.
- `prefers-reduced-motion`에서는 투명도 변화만.

## Do's and Don'ts

### Do:

- **Do** 평소와 다른 값만 강조하고, 반복되는 기본값은 흐리게 둔다.
- **Do** 같은 대상에는 같은 말을 쓴다: "근무", "채우기", "자동 채우기".
- **Do** 지우거나 덮어쓰기 전에 몇 건인지 보여 준다.
- **Do** 마우스로 되는 일은 키보드로도 되게 한다.
- **Do** 본문 글자는 배경 대비 4.5:1 이상을 지킨다.

### Don't:

- **Don't** 칸을 근무 타입 색으로 꽉 채우지 않는다.
- **Don't** 표 본문에 가로선을 긋지 않는다.
- **Don't** 그림자, 그라데이션, 장식용 아이콘을 넣지 않는다.
- **Don't** 같은 동작의 버튼을 화면에 크게 여러 번 반복하지 않는다.
- **Don't** `transition: all`을 쓰지 않는다.
