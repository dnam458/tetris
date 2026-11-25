# Neon Blocks — Tetris

Python 3.12 + `uv`로 실행하는 브라우저 기반 SPA 테트리스입니다. 게임 로직/UI는 `web/`의 정적 HTML/CSS/JavaScript에 있고, `src/tetris/`는 이를 제공하는 Python 표준 라이브러리 HTTP 서버만 담당합니다.

## 실행

```bash
cd /home/kilroy/prj/tetris
uv run --python 3.12 tetris
```

브라우저에서 http://localhost:8000 을 여세요. 서버 종료는 `Ctrl+C`입니다.

## 조작

- ← / →: 좌우 이동
- ↑ 또는 X: 시계 방향 회전
- Z: 반시계 방향 회전
- ↓: 소프트 드롭 (한 칸당 점수)
- Space: 하드 드롭
- C 또는 Shift: 홀드
- P 또는 Esc: 일시정지 / 계속
- R: 재시작
- Enter: 시작

최고 점수는 브라우저 `localStorage`에 저장됩니다. 모바일 화면에는 터치 조작 버튼이 표시됩니다. 효과음은 우측 상단 음표 버튼으로 켜고 끌 수 있습니다.

## 테스트 및 검사

```bash
uv run --python 3.12 python -m unittest discover -s tests -v
node --check web/static/game.js
python3 -m compileall -q src tests
```
