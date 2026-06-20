# BigQuery Release Notes Explorer & Tweet Poster

A modern, high-performance web application built with **Python Flask** and **Vanilla HTML/CSS/JS** to fetch, search, filter, and tweet BigQuery release notes.

## 🚀 Key Features

*   **Real-time RSS Fetcher**: Downloads and parses the official Google Cloud BigQuery Release Notes Atom Feed (`https://docs.cloud.google.com/feeds/bigquery-release-notes.xml`).
*   **Aesthetic Dark Theme**: Sleek dark mode design leveraging glassmorphism, custom scrollbars, typography (Outfit & Inter), and micro-animations.
*   **Granular Update Parsing**: Automatically parses HTML sections within each day's entry into separate, selectable update blocks.
*   **Search & Category Filters**: Search updates in real-time or filter by update type (e.g., *Features*, *Changes*, *Deprecations*, *Security*, *Notices*).
*   **Multi-Select Tweeter**: Check multiple updates and click the floating tweet action button to concatenate them.
*   **Text Highlight to Tweet**: Highlight any text within the release notes with your mouse cursor, and a floating bubble will instantly appear, allowing you to tweet the highlighted text.
*   **Interactive Tweet Composer Modal**:
    *   Previews your tweet draft in a social media card structure.
    *   Live character counter (up to 280 limit) with an SVG circular progress ring.
    *   Changes color indicators (yellow/red) and blocks posting when over the character limit.
    *   Multiple draft templates: *Summary*, *Exciting*, and *Simple Link*.
    *   Opens standard Twitter Web Intent layout for easy editing and sharing.
*   **Interactive Refresh & Spinner**: Quick-fetch refresh button with loading state spinner.
*   **Robust Test Suite**: Unit and integration testing verify feed parser and API connectivity.

---

## 🛠️ Project Structure

```
bq-releases-notes/
├── app.py                   # Main Flask Application & Feed Parser API
├── templates/
│   └── index.html           # Main SPA Layout
├── static/
│   ├── css/
│   │   └── style.css        # Premium styles, animations, responsive design
│   └── js/
│       └── main.js          # DOM manipulation, parser, composer, highlight logic
├── test_app.py              # Test script checking RSS and Flask endpoints
├── venv/                    # Python virtual environment (auto-created)
└── README.md                # Project documentation
```

---

## 💻 How to Run the Project

Follow these steps to run the application locally on Windows.

### 1. Start the Flask Server
Run the Flask application using the created virtual environment:
```powershell
# Open terminal in workspace root and run:
venv\Scripts\python app.py
```

### 2. View the App in your Browser
By default, the server runs on `http://127.0.0.1:5000/`. Open this link in your web browser.

### 3. Run Backend Tests
To verify the feed parsing functionality and endpoint status:
```powershell
venv\Scripts\python test_app.py
```

---

## 📝 Sharing/Tweet Workflow Details

1.  **Tweet Individual Bullet**: Hover over any update item. A Tweet icon will appear on the right side. Clicking it opens the Composer with templates pre-filled.
2.  **Tweet Multi-Select**: Click the checkboxes on the left of any updates. A floating action header will slide in at the top indicating the number of selected items. Click **Tweet Selection** to open the composer with the list of bullets compiled.
3.  **Tweet Highlighted Text**: Drag and select text inside any update details. A white **Tweet Selection** bubble will float above your mouse cursor. Click it to launch the Composer pre-filled with the exact text selection.
