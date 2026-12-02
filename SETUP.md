# Southline app: setup in 4 steps

About 15 minutes in total. Everything is on free plans.

## 1. Supabase (shared data, photos and logins)

1. Go to [supabase.com](https://supabase.com), sign up, and click **New project**.
   - Name: `Southline`
   - Database password: click **Generate**, and save it in your password manager. (You won't need it day to day.)
   - Region: **West EU (Ireland)** or **Central EU (Frankfurt)**.
2. When the project is ready, open **SQL Editor** in the left menu, click **New query**, paste everything from `supabase/setup.sql`, and press **Run**. It should say "Success. No rows returned".
3. Open **Authentication**, then **Sign In / Providers**, and switch **off** "Allow new users to sign up". Save. Now nobody else can create an account.
4. Open **Authentication**, then **Users**, then **Add user**, then **Create new user**. Enter an email and a password and tick **Auto Confirm User**. Do this three times: for you, Emma and Yannick. Send Emma and Yannick their passwords privately. They can change them later with "Forgot password?" in the app.
5. Open **Project Settings**, then **API Keys** (or **Data API**). Copy the **Project URL** and the **anon public** key, and paste both into the thread. Both are safe to share: they only work with a valid login.

## 2. GitHub

Already connected. I put the code in a private repository in your account and push every update there.

## 3. Vercel (the link you install from)

1. Go to [vercel.com](https://vercel.com) and sign up with **Continue with GitHub**.
2. Click **Add New**, then **Project**, and **Import** the `southline-deal-calculator` repository.
3. Change nothing and click **Deploy**. After about a minute you get a link like `southline-deal-calculator.vercel.app`. Paste it into the thread.
4. Back in Supabase, open **Authentication**, then **URL Configuration**, and set **Site URL** to that link. This makes the password reset emails open the app.

## 4. Install on your phone

- **iPhone:** open the link in **Safari**, tap **Share**, then **Add to Home Screen**, then **Add**.
- **Android:** open the link in **Chrome** and tap **Install app** (or menu ⋮, then **Install app**).
- **Computer:** open the link in Chrome or Edge and click the install icon in the address bar, or the **Install app** button in the app.

Sign in once on each device. The app then opens full screen from its own icon, without the browser bar, and changes show up on all three phones straight away.

## 5. Reminders and phone calendars (one time)

Open Supabase, then **SQL Editor**, then **New query**. Paste everything from `supabase/setup-reminders.sql` and press **Run**. This turns on:
- the **iPhone / Mac, Google and Outlook** buttons in the Team calendar, which add the shared calendar to your own calendar app, and
- **push reminders**: tap **Turn on reminders** in the Team calendar on each phone (iPhone: open the app from its Home Screen icon first).

## 6. Keep every saved change (one time)

Open Supabase, then **SQL Editor**, then **New query**. Paste everything from `supabase/protect-data.sql` and press **Run**. From then on the database keeps the previous version of every project, portfolio and calendar entry whenever one is changed or deleted, in the `docs_history` table, so nothing saved can be lost. It also puts back any portfolio that projects still belong to but that is missing, and ends with a list of every portfolio and how many projects it holds.

The app itself never removes saved data on an update. Deleting a portfolio only marks it as deleted, and a deleted project is copied to the trash first, so both can be brought back.
