# Ribbon redesign: a record of what changed and why

Ribbon is a gift planner three siblings use to buy for each other and their parents: wish lists, surprise ideas, budgets, and who owes whom. This folder tracks the redesign, with the app as it was captured alongside the app as it is now.

| | |
|---|---|
| **Starting point** | Git tag `before-redesign`. One 1,629-line `index.html`, built quickly with AI tools. |
| **Branch** | `redesign` |
| **Platform** | Installable web app (phone first), Firebase backend, plus a Chrome extension and a Claude connector |
| **Status** | Built and tested locally on sample data. Not deployed, and not yet used by the family. |

Every screenshot here is reproducible. Both versions run on the same made-up data (`web/demo.js`) at 390 × 844 with the date fixed at 29 November 2026:

```
node dev/before.mjs          # the old app, live, to click through or record
node dev/shots-before.mjs    # the old app, from the git tag  → docs/redesign/before
node dev/shots.mjs           # the current app                → docs/redesign/after
node dev/density.mjs         # the counts quoted below
```

## The brief

Emeka's notes on the original app, which set the scope:

1. It is dense. Choosing a person should be its own page, with a quick way to switch, like picking a profile on Netflix.
2. Lists should show a photo of each product.
3. Tapping a gift goes straight to an edit form. It should go to a page for viewing, with editing offered only to people who can edit. A bottom sheet may be the wrong container.
4. The app can ask Claude for recommendations, but that isn't clear, and the results are dense. Claude should also be able to reach Ribbon over MCP.
5. The Money and Budgets & splits tabs are confusing and heavy.
6. A Chrome extension would make adding products quick.
7. Visually it "looks very vibe coded".

## What was measured

Counted in the first screenful on a phone, on the same data. "Controls" are visible links, buttons and fields.

| Screen | Before | After |
|---|---|---|
| First screen | 32 controls, 134 words | 12 controls, 76 words |
| A person's list | (same screen as above) | 16 controls, 52 words |
| Opening a gift | 36 controls, 165 words (an edit form over the still-visible list) | 4 controls, 36 words |
| Money | 9 controls, 113 words | 12 controls, 71 words |
| Budgets & splits | 9 controls, 120 words | 1 control, 129 words |

Two honest notes on that table. Budgets & splits has slightly more words than before: a table of percentages became sentences and labelled bars, which is more to read but needs no decoding. And these are counts of what is on screen, not evidence that the app is easier to use. Nobody has tested it yet.

---

## 01 Choosing a person was buried in the page it controlled

**Before.** One screen did everything: a header with four controls, dismissible notices, a Christmas progress card, a horizontally scrolling strip of people, then the selected person's list underneath, then a floating button and three tabs. Two of the five people were off-screen in the strip.

**After.** Home asks one question: *Who are you shopping for?* Four people, each a large tile, with one line of status under the name (a birthday coming up, "Sorted for Christmas", or how many ideas). Your own wish list sits below as a separate row, because it is a different task. The notices became a short "For you" list, three at most before a "show more".

On a person's page, their name in the top bar is a button. It opens a list of everyone, so switching never needs a trip home.

| Before | After | Switching |
|---|---|---|
| ![](before/01-lists-mum.png) | ![](after/01-home-who-are-you-shopping-for.png) | ![](after/04-switch-person.png) |

## 02 Lists described products instead of showing them

**Before.** Each gift was a row of text with a 40px thumbnail, a price, a status tag, sometimes four more tags, a shop link and a note. Six filter chips sat above the list.

**After.** A two-column grid led by the photo. The card carries only the name, the price and the shop. Status sits on the photo and only when there is something to say ("Dube's getting it", "Bought"). The status filters are gone: what is still available sorts first and bought gifts dim, which answers the same question without a control. Ideas with no photo get a tinted placeholder in that person's colour, and opening an older idea that has a link fetches its photo quietly.

A sibling's list splits into tabs: **Wish list** (what they asked for) and **Surprises** (what they can't see), with **Ideas** and **History** alongside.

| Before | After | Surprises |
|---|---|---|
| ![](before/02-lists-chioma-wish-list.png) | ![](after/03-list-chioma-wish-list.png) | ![](after/05-list-chioma-surprises.png) |

