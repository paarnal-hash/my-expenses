# My Expenses: the app that lives on your phones

**Your data never leaves your phones.** The app stores everything on each Samsung. There are no accounts and no servers, and it doesn't connect to any bank or cloud service. It also has a built-in security rule that **blocks any connection to other sites**.

- **Add entries** by typing, by dictating with your keyboard's microphone, or with a photo of the receipt. Receipts are read **on the phone**.
- **Ana and Pete see the same data:** you pass each other a file with Quick Share, and the app merges everything.
- **Works without internet:** once installed, it works in airplane mode.

---

## Step 1: put the app on a free web page (one time, ~15 minutes, on your computer)

To install it on Android, the app has to be downloaded once from an `https://` address. We use **GitHub Pages** (free). That page **only delivers the program**: it never receives, sees or stores any of your data.

1. Create a free account at **https://github.com** (or sign in to one you already have).
2. At the top right, tap **+ → New repository**. Name: `my-expenses`. Leave it **Public** (the code is public; your data isn't there). Tap **Create repository**.
3. On the repository page, tap **uploading an existing file**.
4. Open the **`app`** folder in this package, **select everything inside it** (the contents, not the folder itself: `index.html`, `app.js`, `sw.js`, `tess`, `icons`, etc.) and drag it onto the page. Tap **Commit changes**.
   - Important: the `.nojekyll` file must be uploaded too. On Windows, if you can't see it, turn on **View → Show → Hidden items** in File Explorer.
5. Go to **Settings → Pages**. Under "Branch" choose **main** and the folder **/ (root)**, then tap **Save**.
6. Wait 1–2 minutes. Your app will be at: **https://YOUR-USERNAME.github.io/my-expenses/**

## Step 2: install it on each Samsung (2 minutes per phone)

1. On the phone, open **Chrome** and go to `https://YOUR-USERNAME.github.io/my-expenses/`
2. Tap the **⋮ menu → Add to Home screen → Install** (in Samsung Internet: **≡ menu → Add page to → Home screen**).
3. Open the app from its icon and tap **I'm Ana** or **I'm Pete**.
4. The first time, keep the internet on for a few seconds so the whole app gets saved. After that it works in airplane mode.

## Step 3: bring in your Simplifi data (on one phone only)

1. Get the Simplifi CSV onto Ana's phone (by email, Quick Share or Google Drive).
2. In the app: **Settings → Bring in my Simplifi data → Choose CSV file**. Review the categories and tap **Import**.
3. Then go to **Share → Send my data** and send it to Pete. Pete taps **Receive file**. Done: you both have everything.

## How the two phones stay the same

1. Ana: **Share → Send my data**, and choose Quick Share to Pete's phone.
2. Pete: **Share → Receive file**, and pick that file (it's in *Downloads* or *My Files*).
3. Pete does the same back to Ana.

You can both **add, edit and delete** any entry. When merging, the app compares each entry and keeps the **most recent version**. Anything one of you deleted is deleted on the other phone too, and nothing is duplicated. **Do this once a week**; the app reminds you if it's been longer. That file is also **your backup**, so keep a copy somewhere safe.

## Dictating with your voice

Tap **Speak**, then the **microphone on your Samsung keyboard**, and say for example *"Spent 50 dollars at Whole Foods yesterday"*. Tap **Done** and the app picks out the amount, store, date and category. It understands English and Spanish.

If you want the dictation itself to also happen on the phone: in **Phone Settings → General management → Samsung Keyboard → Voice input**, choose the offline mode if your model offers it. With Google's keyboard (Gboard), turn on **Faster voice typing / offline** and download your language.

## Good to know

- **Don't clear Chrome's "site data"** for this app, and don't uninstall it, without first doing **Send my data** to the other person or saving the file.
- **Receipts:** the app finds the store, the date and the TOTAL, and puts wine and spirits in their own category. Always check the total before saving.
- **To update the app** in the future, upload the new `app` folder to GitHub. The phones update on their own the next time they open it with internet on.
- The **`source`** folder has the source code in case you want to make changes. Running `npm install` and then `node build.mjs` creates the `dist` folder, which becomes the new `app` folder.
