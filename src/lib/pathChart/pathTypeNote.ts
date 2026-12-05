// JOB projections use the job's own pay with no hire rate, so they only hold if the person is hired.
export function ifHiredNote(pathType: string | null | undefined): "if hired" | null {
  return pathType === "JOB" ? "if hired" : null;
}
