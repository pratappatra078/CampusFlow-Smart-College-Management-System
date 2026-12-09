export function computeGradeAndGpa(score, maxScore) {
  const percentage = maxScore > 0 ? Math.round((score / maxScore) * 1000) / 10 : 0;
  if (percentage >= 93) return { grade: "A", gpaPoints: 4.0, percentage };
  if (percentage >= 90) return { grade: "A-", gpaPoints: 3.7, percentage };
  if (percentage >= 87) return { grade: "B+", gpaPoints: 3.3, percentage };
  if (percentage >= 83) return { grade: "B", gpaPoints: 3.0, percentage };
  if (percentage >= 80) return { grade: "B-", gpaPoints: 2.7, percentage };
  if (percentage >= 77) return { grade: "C+", gpaPoints: 2.3, percentage };
  if (percentage >= 73) return { grade: "C", gpaPoints: 2.0, percentage };
  if (percentage >= 70) return { grade: "C-", gpaPoints: 1.7, percentage };
  if (percentage >= 65) return { grade: "D+", gpaPoints: 1.3, percentage };
  if (percentage >= 60) return { grade: "D", gpaPoints: 1.0, percentage };
  return { grade: "F", gpaPoints: 0.0, percentage };
}

export function calculateAverageGpa(records) {
  if (!records || records.length === 0) return 0;
  const total = records.reduce((acc, rec) => acc + rec.gpaPoints, 0);
  return Math.round((total / records.length) * 100) / 100;
}
