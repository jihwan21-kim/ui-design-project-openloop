# Merge notes: `merged` branch

This branch combines four versions of the app, all started from the same `main`:

- `main`
- Sandy (`sandy-ui-restyle`)
- Jihwan (`jihwan-openloop-features`)
- Ciarrah (`ciarrah-meetup-usability`)

Please check your own parts in StackBlitz before we merge this into `main`.

## Where each file came from

| File | Result |
| --- | --- |
| `src/pages/HomePage.jsx`, `HomeHero.css` | Sandy's layout. Jihwan's **Recommended for you** (free block + interest) added as a section above Open invitations, in the same style. Event cards use Ciarrah's `locationLabel`. |
| `src/pages/CreateEventPage.jsx`, `CreateEventPage.css` | Sandy's layout, plus Jihwan's **draft autosave** (sessionStorage, "Draft saved in this tab"), plus Ciarrah's **optional end time with 30/60/90 min shortcuts** and **map location field** (`MeetupLocationField`). Jihwan’s **More options** and suggested title, group size, and purpose are integrated into this layout. |
| `src/pages/EventsCalendarPage.jsx`, `CalendarPage.css` | Sandy’s layout, location shown with Ciarrah’s `locationLabel`, and a full-week agenda tied to the week selector. |
| `src/pages/ProfilePage.jsx`, `ProfilePage.css` | Sandy's layout (Jihwan's heading change is already covered). |
| `src/pages/PublishOrEditEventPage.jsx` | Jihwan's redesign (card layout, participants bar, Add to calendar `.ics`, Copy link, recommendation reason), plus Ciarrah’s Apple/Google Maps directions, location label, and end time. Hosts and RSVP guests can record attendance in the browser after the meetup. |
| `src/App.jsx` | Jihwan's header (logo mark, "Columbia campus"), scroll-to-top, active nav tab, and in-app schedule and location change notices for RSVP guests. |
| `src/styles.css` | Jihwan's and Ciarrah's changes, merged automatically. |
| `src/data/homeEvents.js` | Jihwan's recommendation helpers. |
| `src/data/invitation.js` | Jihwan's `.ics` export plus Ciarrah's clearer capacity messages. |
| `src/data/profile.js` | Ciarrah added **Barnard College** to the school list. |
| `src/data/meetupLocation.js`, `campusBuildings.js`, `campusGeocoding.js`, `src/components/MeetupLocationField.jsx` | Ciarrah's map and place-name lookup. |
| `package.json`, `package-lock.json` | Ciarrah added `leaflet`. |
| `src/assets/home-hero.jpg` | Sandy. |
| `README.md` | Rewritten for the merged app. |

Removed: Sandy's text-only building check (`src/data/campusPlaces.js`). The map field replaces it.

## Checked

- `npm run build` passes. Vite warns that the JS bundle is over 500 kB (Firebase + Leaflet); this is a warning only.
- `oxlint` reports no problems.
- Home, Calendar, Profile, Create, and Review pages load without JavaScript errors. Browser tests with the Firebase emulators also cover creation and publishing, recommendation, weekly navigation, RSVP, copied links, calendar downloads, change notices, and attendance.

## Please test in StackBlitz

- [ ] **Home:** Get started, Quick access, Recommended for you (pick a free block that includes a real event), filters, See all, Connections.
- [ ] **Create:** the map loads, tapping a campus marker or dropping a pin fills the location, typing an address works, the end-time shortcuts work, and the draft survives a page refresh.
- [ ] **Review and publish:** publishing works, the event shows the end time and Maps links.
- [ ] **Invitation:** Join/Cancel RSVP, Edit, Cancel event, Add to calendar, Copy link.
- [ ] **Calendar and Profile:** look right, and the post-save welcome dialog appears the first time.

## For the team to decide

- **Outside services:** the map loads tiles from OpenStreetMap and looks up place names from NYC and NY State GIS services. The course asks us to get mentor approval for platforms other than StackBlitz and Firebase, so we should confirm this with our mentor.
