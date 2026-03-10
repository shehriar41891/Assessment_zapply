# Zapply – Implementation Notes

## What it does

Zapply is a Chrome extension that fills PTC’s Eightfold job application form. You open the application page, click the extension, hit “Fill application,” and it types into the visible fields one by one (with a short highlight on each so you can see what’s being filled). It uses data from `test-data.json` and matches fields by their labels (e.g. “First name”, “Email”).

After filling the current step it clicks “Next” once. You then run “Fill application” again on the next step—it doesn’t walk through all steps on its own.

## How to run it

1. In Chrome go to `chrome://extensions`, turn on **Developer mode**, then **Load unpacked** and pick the `autofill-extension` folder.
2. Open a PTC application (e.g. `https://ptc.eightfold.ai/careers/apply?pid=137478047391`).
3. On each step, click the Zapply icon and click **Fill application**. Move to the next step and repeat.

## What doesn’t work (and why)

- **Resume and cover letter uploads** – Browsers don’t let extensions set file inputs for security, so those have to be uploaded by hand.
- **100% field match** – If the live form uses different label text than we expect, some fields might not fill. You can extend the field mapping in `content.js` and add the right keys to `test-data.json` if needed.

## Time

Roughly 3–4 hours for the extension and docs; extra time if you tune for a specific form variant.