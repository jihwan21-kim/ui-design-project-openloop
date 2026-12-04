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
| `src/pages/CreateEventPage.jsx`, `CreateEventPage.css` | Sandy's layout, plus Jihwan's **draft autosave** (sessionStorage, "Draft saved in this tab"), plus Ciarrah's **optional end time with 30/60/90 min shortcuts** and **map location field** (`MeetupLocationField`). Jihwan's quick-create defaults ("More options", default title/capacity/purpose) were **not** used; all fields stay visible. |
| `src/pages/EventsCalendarPage.jsx`, `CalendarPage.css` | Sandy's layout, location shown with Ciarrah's `locationLabel`. |
| `src/pages/ProfilePage.jsx`, `ProfilePage.css` | Sandy's layout (Jihwan's heading change is already covered). |
| `src/pages/PublishOrEditEventPage.jsx` | Jihwan's redesign (card layout, participants bar, Add to calendar `.ics`, Copy link, recommendation reason), plus Ciarrah's Apple/Google Maps directions, location label, and end time. |
| `src/App.jsx` | Jihwan's header (logo mark, "Columbia campus"), scroll-to-top, active nav tab. |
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
- Home, Calendar, Profile, Create, and Review pages load without JavaScript errors. Firebase could not be reached from the machine used for the merge, so data was not tested.

## Please test in StackBlitz

- [ ] **Home:** Get started, Quick access, Recommended for you (pick a free block that includes a real event), filters, See all, Connections.
- [ ] **Create:** the map loads, tapping a campus marker or dropping a pin fills the location, typing an address works, the end-time shortcuts work, and the draft survives a page refresh.
- [ ] **Review and publish:** publishing works, the event shows the end time and Maps links.
- [ ] **Invitation:** Join/Cancel RSVP, Edit, Cancel event, Add to calendar, Copy link.
- [ ] **Calendar and Profile:** look right, and the post-save welcome dialog appears the first time.

## For the team to decide

- **Outside services:** the map loads tiles from OpenStreetMap and looks up place names from NYC and NY State GIS services. The course asks us to get mentor approval for platforms other than StackBlitz and Firebase, so we should confirm this with our mentor.
- **README:** updated for the merged app. Add the final StackBlitz link where it says `[ADD FINAL STACKBLITZ LINK]`.
