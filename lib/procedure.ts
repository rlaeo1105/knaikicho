export type DiagnosticItemId =
  | "budget_impact"
  | "org_headcount"
  | "compensation_welfare"
  | "discretion_contract_hiring"
  | "working_condition_adverse"
  | "minor_wording";

export interface DiagnosticChecklistItem {
  id: DiagnosticItemId;
  label: string;
  description: string;
  examples: string;
  exclusive?: boolean; // 단순 자구 수정 등
}

export const DIAGNOSTIC_CHECKLIST: DiagnosticChecklistItem[] = [
  {
    id: "budget_impact",
    label: "예산 수반 및 재무 영향 여부",
    description: "출장비·경조사비·수당 인상 등 신규 예산 편성 또는 기존 예산 증액이 필요한 경우",
    examples: "예: 숙박비 한도 인상, 선택적 복지포인트 증액, 신규 지원금 신설",
  },
  {
    id: "org_headcount",
    label: "정관·직제·정원 변경 여부",
    description: "본부·처·팀 신설/폐지, 직급 체계 또는 총 정원에 변동이 생기는 경우",
    examples: "예: 디지털혁신실 신설, 3급 정원 증원, 분장업무 대규모 개편",
  },
  {
    id: "compensation_welfare",
    label: "보수·복리후생·여비 기준 변경",
    description: "임직원 급여, 수당, 복리후생, 출장 여비 등 주요 처우 기준을 개정하는 경우",
    examples: "예: 자녀학자금 지원 확대, 가족돌봄휴가 유급일수 조정",
  },
  {
    id: "discretion_contract_hiring",
    label: "계약·채용·평가·징계 등 재량권 관련",
    description: "수의계약 기준, 특별채용 요건, 인사고과·승진 가점, 징계 감경 등 재량 판단이 개입되는 경우",
    examples: "예: 수의계약 한도 상향, 경력직 채용 자격 완화, 승진 심사 기준 변경",
  },
  {
    id: "working_condition_adverse",
    label: "근로조건 변경 (취업규칙 관련)",
    description: "근로시간, 휴가, 복무, 징계 등 취업규칙 사항을 변경하며 노사 의견청취/동의가 필요한 경우",
    examples: "예: 연차휴가 저축 기간 변경, 유연근무제 코어타임 조정",
  },
  {
    id: "minor_wording",
    label: "단순 자구·오탈자 수정 및 부서명 일괄 정비",
    description: "제도의 실질적 내용 변경 없이 맞춤법, 인용 조문 번호, 부서 명칭만 정리하는 경미한 사항",
    examples: "예: 오탈자 교정, '총무팀' → '경영지원팀' 명칭 일괄 변경",
    exclusive: true,
  },
];

export interface ProcedureAlertBadge {
  id: string;
  severity: "danger" | "navy" | "amber" | "success";
  icon: "siren" | "landmark" | "users" | "check";
  title: string;
  subtitle: string;
  guidance: string;
  leadTime: string;
}

export interface RoadmapStep {
  stepNumber: number;
  title: string;
  owner: string;
  duration: string;
  description: string;
  required: boolean;
  highlight?: "danger" | "navy" | "amber" | "default";
}

export interface ProcedureEvaluation {
  alerts: ProcedureAlertBadge[];
  roadmap: RoadmapStep[];
  estimatedDays: string;
  summaryText: string;
}

