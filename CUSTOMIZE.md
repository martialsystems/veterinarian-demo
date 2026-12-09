# Make this site yours: edit one file, then deploy

Everything on the site (name, phone, hours, services, reviews, FAQ, colours, form address) lives in **one file: [`site.config.yml`](site.config.yml)**. You do not touch the page code.

## 1. Edit the file

1. Open `site.config.yml` (on GitHub, click the file, then the pencil icon).
2. Change the words after each colon. Every section has a short note above it saying what it controls. Keep the indentation, and wrap text in "quotes" if it contains a colon.
3. Start at the top with `site:` (web address, demo switch, form address) and `business:` (name, phone, email, address, hours). The phone number, email, company name, city and street are typed once; write `{phone}`, `{email}`, `{company}`, `{short}`, `{city}`, `{region}`, `{state}` or `{street}` anywhere else and they fill themselves in.
4. Pick colours in `theme:` and a small logo mark in `logo:` (seventeen marks to choose from). `heading_font` (sans, serif or rounded) and `radius` (corner rounding) change the feel without any design work, and `home.hero.layout` switches the first screen between a photo beside the text and a full-width photo behind it. The build refuses colours that are too light to read and tells you which one.
5. Rewrite `home:` (the main page), `feature:` (the "urgent care" page), `estimate:` (the appointment request form) and `chat:` (answers for the little chat button).

## 2. Swap the photos

1. Put your own pictures in the `photos/` folder, or overwrite the existing files with the same names.
2. Wide (landscape) photos work best, at least 1280 pixels across. Any size is fine; the build shrinks and converts them.
3. If you use a new file name, update its path in `site.config.yml` (for example `photo: /photos/my-crew.jpg`).
4. Update the line next to each photo called `photo_description` with one plain sentence about what the photo shows. Screen readers and Google read it.
5. Only use photos you took or have permission to use.

The shipped photos:

| File | Used for | Shows |
| --- | --- | --- |
| `photos/hero.jpg` | Home page hero | A bright waiting room with a pet bed and plants |
| `photos/exam.jpg` | Wellness exams; urgent care page | A golden retriever on an exam table with a stethoscope |
| `photos/cat.jpg` | Cats; urgent care page | A tabby cat in an open carrier |
| `photos/vaccine.jpg` | Vaccines and prevention | A tray with a vial, a syringe and gauze |
| `photos/dental.jpg` | Dental care | A pet toothbrush, toothpaste tube and a chew toy |
| `photos/urgent.jpg` | Same-day and urgent care; urgent care page | A treatment area with a steel table and kennels |
| `photos/band.jpg` | Dark band on the home page | A sleeping puppy and kitten on a blanket |

## 3. Make it a real client site

In `site:` set `demo: false`. That removes every "demo / fictional company" notice, the sample-review note and the demo form message. Then replace the sample reviews with the client's real ones, and the made-up towns, address and hours with theirs.

To receive form requests by email, sign up for a free form service (for example Formspree or Web3Forms), paste the address it gives you into `form_endpoint:`, and add any extra hidden field it asks for under `form_extra_fields:`. Leave `form_endpoint: ""` and the form only shows a confirmation.

## 4. Deploy

This repository publishes itself with GitHub Pages.

1. Save (commit) the file on the `main` branch.
2. Open the **Actions** tab. The "Build and publish site" job runs for about a minute.
3. Open the web address you put in `site.url`. Hard-refresh if you still see the old version.

First time on a new repository: **Settings, Pages, Source: GitHub Actions**. Set `site.url` to `https://<your-account>.github.io/<repository-name>/` (or your own domain, if you point one at the site).

## Check it on your computer (optional)

You need Python 3.12+ and Node 22+.

```
pip install -r requirements.txt
npm ci
python build.py
```

Then open `_site/index.html` in a browser. The build prints a warning for anything that needs attention, like a photo with no description or an hours line it could not read.

## If the build fails

The error starts with `site.config.yml:` and says what to fix. The usual causes are a missing colon, wrong indentation, a phone number without 10 digits, a photo path that does not match a file in `photos/`, or a colour that is too light.
