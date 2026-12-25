# Interface writing

Write copy that lets someone understand the current state and take the right next action. Clear and brief beats clever; consistent terminology beats variety. Preserve an intentional product voice unless it obscures meaning, conflicts with the stakes or becomes inconsistent.

This domain owns product terminology, voice, labels, instructions and state messages, for generation as well as revision and review. Label associations, error markup and announcements belong to [accessibility.md](accessibility.md); room for translated content and state placement to [layout.md](layout.md); text rendering, truncation and punctuation mechanics to [typography.md](typography.md). Review ranking and reporting belong to [review.md](review.md).

## Establish meaning before wording

Read nearby copy, the actual action or validation behavior, the content style guide and localization conventions. Identify the audience, its current task, the state that triggers the message and what the product can truthfully do next. Build a small working vocabulary from existing nouns and verbs: if the menu says “Archive,” the confirmation should not call the same operation “Move to storage.”

When generating new copy, determine the action and consequence from the specification or implementation. When revising, compare the visible promise with the actual behavior before shortening it, then list the facts each original string states and confirm every one survives in the replacement; shortening removes words, not facts. Do not invent retry support, data retention, security guarantees, timing, eligibility rules, outcomes of a failure or validation restrictions to make a sentence sound helpful. If a needed fact is missing, identify it and draft only the parts supported by evidence.

A local request is not permission to rename product concepts or rewrite the whole voice. Prefer the smallest edit that removes ambiguity, inconsistency or a blocked next step. Review requests propose replacements without applying them unless implementation was requested.

## Draft the complete interaction

For the requested surface, write the copy people encounter before, during and after the action, rather than treating a button as an isolated phrase:

1. Name the object or task in the heading or field label.
2. Put necessary prerequisites and format hints before commitment, close to the relevant control.
3. Label the action by what it does.
4. Describe pending, success, empty and failure states that the flow actually has.
5. State recovery or a next step that the interface supports.
6. Check every string against the same vocabulary and product behavior.

Stop when the requested states have usable copy, not when an arbitrary set of alternatives exists. If the user asks for final wording, deliver one coherent recommendation. Generate stylistic variants only when requested, and keep their underlying facts and consequences identical.

## One voice, tone matched to stakes

| Context | Tone |
| --- | --- |
| Onboarding, first-use empty, ordinary success | Warm and orienting; restrained personality can fit the product |
| Routine actions and settings | Neutral, direct and economical |
| Errors and destructive confirmations | Calm, specific and free of jokes |
| Security, data loss or irreversible effects | Explicit about scope and consequence |

Address the reader as “you” in instructions rather than “the user.” Use possessives only when they distinguish ownership; “Favorites” often needs no “Your.” Keep perspective consistent across the flow. An established first-person brand voice can remain where it is clear, but vague “we're having trouble” language should not displace the actual state or recovery. Korean and Japanese copy follow [Language-specific copy](#language-specific-copy) instead.

Use plain words a tired reader can understand on the first pass. Remove filler, not information needed for a safe decision. Avoid idioms, unnecessary gender and jokes that fail in translation. Use device-neutral verbs such as “select” when pointer, touch and keyboard are all possible; name a gesture only when the instruction genuinely requires it.

Give each sentence one claim. When a sentence carries three or more conditions, amounts or limits, lead with the main fact and group the remaining conditions into one or two follow-up sentences or labelled items; every condition survives the split. State each claim once per surface: omit eyebrow labels by default unless they add distinct orientation the heading does not already state, and let body text add what labels do not say rather than repeating a button name.

Keep functional UI copy (headings, labels, buttons, errors, billing and legal text) free of emojis, decorative special characters (`✨`, `✦`, `🚀`), exclamation marks, hype adjectives and generic greeting headlines (`Welcome back!`) across all languages. Name the page or period directly. Pair relative metric deltas with their comparison baseline when known (or flag the missing baseline instead of inventing one), and separate plausible synthetic preview data from marketing proof claims (never invent customer counts, ratings or testimonials).

Use sentence case as a safe default when no policy exists. Otherwise preserve the project's capitalization by element type, including product names and proper nouns. Authored capitalization belongs here; CSS transformations and typographic rendering belong to [typography.md](typography.md).

## Choices stated without pressure

Let people decide on facts. Describe what accepting provides, including why the permission or data is needed, and what actually happens next. Name a consequence of declining only when the product enforces it, and point to the supported alternative path. Word the decline action as neutrally and specifically as the accept action, such as “Allow location access” and “Don't allow.” Describe verifiable outcomes rather than predicting how the person will feel. Mention a deadline or limit only when it is real and enforced.