export function evaluateProcedure(selected: DiagnosticItemId[]): ProcedureEvaluation {
  const has = (id: DiagnosticItemId) => selected.includes(id);

  const needsCorruptionEval = has("discretion_contract_hiring");
  const needsBoard = has("budget_impact") || has("org_headcount") || has("compensation_welfare");
  const needsUnion = has("working_condition_adverse");
  const isMinorOnly = has("minor_wording") && !needsCorruptionEval && !needsBoard && !needsUnion;

  const alerts: ProcedureAlertBadge[] = [];

  if (needsCorruptionEval) {
    alerts.push({
      id: "corruption",
      severity: "danger",
      icon: "siren",
      title: "🚨 부패영향평가 대상",
      subtitle: "감사실 사전 검토 필수",
      guidance:
        "계약·채용·평가 등 재량권이 포함된 사규는 결재 및 이사회 상정 전 감사실에 '부패영향평가 의뢰서'와 신구대조표를 제출해 사전 협의를 완료해야 합니다.",
      leadTime: "권장 소요: 5~7영업일",
    });
  }

  if (needsBoard) {
    alerts.push({
      id: "board",
      severity: "navy",
      icon: "landmark",
      title: "🏛️ 이사회 상정 필수",
      subtitle: "기획조정실 안건 사전 제출 필요",
      guidance:
        "정관·직제·정원·보수·복리후생 및 예산 수반 사규는 이사회 의결 사항입니다. 정기 이사회 개최 최소 14일 전까지 안건 요약서·신구대조표·예산소요추계서를 기획조정실에 제출하세요.",
      leadTime: "권장 소요: 2~3주 (이사회 일정 연계)",
    });
  }

  if (needsUnion) {
    alerts.push({
      id: "union",
      severity: "amber",
      icon: "users",
      title: "🤝 노사 사전 협의(의견청취·동의) 필요",
      subtitle: "근로기준법 제94조 확인",
      guidance:
        "취업규칙 및 근로조건 변경 시 과반수 노동조합(또는 근로자 과반수)의 의견 청취가 필요하며, 불이익 변경에 해당하는 경우 반드시 서면 동의를 받아야 합니다.",
      leadTime: "권장 소요: 5~10영업일",
    });
  }

  if (isMinorOnly) {
    alerts.push({
      id: "internal",
      severity: "success",
      icon: "check",
      title: "✅ 내부 결재(전결) 가능",
      subtitle: "부패영향평가·이사회 생략 가능",
      guidance:
        "실질적인 권리·의무나 예산 변동이 없는 단순 자구·부서명 정비는 위임전결규정에 따라 소관 본부장 또는 기관장 결재 후 즉시 공포할 수 있습니다.",
      leadTime: "권장 소요: 2~3영업일",
    });
  }

  const roadmap: RoadmapStep[] = [];
  let seq = 1;

  roadmap.push({
    stepNumber: seq++,
    title: "개정안 입안 및 신구대조표 작성",
    owner: "소관 부서 실무자",
    duration: "1~2일",
    description: "타기관 사례 비교, 연계 조문 점검, 신구대조표 및 개정 전문·부칙(시행일) 초안 작성",
    required: true,
    highlight: "default",
  });

  if (selected.length > 0 && !isMinorOnly) {
    const consultTargets = [
      has("budget_impact") ? "예산부서(재무팀)" : null,
      has("org_headcount") ? "조직부서(기획팀)" : null,
      "법무·사규총괄부서",
    ]
      .filter(Boolean)
      .join(", ");

    roadmap.push({
      stepNumber: seq++,
      title: "관계 부서 사전 협의",
      owner: consultTargets,
      duration: "3~5일",
      description: "예산 소요 검토, 상위 법령 및 타 사규와의 정합성·연계 조문 사전 검토",
      required: true,
      highlight: "default",
    });
  }

  if (needsUnion) {
    roadmap.push({
      stepNumber: seq++,
      title: "노동조합 의견청취 / 동의 절차",
      owner: "인사노무팀 · 노동조합",
      duration: "5~10일",
      description: "취업규칙 변경 내용 설명회 진행 및 의견서(불이익 변경 시 동의서) 수령",
      required: true,
      highlight: "amber",
    });
  }

  if (needsCorruptionEval) {
    roadmap.push({
      stepNumber: seq++,
      title: "부패영향평가 (감사실 사전 심사)",
      owner: "감사실 (청렴윤리팀)",
      duration: "5~7일",
      description: "재량권 과다·이해충돌·특혜 소지 등 부패 유발 요인 점검 및 개선 권고 반영",
      required: true,
      highlight: "danger",
    });
  }

  if (needsBoard) {
    roadmap.push({
      stepNumber: seq++,
      title: "이사회 안건 상정 및 의결",
      owner: "기획조정실 · 이사회",
      duration: "14일 (안건 제출 포함)",
      description: "이사회 개최 2주 전 안건 송부 → 사전 설명 → 이사회 최종 의결",
      required: true,
      highlight: "navy",
    });
  } else {
    roadmap.push({
      stepNumber: seq++,
      title: "내부 결재 (위임전결)",
      owner: "소관 부서장 / 기관장",
      duration: "1~2일",
      description: "전자결재 시스템으로 개정 기안문 및 신구대조표 상신 후 최종 결재",
      required: true,
      highlight: "default",
    });
  }

  roadmap.push({
    stepNumber: seq++,
    title: "공포 및 사규집 등재",
    owner: "사규총괄부서",
    duration: "1일",
    description: "사내 인트라넷 공포, 사규관리시스템 전문 업데이트 및 개정 연혁 기록",
    required: true,
    highlight: "default",
  });

  let estimatedDays = "항목을 선택하면 예상 일정이 산출됩니다";
  let summaryText = "좌측 체크리스트에서 이번 개정의 성격을 선택해 주세요.";

  if (isMinorOnly) {
    estimatedDays = "약 3~5영업일";
    summaryText = "경미한 사항으로 이사회와 부패영향평가 없이 신속하게 내부 결재로 처리할 수 있습니다.";
  } else if (selected.length > 0) {
    const totalWeeks = (needsBoard ? 3 : 1) + (needsCorruptionEval ? 1 : 0) + (needsUnion ? 1 : 0);
    estimatedDays = `약 ${totalWeeks}~${totalWeeks + 1}주 소요 예상`;
    summaryText = [
      needsCorruptionEval ? "부패영향평가" : null,
      needsBoard ? "이사회 의결" : "내부 결재",
      needsUnion ? "노사 협의" : null,
    ]
      .filter(Boolean)
      .join(" + ") + " 절차가 포함된 개정 트랙입니다.";
  }

  return {
    alerts,
    roadmap,
    estimatedDays,
    summaryText,
  };
}
