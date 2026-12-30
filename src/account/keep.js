// "What is kept": the promise to the players, in plain words. If it changes, raise TERMS in config.js.

import { MIN_AGE } from './config.js';

export const keepHtml = `
  <h2 class="sheet-title">WHAT IS KEPT</h2>
  <ul class="keep-list">
    <li><b>What:</b> your name, your email or phone number, when you joined and last played, and how far you got.</li>
    <li><b>Why:</b> so you can go on playing on any device, and so the maker of the game knows who plays.</li>
    <li><b>Who sees it:</b> only the maker of the game. It is not sold and not shown to other players.</li>
    <li><b>Where:</b> in Google Firebase, a Google service. It also checks your login. Nobody can read your password, not even the maker.</li>
    <li><b>Delete it:</b> press ACCOUNT on the title, then DELETE MY ACCOUNT. It’s gone from the game at once. Google may keep safety copies for a while.</li>
    <li><b>Under ${MIN_AGE}:</b> play without an account. Then nothing about you leaves your device.</li>
  </ul>`;
