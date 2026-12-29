// Help after losing. Three losses in a row in one act, and the poster offers a weaker boss.
// It only starts with less health: the rules, the damage and how it thinks stay the same.
// The offer is a second button. RETRY still means the same fight again.

export const HELP = { after: 3, health: 0.65 };

export const weakerHealth = (level) => Math.round(level.hp.boss * HELP.health);

// Losses since your last win in this act. (Saves from before this was counted: no win yet means
// every fight was a loss, otherwise start from zero.)
export const lostInRow = (record) => record?.lostInRow ?? (record?.wins ? 0 : record?.plays ?? 0);

export const needsHelp = (record) => lostInRow(record) >= HELP.after;

// True until you also beat the act at full health.
export const onlyWonWithHelp = (record) => Boolean(record?.wins) && (record.helpedWins ?? 0) >= record.wins;