## 03 Opening a gift meant editing it

**Before.** Tapping a gift opened a bottom sheet containing a form: every field editable, by anyone, with the list still showing behind it. Claiming and buying were buttons below the Save button.

**After.** A gift has its own page. The photo, name, price and shop link come first. Below that, a four-step tracker (Idea, Claimed, Bought, Given) says where it is in plain words. The one thing you would most likely do next is pinned to the bottom of the screen: *I'll get this*, then *Mark as bought*, then *Mark as given*.

**Edit** appears only if you can change the gift. The rule: you can edit your own wishes, surprises, and anything for a parent, but not a wish someone else wrote for themselves. You can still claim it, buy it and discuss it. Editing is a separate page with Cancel and Save in the top bar.

Bottom sheets remain, for short tasks that keep you in context: marking as bought, recording a payment, rating a gift, switching person.

| Before: the edit form | After: a page to read | After: bought, with the split |
|---|---|---|
| ![](before/04-item-opens-as-edit-form.png) | ![](after/06-gift-view.png) | ![](after/09-gift-bought.png) |

## 04 Recommendations were a filter chip

**Before.** "✨ AI ideas" was the sixth chip in the filter row. It swapped the list for a card headed "What Chioma loves", with a button, then six bordered boxes.

**After.** **Ideas** is a tab. It says what it does in one sentence (Claude reads this person's list, sizes, likes and past ratings) and takes an optional steer such as "under £40, for the new flat". Each result has a reason, a rough price, one action to save it and a link to go and find it.

**Claude over MCP.** Ribbon is now also an MCP server, so the same question can be asked in Claude itself, where Claude can search for real products and save the ones you like. Four tools: `list_people`, `get_gift_brief`, `search_gifts`, `add_gift_idea`. Each person connects with their own key (**You → Connect**). A key sees exactly what its owner sees, so Claude cannot be used to peek at your own surprises. That rule is enforced on the server and tested against the app's own rules.

| Before | After | Connecting |
|---|---|---|
| ![](before/05-ai-ideas.png) | ![](after/10-ideas-from-claude.png) | ![](after/19-connect-claude-and-chrome.png) |

## 05 Money answered every question except "do I owe anyone?"

**Before.** Two tabs. *Money* opened with a chart of five budgets, then settle-up cards for everybody, three balance tiles, a five-column table of purchases, an export button and a payments table. *Budgets & splits* was a table of percentages with two paragraphs of rules.

**After.** One tab. It opens with your position in large type, *You owe Dube £0.80*, and a button to settle it. Other people's debts are one quiet line. Budgets follow as five rows, each showing what is left. The working-out is one tap away on two pages: **Activity** (purchases and payments, as sentences) and **Budgets & splits**, where each person's split is a coloured bar with the shares named underneath.

| Before: Money | After: Money | After: Budgets & splits |
|---|---|---|
| ![](before/09-money.png) | ![](after/14-money.png) | ![](after/15-budgets-and-splits.png) |

| Before: Budgets & splits | After: suggesting a change | After: a change waiting |
|---|---|---|
| ![](before/10-budgets-and-splits.png) | ![](after/16-suggest-a-change.png) | ![](after/23-proposal-waiting.png) |

## 06 Adding something meant leaving the shop

**After (new).** A Chrome extension. On a product page, click the Ribbon button: it reads the name, price and photo from the page, you choose who it's for, and it's added. For a sibling it is saved as a surprise. It connects with the same kind of key as Claude. See [`extension/README.md`](../../extension/README.md).

| Connect | Add | Done |
|---|---|---|
| ![](after/extension-1-connect.png) | ![](after/extension-2-add.png) | ![](after/extension-3-added.png) |

## 07 The look

**Before.** Green and gold, three typefaces including a handwriting font, striped wrapping-paper cards with CSS bows, gift-tag-shaped status pills, a coloured left border on most cards, emoji in labels, dashed boxes for empty states.

**After.** One idea carried through: a quiet, image-led shop.

- **Colour.** Warm paper background, white surfaces, near-black text, one green accent for actions. Gold only for "most wanted" and dates. Each person keeps their own colour, used for their avatar and nowhere else.
- **Type.** Fraunces for headings and large numbers, Figtree for everything else. Both are bundled, so the app looks the same offline. The redesign shipped with Instrument Serif; Dube swapped in Fraunces after it merged, and the Chrome extension still uses Instrument Serif.
- **Shape.** Cards have no borders, only a soft shadow on paper. Buttons are pills. One primary button per screen.
- **Motion.** Kept the two moments that mark something happening (the wrapped box when a gift is bought, confetti when everyone is square) and the optional snow on the home page. Everything respects reduced-motion settings.
- **Dark mode** follows the phone.
- **Accessibility.** An automated WCAG 2.1 AA audit (`dev/a11y.mjs`, axe-core) runs over 27 screens and states in light and dark and reports nothing. Getting there meant darkening the secondary text (it sat at 4.45:1, just under the 4.5:1 line), darkening Mum's mustard, and switching avatar initials to dark text in dark mode. An automated audit covers contrast, labels and roles; it does not replace trying the app with a screen reader, which has not been done.

| Sign in | First-run intro | Your own list |
|---|---|---|
| ![](after/25-sign-in.png) | ![](after/24-intro.png) | ![](after/12-your-wish-list.png) |

## 08 Under the surface

- **Pages have addresses.** `#/p/Chioma`, `#/item/…`, `#/money/rules`. The back button and links work without the custom history code the old app needed.
- **The rules are separate from the screens.** Who can see what, budgets, carry-over and who-owes-whom live in `web/js/logic.js` with no screen code, covered by unit tests. The single HTML file became a stylesheet and nine modules, still with no build step.
- **Tests.** 12 before, all on the backend. Now 50 unit tests (including the new endpoints run against a stand-in database), 34 browser checks of the main journeys and actions (`dev/e2e.mjs`), 10 checks of the extension, an accessibility audit, and a check of the MCP server against the official client. Several exist only to prove a surprise cannot leak: by address, by search, through Money, through a key. One was added after a review of the new routing found that a crafted profile link could inject markup; it now fails if that ever returns. Widening the checks to every action also caught a feedback box that kept its text after sending.
- **Demo mode.** Opening the app with `?demo` runs it on sample data in the browser, with no account. It is what the screenshots use, and it can be linked from a portfolio.

## 09 The gift profile was a form you filled in once

**Before.** What the others knew about your taste came from one form: sizes, favourite colours, a notes box. It was filled in at sign-up and rarely again, and it had nowhere to say how you like to be given things.

**After (new).** Quick questions, in the spirit of the ones OkCupid used to ask. One at a time, two to four answers, one tap. *Something to unwrap, or something to do? Clothes as a present? Is there room at home for more things?* There are 36 to start with, broadest first, and none of them points at a particular present.

- **Answered in place.** One question sits on the home page under "For you". Tap an answer and the card turns over: your answer, how much it matters to you, and what the other two said. *Next question* brings the next one in. Skipping costs nothing; the question goes to the back. The full deck is under **You**.
- **How much it matters is two buttons, not a text box.** *Not much* or *A lot*, optional. On a profile, what matters a lot is listed first and marked.
- **You see an answer once you've answered it too.** A sibling's profile shows the answers you have unlocked and counts the rest. Everyone gets the questions in the same order, so the three of you overlap early. Claude follows the same rule, in the app and over MCP: it is told only the answers its user can see.
- **Anyone can ask.** Yes or no by default, or up to four answers of your own. The question goes to all three of you with no name on it, and looks like any other.

**Not tipping them off.** A question written with a present in mind can give the present away twice: by its wording and by when it appears. For wording, the form says so at the point of writing: ask about taste, not the thing. For timing, someone else's question is held back until you have answered one to three others, or until the next day, then arrives as the next question in the queue. This gives deniability, not secrecy. With three people, a pointed question still points.

| On the home page | Answered | The deck |
|---|---|---|
| ![](after/01-home-who-are-you-shopping-for.png) | ![](after/26-question-answered-on-home.png) | ![](after/27-questions.png) |

| On a profile | Your answers | Asking your own |
|---|---|---|
| ![](after/20-gift-profile.png) | ![](after/28-your-answers.png) | ![](after/29-ask-a-question.png) |

## 10 A present could be bought and never shown to the person who got it

**Before.** A sibling's present stayed hidden from them until someone tapped *Mark as given*. Only the buyer was ever reminded, the button could be tapped weeks early, and nothing on it said it was the moment the present appears. When it did happen, the person it was for found a line reading "You've got a gift to rate". What a purchase was for (Christmas or a birthday) sat in a dropdown, and nothing depended on it but the reminder date.

**After.**

- **Either of the other two can reveal it.** Once the day has been, both are asked on the home page and by reminder, whoever paid. The button reads *Reveal to Chioma* and appears from the day itself. A parent's present keeps *Mark as given*, at any time.
- **Bought presents wait at the top of the person's page.** Anything bought and not yet given sits above the tabs, with what it was for and a button to hand it over, so it no longer needs finding in the list. On your own page the section never appears.
- **Handing over is confirmed.** One tap opens a sheet naming the present and what will happen: the person is told straight away, sees what it cost, and it cannot be undone.
- **The person it's for is congratulated.** A notification and a card at the top of their home page name the present. Opening it shows what it was and who bought it, and offers the rating and the thank-you.
- **Every purchase says what it's for.** Dube had already widened the choice on `main` (a birthday just gone, as well as the next one) and put it on the gift page. Here the options become visible buttons, not a dropdown, because the choice now has a consequence: it sets the day a present can be revealed. An older purchase saved without an occasion keeps its own year when it is edited.
- **Prices fill in as well as photos.** Dube had already made a list fetch missing photos when it opens, two at a time. The same read of the shop page now fills a missing price too. It never replaces something a person typed, and never touches the price of something already bought, which is what was paid.

| Marking as bought | Waiting above the tabs | Confirming |
|---|---|---|
| ![](after/22-mark-as-bought-sheet.png) | ![](after/33-bought-not-given-yet.png) | ![](after/34-confirm-the-reveal.png) |

| The gift, ready to reveal | The person it's for | What they open |
|---|---|---|
| ![](after/30-reveal-a-present.png) | ![](after/31-congratulations-on-your-present.png) | ![](after/32-a-present-you-received.png) |

## What is not done

- **Nothing is deployed.** The key, API and MCP functions are tested against a stand-in database and the official MCP client, but have not run on Firebase. The Claude connector has not been added to a real Claude account.
- **Nobody has used it.** The counts above describe the screens, not people. The first real test is whether Dube and Chioma can find and claim a gift without being shown how.
- **Quick questions are a first version.** Parents aren't asked, because they don't use the app. Answers are dated but never asked again, so "is there room at home?" will go stale. Nothing rewrites a pointed question for you. And the "answer it to see it" rule is kept by the app and the server's replies, as surprises are, not by the database.
- **Revealing still needs someone to tap.** If neither sibling does, the present stays hidden; the reminders stop after a week. An idea with no link cannot get a photo or a price, and some shops refuse to be read.
- **Open questions.** Whether anyone answers after the first week. Whether hiding an answer until you have answered too gets more answers, or just keeps a useful one from the person about to buy. Whether a question card belongs under "For you" or above it. Whether removing the status filters holds up on a list of thirty. Whether "Chioma owes you" is confusing when the purchase was shared with Dube (the app settles in the fewest payments, which can route money through a third person). Whether the edit rule is too strict when a buyer wants to fix someone else's link.

## Changes, in order

| Commit | Change |
|---|---|
| `Move files into the folders the deploy already expects` | No content change. Lets the tests run locally. |
| `Add a demo mode and capture the app as it was` | Sample data, the 13 "before" screenshots, tag `before-redesign`. |
| `Redesign the app…` | Sections 01 to 05, 07 and 08. |
| `Add access keys, an API and an MCP server` | Section 04 (Claude) and the backend for 06. |
| `Add the Chrome extension` | Section 06. |
| `Bundle the fonts, record the redesign, update the README` | Fonts served locally; this document. |
| `Test the new endpoints as wired, and stop the deploy moving files` | Endpoint tests; a deploy step that the new layout made harmful is removed. |
| `Check names taken from the address before they reach a page` | Closes a markup-injection hole in the new routing. |
| `Meet WCAG AA contrast and fix control roles` | The accessibility fixes in section 07. |
| `Add quick questions about what people like` | Section 09. |
| `Reveal presents after their day, and fill in prices from links` | Section 10. |
