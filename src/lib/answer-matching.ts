function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function isAnswerCorrect(
  submitted: string,
  correctAnswer: string,
  acceptableAnswers: string[] = []
): boolean {
  const candidates = [correctAnswer, ...acceptableAnswers].map(normalize);
  return candidates.includes(normalize(submitted));
}