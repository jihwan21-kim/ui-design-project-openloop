# OpenLoop

OpenLoop helps college students find company for everyday activities, like getting lunch, walking between classes, or studying at the library. A student posts a short plan, classmates nearby can join, and the plan closes once it ends. No group chat needed.

This app covers the main flow for a first-time user: set up a profile, create an invitation, and view or join a published event.

## Running the app

**On StackBlitz:** open the project link: https://stackblitz.com/edit/ui-design-project-openloop-xss7agq2-kjrcb3zr. The app starts on its own in the preview pane.

**Locally:**

```bash
npm install
npm run dev
```

Then open the local address shown in the terminal (usually `http://localhost:5173`).

## Navigation

The bar at the bottom of every page has three tabs:

- **Home:** the welcome section and public events
- **Calendar:** your calendar of created and joined events
- **Profile:** your profile settings

## Walkthrough for a first-time user

### 1. Home

When you open the app, Home shows a short intro to OpenLoop and a **Get started** checklist with three steps. The counter on the right ("0 of 3 done") updates as you finish each step.

1. **Set up your profile:** click **Start** to open Profile.
2. **Create your first invitation:** click **Create** to open the event creation page.
3. **Join a public event:** click **Browse** to scroll down to Public events near you.
   Under **Quick access**, you can go straight to Create invitation, My calendar, or Friends (people you've met at past meetups).

**Public events near you** lists open events from other students. Use the two menus to filter the list:

- **Activity:** All activities, Studying, Walk between classes, Lunch, Coffee, Library, Campus errands
- **Time:** Any time, Today, Tomorrow, This week
  The list updates as soon as you pick an option. Each event shows its title, date, time, place, and how many people have joined. Click **View** to open the event.

### 2. Set up your profile

On the **Profile** page:

1. Click the circle at the top to add a photo (optional). Click the pencil to replace or remove it later.
2. Enter your **Name** (required).
3. Write a short **About you** (optional).
4. Choose your **School** from the menu (required).
5. Pick a **Degree**: Bachelor, Master, or PhD.
6. Check **International student** and/or **Transfer student** if they apply.
7. Pick any **Activity interests**. You can select more than one. Click an interest again to deselect it.
8. Click **Save**.
   The Save button stays disabled until you enter a name and choose a school.

The **Public** switches next to Degree, Status, and Activity interests control whether other users can see each section. Turning a switch off hides that section from others but keeps what you entered.

### 3. Create an invitation

Open the event creation page from **Create** on Home, **Create invitation** under Quick access, or **Create event** on the Calendar page. Fill in:

- The activity and the purpose of the meetup
- Date and time
- Location
- Group size and who you'd like to meet
- A short description (optional)
  Then publish the event. It will appear in Public events near you and on your calendar.

### 4. View, edit, or cancel your event

After publishing, the Invitation page shows the event details. As the host, you can edit the event or cancel it. Changes show up right away on Home and Calendar.

### 5. Join an event as a guest

Other students open the event from **View** on Home and RSVP to join. A guest can cancel their RSVP later. When the event reaches its group size, no one else can join. The joined count (for example, "1 of 3 joined") updates on Home and on each person's calendar.

### 6. My calendar

The **Calendar** tab shows one week at a time.

- Use **‹** and **›** to move to the previous or next week, and **This week** to jump back to today.
- Click a day to see the events on that day.
- Switch between **Upcoming** and **Past** events.
- Click **Create event** to make a new invitation.
  If there's nothing scheduled, the page shows "No upcoming events this week."

### 7. Friends

The **Friends** page, opened from Quick access on Home, lists people you've met at past meetups.
