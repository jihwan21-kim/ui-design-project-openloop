# OpenLoop

OpenLoop helps college students find company for everyday activities, like getting lunch, walking between classes, or studying at the library. A student posts a short plan, classmates nearby can join, and the plan closes once it ends. No group chat needed.

This app covers the main flow for a first-time user: set up a profile, create an invitation, and view or join a published event.

## Running the app

**On StackBlitz:** open the project link: [ADD FINAL STACKBLITZ LINK]. The app starts on its own in the preview pane.

**Locally:**

```bash
npm install
npm run dev
```

Then open the local address shown in the terminal (usually `http://localhost:5173`).

Profiles and events are saved in the team's Firebase project. Each browser signs in anonymously and counts as a separate user, so you can test hosting and joining with two browsers.

## Navigation

The bar at the bottom of every page has three tabs:

- **Home:** the welcome section, recommendations, and open invitations
- **Calendar:** events you are hosting or have joined
- **Profile:** your profile settings

## Walkthrough for a first-time user

### 1. Home

Home starts with a short intro and a **Get started** checklist. The counter on the right ("0 of 3") updates as you finish each step, and the checklist hides once all three are done.

1. **Set up your profile:** click **Start** to open Profile.
2. **Create your first invitation:** opens the Create page. If your profile is not set up yet, a prompt asks you to do that first.
3. **Join a public event:** scrolls down to Open invitations.

**Quick access** has three shortcuts:

- **Create a plan:** opens the Create page.
- **My calendar:** opens the Calendar tab.
- **Connections:** lists people you've met at past meetups.

**Recommended for you** finds meetups that fit your free time. Enter the date, a **From** and **To** time, and an interest (or leave it on "My profile interests"), then click **Find meetups**. The list shows public meetups that start during that block and match the interest. Opening one shows why it was recommended.

**Open invitations** lists public events from other students. Filter them with two menus:

- **Activity:** All activities, Studying, Walk between classes, Lunch, Coffee, Library, Campus errands
- **Time:** Any time, Today, Tomorrow, This week

Each card shows the activity, title, date and time, place, and how many people have joined. Click a card to open the event. **See all** appears when there are more than three events.

### 2. Set up your profile

On the **Profile** page:

1. Click the circle at the top or **Choose photo** to add a photo (optional). You can change or remove it later.
2. Enter your **Name** (required).
3. Write a short **About you** (optional).
4. Choose your **School** (required).
5. Pick a **Degree**: Bachelor, Master, or PhD.
6. Check **International student** and/or **Transfer student** if they apply.
7. Pick any **Activity interests**. You can select more than one.
8. Click **Save profile**.

The Save button stays disabled until you enter a name and choose a school, and the line under it says what is missing. The **Public / Private** switches next to Degree, Student status, and Activity interests control whether other users can see each section. Turning a switch off hides that section from others but keeps what you entered.

After your first save, a welcome dialog offers **Create your first invitation** or **Back to home**.

### 3. Create an invitation

Open the Create page from Home, Quick access, or **+ New plan** on the Calendar page. Fill in:

- **Activity:** Lunch, Coffee, Walk, or Study
- **Meetup title** and an optional **Description**
- **Date & time**
- **End time** (optional): pick a time, or use the **30 min**, **60 min**, or **90 min** shortcut
- **Location:** tap a campus marker on the map, drop a pin anywhere on the map, or type a place name or address. When you drop a pin, OpenLoop looks up the nearest building or street name.
- **Group size** (including you)
- **Meetup purpose**, and whether to show it on the invitation

Your draft is saved in this browser tab as you type, so a refresh keeps it. **Review & publish** stays disabled until the form is complete, and the line under it says what is missing.

### 4. Review and publish

The review page shows the invitation as others will see it. Click **Publish meetup** to post it. It then appears in Open invitations and on your calendar.

### 5. View, edit, or cancel your event

The Invitation page shows the date and time, location, description, purpose, and participants, with a bar showing how many spots are left.

- As the host, click **Edit event** to change the details or **Cancel event** to cancel it.
- **Apple Maps** and **Google Maps** open walking directions to the location.
- **Add to calendar** downloads the event as a `.ics` file for your own calendar app.
- **Copy link** copies the public invitation link.

### 6. Join an event as a guest

Other students open the event from Home and click **Join event**. A guest can click **Cancel my RSVP** later. When the event reaches its group size, it shows **Event full**, and no one else can join. The joined count updates on Home and on each person's calendar.

### 7. Calendar

The **Calendar** tab shows events you are hosting (blue, HOSTING) and events you have joined (coral, GOING).

- The week strip shows today in blue. A dot under a date means you have a plan that day.
- Use **‹** and **›** to change weeks, and **This week** to jump back.
- **Upcoming** shows today and the next two days. **Past** shows the three days before today.
- Tap a date to start the list from that day.
- Click a card to open the event.
