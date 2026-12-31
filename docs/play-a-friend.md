# Play a friend (two phones)

Status 2026-12-31: finished, and tested over the real meeting service between two windows on one computer.
Not tested yet: two real phones on two different networks.

## The game
- One of you is the Hand, the other one runs. Both pick one of four spots in secret; both picks show at once.
- Same spot: the Hand gets 3. Another spot: the Runner gets 1. Getting away from the gold spot: 3.
- Six turns, then you swap sides. Level at the end: one turn each, up to 24 turns, then it's a draw.
- Your own pick shows in the frame you press. The only wait is for your friend.

## How it works
- `src/duel/rules.js` the rules. `match.js` keeps both phones the same: they share a seed and send only their picks.
- `link.js` the direct line between the phones (WebRTC). It mends itself after a lost connection or a stopped page.
- `session.js` the link you send (`#play-code`), `lobbyCard.js` the two cards, `duelScreen.js` and `duelView.js` the stage.
- The `peerjs` package (1.5.5, MIT) finds the other phone. It's loaded only when a player presses the button.

## What leaves the phone
- PeerJS's free meeting service (0.peerjs.com) sees a random code and the players' internet addresses.
- A Google server (stun.l.google.com) tells each phone its own public address.
- The two phones see each other's internet address. No names, no accounts, nothing is stored by us.
- The code sits behind a `#` in the link, so it isn't sent to the web server.

## Known limits
- No relay: PeerJS's own (turn.peerjs.com) no longer exists. On some strict mobile networks two phones can't
  reach each other; the card says so and suggests the same Wi-Fi. A relay would need an account somewhere.
- The meeting service is free and shared. If it's down, new games can't start; a running game goes on.
- Our own hand-written messages were refused (code 1008): the service is for its own library. Keep using that.

## Try it
`npm run dev`, open http://localhost:5530/ , PLAY A FRIEND, copy the link, open it in a second window.