Loss framing (“You'll miss today's discount”), decline labels that shame the choice, and asserted feelings (“Shop with peace of mind”) are defects to replace, not tone options.

## Labels that predict the outcome

### Actions and confirmations

Use a specific verb and, where needed, its object: “Save draft,” “Send invitation,” “Delete project.” Prefer labels whose consequence remains clear when read apart from the surrounding paragraph. Avoid generic “OK,” celebratory filler or bare “Yes”/“No” for consequential actions.

A confirmation should name what is affected and whether the action is reversible. Its action repeats the consequence, while the escape action is unambiguous. Only state permanent deletion or recoverability when the product actually guarantees it.

| Intent | Example copy | Required fact |
| --- | --- | --- |
| Save an unfinished item | “Save draft” | Saving does not publish it |
| Delete a project permanently | “Delete project?” / “This permanently deletes the project and its files.” / “Delete project” / “Cancel” | Both project and files really are deleted and the operation cannot be undone |
| Remove a filter | “Clear filters” | The action clears the filters, not the underlying data |

Keep one progression vocabulary within a multi-step flow: choose “Continue” or “Next” consistently, and distinguish the final committing action from navigation. “Done” fits a finish or dismissal only when no hidden submission consequence needs naming.

### Links and navigation

Describe the destination or purpose: “Read the billing guide,” not “Click here.” Repeated “Learn more” links need distinguishing subject matter, especially in a link list. Keep navigation labels stable across entry points. If a setting is referenced and a deep link exists, link directly to it rather than writing a brittle path through several menus.

### Settings and fields

Name a toggle's enabled state: “Send read receipts” makes on/off understandable; “Don't send read receipts” creates a double negative. Check that toggling on actually produces the named state. Distinguish a setting that changes immediately from one that requires saving.

Field labels name the requested information; hints state useful constraints or examples. Placeholders may illustrate the expected format but should not carry essential instructions that vanish during entry. Persistent labels and their programmatic association are specified in [accessibility.md](accessibility.md).

Use examples accepted by the actual field and locale. An ambiguous date placeholder is not a substitute for stating the accepted date format. Do not suggest narrow personal-name rules, password lengths or character restrictions unless the real contract requires them.

## Errors are recovery instructions

Explain what could not happen, then what can be done. Include a known cause when it helps; distinguish a verified cause from a guess. A network failure does not prove that the person's connection is at fault, and a generic server error does not justify telling them to change their input.

| Weak copy | Better direction |
| --- | --- |
| “Invalid email” | “Enter a valid email address.” |
| “Password too short” | State the actual minimum from the validation contract, not a guessed policy |
| “Oops! Something went wrong!” | Name the failed action and an available next step: “Unable to save. Try again.” only if retry is supported |
| “Invalid name” | State a genuine requirement; do not invent a letters-only rule |
| “Session error” | Explain whether sign-in is needed and whether entered work remains, using only verified behavior |

Use positive instructions where useful, without blame or playful punctuation. Give known constraints as hints before an avoidable error. Keep field-specific messages specific to that field; form-level failures should explain the overall outcome. Placement and announcement wiring are owned by [accessibility.md](accessibility.md).

Be precise about partial success. “Saved” is false if only some items were saved; identify the completed scope and what remains actionable. Do not promise “Nothing was lost” without evidence. When the user cannot fix the failure, say what remains available rather than issuing a fake instruction.

Repeated errors may indicate an interaction problem rather than a wording problem. Name the underlying issue and propose prevention when within scope; do not silently redesign the validation or behavior during a copy-only task.

## State messages that move the task forward

### Empty and no-result states

A first-use empty state explains what belongs here, why it is useful when not obvious and one clear way to begin. For example, a project list may use “No projects yet,” “Projects keep tasks and files together,” and “Create project” if that action exists. Avoid filler descriptions when the heading and action already orient the reader.

A search/filter empty state distinguishes absence from failure: identify the relevant query or active constraint and offer a supported way to revise it. “No results for ‘quarterly’” with “Clear filters” is appropriate only if filters are involved; otherwise point to changing the search. Do not imply the entire collection is empty when only the current filter matches nothing.

Use [layout.md](layout.md) to place guidance that must remain available after the empty state ends.

### Pending and success

