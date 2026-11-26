# On Re:Learn 프론트엔드

On Re:Learn은 강의 PDF를 올리고 쪽마다 메모를 남기면, 그 메모를 반영한 요약과 퀴즈를 만들어 주는 학습 서비스다. 이 저장소는 React 화면이며 API 서버는 백엔드 저장소(`OnReLearn_back`)에 있다.

## 작업 기간

2025.09 ~

## 기술 스택

| 구분 | 기술 |
| --- | --- |
| 언어·프레임워크 | JavaScript(JSX), React 19, React Router 8 |
| 빌드·개발 | Vite 8, ESLint |
| PDF | react-pdf |
| 통신 | fetch, `ReadableStream`(SSE 스트리밍), 쿠키 인증과 CSRF 헤더 |
| 시험 | Node 내장 시험 실행기(`node:test`) |

## 팀 구성

Re:Boot팀 [2인]


## 주요 화면

| 경로 | 화면 |
| --- | --- |
| `/`, `/register`, `/login`, `/account` | 시작, 가입, 로그인, 계정 |
| `/home` | 현재 학기의 과목, 최근 자료와 퀴즈 이어가기 |
| `/subject` | 과목별 자료 관리와 업로드, 요약·퀴즈 진입 |
| `/record` | PDF 뷰어와 쪽별 메모 |
| `/summary` | AI 요약(생성 과정 실시간 표시, 목차, 핵심/자세히 보기, 원문 쪽 이동) |
| `/quiz/take` | 시험지 형식 퀴즈 풀이, 답안 현황판 |
| `/quiz/result` | 채점된 시험지, 해설, 오답 복습 |
| `/stats` | 자료 통계와 취약 주제 복습 |

## 구조

```
on-re-learn/src/
├── App.jsx          전체 라우트
├── features/
│   ├── auth         가입·로그인·CSRF
│   ├── home         홈
│   ├── subject      과목·자료함
│   ├── material     자료 업로드·상태
│   ├── record       PDF와 메모
│   ├── summary      요약
│   ├── quiz         퀴즈 풀이·결과
│   └── stats·goal·profile   통계, 목표, 마이페이지
└── shared/          공용 컴포넌트, API 도구, 디자인 토큰(hallmark)
```

도메인마다 화면과 `api/` 폴더의 요청 함수를 함께 둔다. 요청 함수는 `AbortSignal`을 받아 화면을 벗어나면 요청을 취소한다.

## 실행 방법

`on-re-learn` 폴더에서 실행한다. 백엔드가 127.0.0.1:8080에서 돌고 있어야 한다.

```bash
npm install
npm run dev                  # 127.0.0.1:5173
npm run lint
npm run build
node --test "src/**/*.test.js"
```

API 포트를 바꾸려면 환경변수 `ONRELEARN_API_PORT`를 지정한다.

## API 연동 방식

- 화면은 같은 출처의 `/api/**`만 호출하고, 개발 서버가 이를 백엔드로 프록시한다.
- 로그인 상태는 서버가 발급한 HTTP-only 쿠키로 유지하므로 화면 코드에 토큰을 저장하지 않는다.
- 상태를 바꾸는 요청은 `XSRF-TOKEN` 쿠키 값을 `X-XSRF-TOKEN` 헤더로 보낸다.
- 요약과 퀴즈 생성은 SSE 응답을 fetch 스트림으로 읽어 진행 상황을 바로 보여 준다(`shared/api/generationStream.js`).
