/**
 * Opacity of custom controls while pressed, and while busy: a busy control still shows
 * a countdown or an activity indicator, so this level keeps its label readable.
 */
export const DIMMED_OPACITY = 0.65;

/**
 * Opacity of controls that can't be used right now. Fainter than the pressed state so the two
 * are not mistaken for each other; a dark button's label stays at about 3:1.
 */
export const DISABLED_OPACITY = 0.45;
