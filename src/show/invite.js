// INVITE FRIENDS: the phone's own share window, or a copied message on a computer (src/ui/share.js).
// Nothing leaves the game until the player presses it.

import { createShareButton } from '../ui/share.js';

export const INVITE = 'INVITE FRIENDS';
export const inviteText = 'This boss learns how you play. The only way to win is to lie to it. Three acts. Can you beat it?';

// "I beat BETRAY. My hardest lie did 28. Can you?"
export const winText = (run) => `I beat all three acts of BETRAY${run.best ? `. My hardest lie hit it for ${run.best}` : ''}. Can you?`;

export const createInviteButton = (app, opts = {}) => createShareButton(app, null, { label: INVITE, text: inviteText, title: 'Invite friends', className: 'invite-btn under', ...opts });
