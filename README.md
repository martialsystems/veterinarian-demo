# Maple Hollow Veterinary Clinic: website template (veterinary clinic)

A ready-to-sell website template for a veterinary clinic, shown here as a fictional demo company, **Maple Hollow Veterinary Clinic** of Aldermoor, Vermont. Everything about the business lives in one commented file, so re-branding it for a real client takes minutes.

Maple Hollow Veterinary Clinic and Aldermoor, Vermont are fictional. The address, phone numbers, email, reviews and hours are made up, and no prices are shown anywhere.

**Live demo:** https://martialsystems.github.io/veterinarian-demo/

## Re-brand it in minutes

**Edit [`site.config.yml`](site.config.yml), swap the pictures in `photos/`, push.** Step by step: [CUSTOMIZE.md](CUSTOMIZE.md).

`site.config.yml` holds:

- `site`: web address, demo notices on or off, form endpoint, footer credit
- `business`: name, tagline, phone, email, address, opening hours, licence line, social links
- `theme` and `logo`: three colours (with automatic contrast checks), headline font, corner rounding and one of ten logo marks
- `labels`: menu and button wording
- `home`: search text, hero, at-a-glance strip, wellness exams, cats, vaccines and prevention, dental care, same-day and urgent care, call-to-action band, why us, process, reviews, service area, FAQ, bottom banner
- `feature`: the "urgent care" page
- `estimate`: the appointment request form (choices, extra questions, side notes)
- `chat`: the keyword answers behind the chat button

## What's on the site

Home page (services, why us, five-step process, sample reviews, service area, FAQ), the "urgent care" page, a request form page, a privacy page and a 404 page. Sticky call and request bar on small screens, a floating contact dock, and a demo notice at the top of every page while `demo: true`.

## Photos and credits

All photos were generated with an AI image generator for this demo, checked one by one, and show no real person, crew, vehicle, house or company. No stock photos or third-party images are used, so there is nothing to license or attribute. Buyers replace them with the client's own photos (see CUSTOMIZE.md). They're served as AVIF and WebP at several sizes.

## Tech

- `site.config.yml` and `photos/` are the only inputs; `python build.py` writes the static site to `_site/` (see `requirements.txt` and `package.json` for build tools)
- Static HTML with inline CSS and system fonts, no framework and no tracking
- Generates the sitemap, robots.txt, favicon, share image and Google business data from the config
- WCAG AA contrast, a skip link, large tap targets, keyboard focus styles, and reduced motion when the visitor asks for it
- Tests: `python -m unittest discover tests`; GitHub Actions tests, builds and publishes on every push to `main`

## License

Copyright (c) 2026 Martial Systems LLC. All rights reserved. See [LICENSE](LICENSE). Concept by Martial Web Studios.
