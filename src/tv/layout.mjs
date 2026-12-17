export const TV = { W: 880, H: 586, SX: 88, SY: 40, S: 4 };
export const STORY_PERIOD = 263;
// Shared discrete tick grid: every layer's keyTimes land on a multiple of
// 1/TICK_RATE second, so independent layers tend to change on the same
// frame instead of each forcing its own repaint. Train motion runs on an
// exact subdivision of the same grid, since it needs finer steps while moving.
export const TICK_RATE = 8;
export const TRAIN_TICK_RATE = 16;
// Walking centres use the clear gap between the bench and the shelter post.
export const PASSAGES = [36, 158];
export const SEATS = [51, 63, 75, 99, 111, 123, 135];
export const WALK_Y = 103;
export const SEATED_Y = 82;
export const DOOR_FEET_Y = 87;
export const SW = 176, SH = 110, HORIZON = 58;
export const POSTS = [24, 86, 148];
export const BENCHES = [[45, 80], [94, 140]];
export const TRAIN_L = 148, TRAIN_Y = 57, DOOR_X = 12;

