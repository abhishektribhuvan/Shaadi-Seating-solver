export const handler = async (event) => {
  const { step, payload } = event;
  switch (step) {
    case 'validate':
      return { ...payload, validatedAt: new Date().toISOString() };
    case 'arrange_tables':
      return { ...payload, tablesArranged: true };
    case 'optimize_seating':
      return { ...payload, seatingOptimized: true };
    case 'save_plan':
      return { ...payload, saved: true, completedAt: new Date().toISOString() };
    default:
      throw new Error(`Unknown Step Function task: ${step}`);
  }
};
