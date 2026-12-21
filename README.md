https://aistudio.google.com/apps << 링크 접속 후 + 누르고 import from github > naseoyu_FE


## 실행 모드
기본 실행은 실제 백엔드 연동 모드입니다. .env에 BE_API_BASE를 설정하고 npm run dev를 실행하세요.
UI만 확인하려면 .env에 VITE_UI_PREVIEW_MOCK=true를 명시하고 개발 서버를 재시작합니다.
미리보기는 이용자 A/B센터 및 예시 견적·비용 배분·현재 세션 내 이력 비교에만 적용합니다. 실제 BE 계산 또는 계약 요금이 아니며 서버에 저장하지 않습니다. 구축자 서류 분석과 LLM은 실제 BE가 필요합니다.
Mock 공급자 가산율: VITE_PREVIEW_CENTER_A_MARKUP/B_MARKUP (기본 10%, 예시).
실제 BE 모드는 기존 견적 정책을 유지합니다. 운영자가 센터별 판매 요금을 설정하는 기능은 BE에서 후속 구현해야 합니다.