Pending copy names what is happening without claiming completion. Distinguish “Saving…” from “Saved.” Keep the action understandable during progress, and avoid fabricated time estimates. If the operation can be canceled, name what cancellation affects; otherwise do not suggest that option.

Success copy confirms the actual result with enough context to resolve uncertainty: “Draft saved” is more useful than “Success!” Avoid redundant celebration on every routine action. Mention a next step only when it helps the current task. State persistence and announcement behavior are owned by [accessibility.md](accessibility.md).

### Destructive, unavailable and permission states

Explain why an action is unavailable when that reason is useful and known. Identify the required condition or permission and a real route to resolve it, without exposing unnecessary sensitive detail. Use [accessibility.md](accessibility.md) for the explanation's reachability.

Keep warnings proportional to consequence. State the affected object, scope and reversibility rather than relying on alarming adjectives. Distinguish removing access, archiving and deleting: similar-looking controls must not conceal different outcomes.

## Localization-ready copy

Use the existing localization mechanism and stable message keys. Translate complete messages with named parameters and proper pluralization rather than concatenating fragments around a variable. Different languages reorder words and have more than singular/plural cases; a count is not an English suffix rule.

Give translators enough context to distinguish an action from a noun, a heading from a sentence and the meaning of substituted values. Keep one concept consistent without forcing the same source string into contexts that require different grammar. Preserve brand names, identifiers and code tokens intentionally using the project's translation convention, not by globally preventing translation.

Keep one language per screen. Retain another language only for brand and product names, code identifiers and terms the project's glossary keeps untranslated.

Check zero, one and multiple-item wording and the actual formatted values used by the application. Preserve locale-aware number/date formatting. Space for expansion belongs to [layout.md](layout.md); bidirectional rendering and punctuation belong to [typography.md](typography.md).

## Language-specific copy

Apply the subsection for each interface language in scope; a multilingual product applies each one to its own strings. The rules above still apply.

### Korean

- Keep one sentence ending across the product surface, 해요체 or 합니다체, following the existing copy. Check every new string against it, including errors, confirmations and helper text; one 합니다 sentence among 해요 copy reads as a different speaker. Legal notices use 합니다체.
- Use `-세요` for requests and reserve `-십시오` for legal text.
- Leave the subject implicit or name the task, rather than addressing the reader as 당신 or 사용자님. Describe what the person is doing or waiting for (“쿠폰을 불러오는 중이에요”) rather than what the system is processing.
- Use a neutral decline such as “허용 안 함”; “다음에 할게요” fits only when the flow asks again.
- Write amounts with the project's number format, such as thousands separators in 3,000원, and keep one unit notation per surface.
- Vary predicates across adjacent strings so `-(으)ㄹ 수 있어요` does not end several sentences in a row, and drop doubled words such as “매년마다”.

### English

- Keep one register across the product: contractions or none, and one term per concept (“sign in” or “log in”).
- Use the same verb in a confirmation title and its action (“Cancel plan?” and “Cancel plan”).

### Japanese

- Use 敬体 across the product. Write descriptions as complete です・ます sentences rather than noun fragments, and keep casual calls such as 「〜しよう！」 out of a 敬体 surface.
- Use nouns for page and section titles (「アカウント設定」); a permission or confirmation heading may be a question (「〜を許可しますか？」). Label buttons with the action; する may be dropped (「追加」「削除」「保存」). Keep paired buttons in the same form (「許可する」「許可しない」) and avoid a bare 「OK」 or 「はい」.
- 「あとで」 fits a decline only when the flow asks again.
- Name the destination in link text (「パスワードの変更方法」) rather than 「こちら」.
- Prefer the words people use over katakana loanwords (「位置情報」 rather than 「ロケーション」). Use half-width digits with thousands separators (「2,000円」) and the 、。 punctuation.

## Verification evidence

For new copy, provide the final strings mapped to their controls or states. For fixes or review findings, provide the exact location, current wording, replacement and the ambiguity or task failure it resolves. Group a repeated terminology problem by its root cause rather than presenting every occurrence as a different writing rule.

Source inspection is sufficient to check wording, vocabulary, localization structure and the label's agreement with the action only where the behavior is available to inspect. Trace errors to their actual triggering conditions and recovery paths. Check every requested state, not merely the default labels. Record unknown behavioral facts rather than smoothing them over with plausible copy.

A copy-only proposal does not need a browser to establish semantic improvements. Once text is integrated, wrapping, clipping, visible placement, focus and announcements require their corresponding rendered checks; source review does not verify those outcomes. Report which kind of evidence was obtained and which remains unverified.
