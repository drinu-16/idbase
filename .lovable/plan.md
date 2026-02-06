

# BloodTrack — Patient Blood Results Tracker

## Overview
A dark-mode medical dashboard for a small clinical team (2-5 users) to track patient blood results, take notes, attach photos, and manage tasks with priority and assignment.

---

## 1. Authentication & Team Access
- Email/password login for each team member
- Simple team setup — all members can view and manage all patients and tasks

## 2. Patient List (Main Screen)
- Clean, dark-themed dashboard showing all patients in a searchable, sortable list
- Each patient row shows name, key info, and a quick summary of latest blood results
- Click a patient to open their detailed view
- Button to add new patients manually

## 3. Patient Detail View
A tabbed or sectioned view for each patient with:

### Blood Test Results
- List of all tracked blood markers (e.g., Hemoglobin, WBC, Glucose)
- Each marker shows: **first result → latest result** with a directional arrow (↑ ↓ →) and color coding (green/red/neutral)
- Expandable to see full history of each marker over time
- Results auto-imported from a linked Google Sheets spreadsheet

### Notes
- Rich text notes attached to the patient
- Ability to attach photos within notes
- Timestamped and attributed to the clinician who wrote them

### Photos
- Photo gallery per patient (and per blood test / per note)
- Upload photos directly from the app

## 4. Google Sheets Integration
- Link a Google Sheets URL per patient (or one master sheet)
- Periodic sync pulls new blood test results automatically
- Clear mapping: columns = blood markers, rows = dates/results
- Visual indicator showing last sync time and status

## 5. Task Management
- **Patient-linked tasks**: Tasks tied to a specific patient (e.g., "Follow up on high WBC")
- **General tasks**: Team-wide tasks not tied to any patient
- Each task has:
  - Priority level (High / Medium / Low) with color indicators
  - Assigned team member
  - Due date
  - Status (To Do / In Progress / Done)
- Task list view with filters by priority, assignee, and patient

## 6. Design & Feel
- **Dark mode medical theme** — dark background with high-contrast text and data
- Clean cards, subtle borders, and accent colors for status indicators
- Responsive layout for desktop use (primary) with basic mobile support

## Tech Stack
- **Frontend**: React + Tailwind CSS (dark theme)
- **Backend**: Lovable Cloud (Supabase) for database, auth, storage, and edge functions
- **Google Sheets sync**: Edge function that fetches data from a shared Google Sheet on a schedule

