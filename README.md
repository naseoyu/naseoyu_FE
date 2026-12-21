https://aistudio.google.com/apps << 링크 접속 후 + 누르고 import from github > naseoyu_FE


## 프론트 전용 이용자 UI 미리보기 (feat/ui-preview-mock)

AI Studio 또는 npm run dev 실행 후 서비스 시작 → 비회원 → GPU·센터 이용자를 선택합니다. 이 브랜치는 기본적으로 이용자 Mock 모드입니다. A/B 센터 사양과 요금은 UI 확인용 가상 값이며, GPU 목록 및 25개 항목명은 기존 FE 카탈로그를 활용합니다. 예시 견적은 임의 단가를 사용하며 실제 계산/저장과 다릅니다. 실제 BE 원가 데이터는 포함하지 않습니다. 구축자 서류 분석, LLM 채팅 등은 기존 백엔드가 필요합니다.

실제 BE를 사용하려면 .env에 VITE_UI_PREVIEW_MOCK=false 및 BE_API_BASE를 설정하고 개발 서버를 재시작하세요. main은 수정하지 않습니다.

Mock 이용자는 마진율을 입력하지 않습니다. 미리보기 공급자 가산율은 VITE_PREVIEW_CENTER_A_MARKUP/B_MARKUP (기본 10%, 예시)에서 각각 설정하며, 견적 계산 후 비용 분석 결과로 이동합니다. 실제 운영 모드의 기존 API/가격 정책은 변경하지 않았습니다. 실제 센터별 판매 요금은 운영자 설정을 BE에서 관리하도록 추후 연동해야 합니다.
