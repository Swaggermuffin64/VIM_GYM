/**
 * Tuning constants for featured-key task generation. They live in their own tiny module
 * so the individual featured generators and featuredTaskSelector.ts can both import them
 * without creating an import cycle (the selector imports the generators).
 */

/** Chance that any single generated task tries to teach a featured key. */
export const FEATURED_TASK_PROBABILITY = 0.25;

/** How many random targets a featured generator tries before giving up and letting the caller fall back. */
export const MAX_FEATURED_GENERATION_ATTEMPTS = 5;
