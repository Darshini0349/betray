# Your steps for login

About 10 minutes, once, all on Google's website. It's free, and no bank card is needed (only phone login needs one, see the end).
A button may have a slightly different name than here: Google changes its website often.

## 1. Make the project

1. Open https://console.firebase.google.com and log in with **your** Google account.
2. Press **Create a project**. Name: `betray`. Google Analytics: **off**. Press **Create**.

## 2. Switch on the logins

1. In the menu: **Authentication**, then **Get started**.
2. **Email/Password**: switch on the first switch, then **Save**.
3. **Add new provider**, then **Google**: switch it on, choose a support email, then **Save**.
   Players can see that email when they log in, so choose one you're happy to show.
4. Tab **Settings**, then **Authorized domains**, then **Add domain**. Add these two:
   - `darshini0349.github.io`
   - `localhost` (for testing on this computer; remove it when we're done)

## 3. Make the database and lock it

1. In the menu: **Firestore Database**, then **Create database**.
2. Place: `asia-south1 (Mumbai)`. It can't be changed later.
3. Choose **production mode** (closed), not test mode. Test mode lets strangers read everything.
4. Tab **Rules**: delete what's there, paste everything from the file `firestore.rules`, press **Publish**.

## 4. Copy the settings

1. The gear at the top left, then **Project settings**. Under **Your apps**, press the web sign `</>`.
2. Nickname: `betray`. Don't tick Hosting. Press **Register app**.
3. Copy the part that looks like this, and paste it in the chat:

```
const firebaseConfig = {
  apiKey: "...",
  authDomain: "...",
  projectId: "...",
  ...
};
```

These lines are not a password. They may be public. **Never** send a file called "service account" or "private key" to anybody.

## 5. Make yourself the owner (after the settings are in the game)

1. Open http://localhost:5530/owner.html. If you have no account yet, make one in the game first, or press Google.
2. It says "This account can't open the list" and shows your id. Press **Copy**.
3. In Firebase: **Firestore Database**, tab **Data**, **Start collection**.
   - Collection ID: `owners`
   - Document ID: paste your id
   - Field: `yes`, type `boolean`, value `true`. Then **Save**.
4. Open the page again: there's your list. Online it will be at `https://darshini0349.github.io/betray/owner.html`.

Turn on 2-step verification for your Google account: whoever gets into it can read the list.

## Phone login, only if you want it

It sends real SMS messages, so Google wants a bank card (the "Blaze" plan). About $0.07 per SMS in India.

1. In Firebase: **Upgrade** to Blaze, and set a **budget alert**. An alert only sends you an email: it doesn't stop the costs.
2. **Authentication**, **Settings**, **SMS region policy**: allow only India. Otherwise strangers can send expensive messages.
3. **Authentication**, **Sign-in method**: switch on **Phone**.
4. In `src/account/config.js`: change `phone: false` to `phone: true`.
