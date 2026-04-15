export const questionnaireVersion = "2026.04.11";
export const DEFAULT_CLUSTER = "Unassigned";

export const dimensions = [
  {
    id: "clarity",
    name: "Clarity",
    goal: "Evaluate how well user understanding informs your product strategy.",
    guidingQuestion:
      "To what extent does our product strategy reflect a real understanding of our users and their needs?",
  },
  {
    id: "innovation-capacity",
    name: "Innovation Capacity",
    goal: "Assess how the technical and organisational state enables innovation.",
    guidingQuestion: "How much bandwidth for innovation does the development team have?",
  },
  {
    id: "operational-efficiency",
    name: "Operational Efficiency",
    goal:
      "Identify the efficiency of recurring operations necessary to run the product, onboard new users, and support existing users.",
    guidingQuestion: "How do you optimise product operations and manage customer support?",
  },
  {
    id: "customer-support",
    name: "Customer Support",
    goal: "Evaluate how effectively support is formalised, automated, and scaled.",
    guidingQuestion:
      "How well can customers resolve issues, onboard smoothly, and receive timely support?",
  },
];

export const questions = [
  {
    id: "clarity-primary-user-defined",
    dimensionId: "clarity",
    label: "Primary user and their needs are defined",
    weight: 1,
  },
  {
    id: "clarity-roadmap-user-oriented",
    dimensionId: "clarity",
    label: "Roadmap is user oriented and implementation is consistent",
    weight: 1,
  },
  {
    id: "clarity-insights-continuous",
    dimensionId: "clarity",
    label: "Customer insights are gathered continuously",
    weight: 1,
  },
  {
    id: "clarity-digital-objectives",
    dimensionId: "clarity",
    label: "Product strategy is aligned with Digital objectives",
    weight: 1,
  },
  {
    id: "clarity-long-term-planning",
    dimensionId: "clarity",
    label: "Long-term planning includes future opportunities",
    weight: 1,
  },
  {
    id: "innovation-incremental-improvements",
    dimensionId: "innovation-capacity",
    label: "Regularly make incremental improvements",
    weight: 1,
  },
  {
    id: "innovation-tech-debt",
    dimensionId: "innovation-capacity",
    label: "Engineering cycles include tech debt reduction",
    weight: 1,
  },
  {
    id: "innovation-new-features",
    dimensionId: "innovation-capacity",
    label: "Capacity exists to add new features frequently",
    weight: 1,
  },
  {
    id: "innovation-strategic-initiatives",
    dimensionId: "innovation-capacity",
    label: "Able to focus on one to two strategic initiatives",
    weight: 1,
  },
  {
    id: "innovation-shift-priorities",
    dimensionId: "innovation-capacity",
    label: "Can shift engineering focus upon new business priorities",
    weight: 1,
  },
  {
    id: "operations-runbooks",
    dimensionId: "operational-efficiency",
    label: "Runbooks exist for standard operating procedures",
    weight: 1,
  },
  {
    id: "operations-alerts",
    dimensionId: "operational-efficiency",
    label: "Alerts detect deviations from happy path",
    weight: 1,
  },
  {
    id: "operations-automation",
    dimensionId: "operational-efficiency",
    label: "Recurring processes are fully automated",
    weight: 1,
  },
  {
    id: "operations-reviews",
    dimensionId: "operational-efficiency",
    label: "Run regular operational reviews for continuous improvement",
    weight: 1,
  },
  {
    id: "support-knowledge-base",
    dimensionId: "customer-support",
    label: "Knowledge base reduces recurring issues",
    weight: 1,
  },
  {
    id: "support-sla",
    dimensionId: "customer-support",
    label: "SLA defined for first-time response and resolution",
    weight: 1,
  },
  {
    id: "support-self-service-onboarding",
    dimensionId: "customer-support",
    label: "Onboarding is self-serviced through automation",
    weight: 1,
  },
  {
    id: "support-self-diagnosis",
    dimensionId: "customer-support",
    label: "Customers can use tools for self-diagnosis and resolution",
    weight: 1,
  },
];

export const guidance = [
  {
    title: "Scoring scale",
    body: "Rate each indicator from 1 (Not yet) to 5 (Fully achieved).",
  },
  {
    title: "Short-term focus",
    body: "Raise Clarity by running customer interviews and aligning the roadmap with validated user needs.",
  },
  {
    title: "Mid-term focus",
    body: "Improve Innovation Capacity by introducing small development cycles and explicit tech debt or bug tackling.",
  },
  {
    title: "Long-term focus",
    body: "Maintain Operational Efficiency while formalising support metrics such as SLA and error success rate.",
  },
];

export const maturityBands = [
  {
    min: 1,
    max: 2,
    label: "Foundational gaps",
    action: "Focus on defining basics such as clear customer understanding, proper SOPs, and tech debt control.",
  },
  {
    min: 2,
    max: 3,
    label: "Emerging",
    action: "Stabilise processes and gather consistent feedback.",
  },
  {
    min: 3,
    max: 4,
    label: "Established",
    action: "Optimise automation, roadmap alignment, and cross-team collaboration.",
  },
  {
    min: 4,
    max: 5,
    label: "Leading",
    action: "Scale practices, document learnings, and mentor other teams.",
  },
];
