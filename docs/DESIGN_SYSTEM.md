# Design System — UnderGrads OS

## Brand Alignment (`undergradsmedia.com`)

UnderGrads OS translates UnderGrads Media's editorial creative-consulting identity into a crisp, high-density enterprise interface inspired by Linear, Attio, and Raycast.

### Color Tokens (`src/app/globals.css`) — Electric Cyan Palette

| Token | Light Mode | Dark Mode | Usage |
|---|---|---|---|
| `--background` | `#F8FDFF` | `#00121C` | Primary canvas |
| `--surface` | `#ffffff` | `#001F2E` | Elevated cards, tables, modals |
| `--sidebar` | `#F2FAFC` | `#001824` | Persistent navigation rail |
| `--muted` | `#EBF7FA` | `#002C40` | Table headers, hover states, badges |
| `--border` | `#D9ECF2` | `#003E5C` | Crisp 1px structural dividers |
| `--foreground` | `#001F2E` | `#E6FCFF` | Primary ink |
| `--primary` | `#007EA7` | `#00C2FF` | Electric Cyan primary accent (`#003E5C` / `#7BEFFF` hover) |

### Typography

- **UI & Data**: `Inter` (`--font-sans`)
- **Section & Page Titles**: `Sora` (`--font-display`)
- **Brand Wordmark / Login Editorial Accent**: `Fraunces` (`--font-serif`)
- **IDs, Codes & Timestamps**: `JetBrains Mono` (`--font-mono`)

### Brand Assets

The official UnderGrads Media monogram logo is installed at `public/brand/ug-monogram.png` and rendered in `BrandMark` (`src/components/shared/brand-mark.tsx`) and on the split-screen login page (`src/app/(auth)/login/page.tsx`).
