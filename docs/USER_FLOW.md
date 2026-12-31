# MyGallery — User Flow

**Version:** 0.1
**Status:** Draft

---

## 1. Main Visitor Flow

```text
User opens website
        │
        ▼
Homepage
        │
        ├── Random Hero Photo
        ├── Horizontal Photo Stream
        └── Explore Archive
        │
        ▼
Timeline Archive
        │
        ├── 2026
        │    ├── August
        │    ├── July
        │    └── June
        │
        ├── 2025
        └── 2024
        │
        ▼
Select Photo
        │
        ▼
Lightbox
        │
        ├── Previous
        ├── Next
        ├── View Metadata
        └── Close
             │
             ▼
Return to previous Archive position
```

---

## 2. Homepage Flow

```text
Website Load
      │
      ▼
Select random Featured Photo
      │
      ▼
Display Hero
      │
      ▼
User Scroll
      │
      ▼
Selected Frames
      │
      ├── Horizontal Scroll
      ├── Drag
      └── Click Photo
             │
             ▼
          Lightbox
```

**继续向下：**

```text
Selected Frames
      │
      ▼
Timeline Archive
```

---

## 3. Archive Flow

```text
ARCHIVE
   │
   ▼
Newest Year
2026
   │
   ├── AUGUST
   │    ├── Photo
   │    ├── Photo
   │    └── Photo
   │
   ├── JULY
   └── JUNE
   │
   ▼
2025
   │
   ▼
2024
```

**默认排序：** `Newest → Oldest`

- 年份：`2026 → 2025 → 2024`
- 月份：`December → January`

---

## 4. Timeline Navigation

未来增强功能：

```text
2026
2025
2024
2023
```

点击年份后平滑滚动至对应位置。

> 该功能不是第一版必须功能。

---

## 5. Photo Hover Flow

```text
Cursor enters Photo
        │
        ▼
Photo slightly scales
        │
        ├── Title appears
        └── Location appears
        │
        ▼
Click
        │
        ▼
Open Lightbox
```

---

## 6. Lightbox Flow

```text
Open Photo
     │
     ▼
Large Image
     │
     ├── Title
     ├── Location
     ├── Date
     ├── Previous
     ├── Next
     └── Close
```

**Desktop：**

- Left Arrow
- Right Arrow
- ESC

**Mobile：**

- Swipe Left
- Swipe Right
- Tap Close

---

## 7. About Flow

```text
Homepage
   │
   ▼
ABOUT
   │
   ├── Short Biography
   ├── Photography Statement
   ├── Location
   └── Social / Contact
```

用户可以随时返回：

- INDEX
- ARCHIVE

---

## 8. Navigation

```text
TOM RICK

INDEX
ARCHIVE
ABOUT
```

| 导航项 | 行为 |
|--------|------|
| INDEX | 回到首页顶部 |
| ARCHIVE | 进入 / 滚动到摄影时间档案 |
| ABOUT | 进入个人简介 |

---

## 9. Mobile Flow

信息结构保持一致：

```text
Hero
 ↓
Selected Frames
 ↓
Archive
 ↓
Photo Viewer
 ↓
About
```

**区别：**

| 平台 | 布局 |
|------|------|
| Desktop | Floating Editorial Layout |
| Mobile | Vertical Editorial Layout |

---

## 10. Future Admin Flow

未来私有后台：

```text
Private Admin URL
       │
       ▼
Authentication
       │
       ▼
Dashboard
       │
       ├── Upload Photo
       ├── Edit Photo
       ├── Delete Photo
       ├── Featured
       └── Visibility
```

**Upload Flow：**

```text
Select Photo
      │
      ▼
Upload
      │
      ▼
Read Metadata
      │
      ▼
Edit Metadata
      │
      ▼
Publish
      │
      ▼
Photo automatically appears
in the correct Timeline position
```

---

## 11. Core User Experience

最终访问体验尽可能保持为：

```text
Open
 ↓
Look
 ↓
Scroll
 ↓
Discover
 ↓
Open Photo
 ↓
Continue
```

- 用户不需要学习网站怎么使用
- UI 应该尽可能退到背景
- 照片始终是交互中心

## 12. V1.2 Daily Soundtrack

Public visitors receive a personal enabled recording for their local calendar day. Refreshes retain the same personal choice; up to two prior daily choices are stored locally and excluded when enough enabled tracks exist. This uses no account or identity data. A date-scoped admin soundtrack takes priority for playback without overwriting the personal choice. Restore random removes that day's global override.

The small player is shared across public page navigation. Visitors can expand it, play or pause, and collapse it while playback continues. Browser autoplay restrictions are respected. Empty libraries and playback errors leave photo browsing available. Playback loops with an audio-volume fade at the beginning and end of each pass.

An authenticated administrator manages recordings in Music library: upload MP3/WAV files up to 20 MiB with an authorization attestation, preview before or during editing, edit title/artist and enabled state, and delete tracks. Admin requests retain the existing session and CSRF protections. PostgreSQL persistence is implemented but still requires validation against a real database.

### V1.2.1 iPhone Safari

In a regular iPhone Safari tab, vertical page scrolling fades the collapsed player out over 200ms and disables pointer input. Inertial scrolling keeps it hidden. After 350ms without movement, the player checks that the viewport is stable and opacity is zero before switching to the lower position for the compact portrait toolbar or the higher position for the expanded toolbar. It then fades in over 450ms. Both fades use ease-out. Scrolling again during fade-in reverses from the current opacity.

Horizontal photo swipes alone do not trigger hiding. The expanded player stays available. The 320ms width transition and continuous audio playback are preserved. Reduced motion skips transitions. Standalone mode, iPhone Chrome, iPad and desktop retain their existing behavior.

## V1.3 Collections

Home → Collections → exhibition opens a curated set. The existing Lightbox navigates only the public members of that set. Back restores the previous browsing position. The shared soundtrack remains mounted during in-app navigation.

In Admin, choose **Collections → New collection**, enter a name and optionally add a description. **Create & publish** lists the exhibition immediately, even when empty. **Save draft** keeps it private. To publish later, edit the draft, check **Published** and save. The site generates a unique address and retains it when the exhibition is renamed. Edit to change the order or cover.

Open an existing photo, check or uncheck the desired collections and save once. Uploads use the same optional checkboxes. **Select** enables batch mode. Choose photos and use **Organize / edit** to change memberships or review a batch metadata change. Filters, storage and camera details are collapsed by default. Changing a filter clears selection. Removing a member or deleting an exhibition keeps the original. Use only manually reviewed black-and-white photographs for Monochrome. See the [acceptance checklist](V1.3.md).
