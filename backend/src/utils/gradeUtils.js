export const calculateGrade = (score, maxScore = 100) => {
  const pct = maxScore > 0 ? (score / maxScore) * 100 : 0;
  if (pct >= 90) return 'A+';
  if (pct >= 80) return 'A';
  if (pct >= 72) return 'B+';
  if (pct >= 64) return 'B';
  if (pct >= 55) return 'C+';
  if (pct >= 45) return 'C';
  if (pct >= 35) return 'D';
  return 'F';
};

export const gradeToPoints = (grade) => {
  const map = {
    'A+': 10,
    A: 9,
    'B+': 8,
    B: 7,
    'C+': 6,
    C: 5,
    D: 4,
    F: 0,
  };
  return map[grade] ?? 0;
};

export const computeStudentCgpa = (marks) => {
  if (!marks || marks.length === 0) return 0;
  const totalPoints = marks.reduce((sum, m) => sum + gradeToPoints(m.grade || calculateGrade(m.score, m.maxScore)), 0);
  return Number((totalPoints / marks.length).toFixed(2));
};

export const computePerformanceBreakdown = (marks) => {
  if (!marks || marks.length === 0) {
    return {
      overallPct: 0,
      excellent: 0,
      good: 0,
      average: 0,
      needsImprovement: 0,
    };
  }
  let excellent = 0;
  let good = 0;
  let average = 0;
  let needsImprovement = 0;
  let totalPct = 0;

  for (const m of marks) {
    const pct = m.maxScore > 0 ? (m.score / m.maxScore) * 100 : 0;
    totalPct += pct;
    if (pct >= 85) excellent += 1;
    else if (pct >= 70) good += 1;
    else if (pct >= 50) average += 1;
    else needsImprovement += 1;
  }

  const n = marks.length;
  return {
    overallPct: Math.round(totalPct / n),
    excellent: Math.round((excellent / n) * 100),
    good: Math.round((good / n) * 100),
    average: Math.round((average / n) * 100),
    needsImprovement: Math.round((needsImprovement / n) * 100),
  };
};
