import { dimensions, maturityBands, questions } from "./data.js";

export function average(values) {
  if (!values.length) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function round(value) {
  return Math.round(value * 100) / 100;
}

export function quarterRank(quarter) {
  return { Q1: 1, Q2: 2, Q3: 3, Q4: 4 }[quarter] || 0;
}

export function periodLabel(record) {
  return `${record.quarter} ${record.year}`;
}

export function sortAssessments(items) {
  return [...items].sort((left, right) => {
    const leftRank = Number(`${left.year}${quarterRank(left.quarter)}`);
    const rightRank = Number(`${right.year}${quarterRank(right.quarter)}`);
    return rightRank - leftRank || String(right.submittedAt || right.createdAt).localeCompare(String(left.submittedAt || left.createdAt));
  });
}

export function computeDimensionScores(assessment) {
  const entries = {};

  dimensions.forEach((dimension) => {
    const dimensionQuestions = questions.filter((question) => question.dimensionId === dimension.id);
    const weightedScores = [];

    dimensionQuestions.forEach((question) => {
      const answer = assessment.answers.find((item) => item.questionId === question.id);
      if (answer) {
        weightedScores.push(Number(answer.score) * (question.weight || 1));
      }
    });

    entries[dimension.id] = round(average(weightedScores));
  });

  return entries;
}

export function computeOverallScore(assessment) {
  return round(average(Object.values(computeDimensionScores(assessment))));
}

export function maturitySummary(score) {
  return maturityBands.find((band) => score >= band.min && score <= band.max) || maturityBands[0];
}
