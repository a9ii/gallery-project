<p align="center">
  <img src="./frontend/public/mark.svg" width="56" height="56" alt="">
</p>

<h1 align="center">Gallery</h1>

<p align="center">
  <strong>An Arabic-first photo gallery that turns folders into albums.</strong><br>
  Keep your originals on cPanel. Serve the interface from Cloudflare Pages.
</p>

<p align="center">
  <a href="https://img.a9ii.com/"><strong>Open live gallery ↗</strong></a>
  &nbsp; · &nbsp; <a href="#preview">Preview</a>
  &nbsp; · &nbsp; <a href="#quick-start">Quick start</a>
  &nbsp; · &nbsp; <a href="#deployment">Deployment</a>
  &nbsp; · &nbsp; <a href="./API.md">API reference</a>
</p>

<a href="./previews/1440.png">
  <img src="./previews/1440.png" width="100%" alt="Dark Arabic gallery homepage with a mountain lake cover and four landscape albums">
</a>

<p align="center">
  <sub>Arabic RTL &nbsp; / &nbsp; React + TypeScript &nbsp; / &nbsp; PHP 8.2+ &nbsp; / &nbsp; MIT</sub>
</p>

## From folder to gallery

Create a folder in `albums/`, add photographs, and open the gallery. The PHP API discovers the collection and generates thumbnails on demand. You can publish the next album from cPanel File Manager without rebuilding the frontend or maintaining a database.

| Experience | How it works |
| --- | --- |
| **Browse** | Switch between justified rows, masonry columns, and a uniform grid. Adjust density and keep your preferences across visits. |
| **Find** | Search Arabic and English filenames across the entire album, including photos outside the current page. Sort by name, modification time, or file size. |
| **Inspect** | Open a lightweight preview, then zoom to load the original. Pan, pinch, or enter fullscreen to examine details. |
| **Share** | Copy a direct link to an album or a single photo. Open it on another device and land on the same image. |

## Preview

<table>
  <tr>
    <td width="50%"><a href="./previews/album.png"><img src="./previews/album.png" width="100%" alt="Justified rows of landscape photographs in dark mode"></a></td>
    <td width="50%"><a href="./previews/light.png"><img src="./previews/light.png" width="100%" alt="Light theme with photographs arranged in masonry columns"></a></td>
  </tr>
  <tr>
    <td align="center"><sub>Justified rows · Dark</sub></td>
    <td align="center"><sub>Masonry · Light</sub></td>
  </tr>
</table>

<p align="center">
  <a href="./previews/390.png"><img src="./previews/390.png" width="30%" alt="Featured album and mobile album grid"></a>
  &nbsp;
  <a href="./previews/mobile-album.png"><img src="./previews/mobile-album.png" width="30%" alt="Album toolbar and responsive photo rows on a phone"></a>
  &nbsp;
  <a href="./previews/mobile-photo.png"><img src="./previews/mobile-photo.png" width="30%" alt="Mobile photo viewer with floating controls"></a>
</p>

<details>
<summary><strong>Desktop viewer and keyboard shortcuts</strong></summary>

![Fullscreen mountain photograph with a floating toolbar](./previews/viewer.png)

| Key | Action |
| --- | --- |
| <kbd>Ctrl</kbd> + <kbd>K</kbd> or <kbd>⌘</kbd> + <kbd>K</kbd> | Focus search while browsing |
| <kbd>←</kbd> / <kbd>→</kbd> | Next / previous photo in right-to-left order |
| <kbd>Z</kbd> | Toggle zoom |
| <kbd>F</kbd> | Toggle fullscreen where supported |
| <kbd>Space</kbd> | Play or pause the slideshow |
| <kbd>Esc</kbd> | Close the viewer |

</details>

## Quick start

Install **Node.js 24** with npm and **PHP 8.2+** with GD and mbstring. Enable EXIF for JPEG orientation. Imagick is optional.

### 1. Add your first album

```bash
git clone https://github.com/a9ii/gallery-project.git
cd gallery-project
mkdir -p backend/albums/Coast
```

Copy at least one JPEG, PNG, WebP, AVIF, or GIF into `backend/albums/Coast/`. Empty folders stay hidden. Add a file named `cover.png` to choose the cover, or let Gallery use the first valid image. The cover also appears in the album.

### 2. Start the API

In [backend/api.php](./backend/api.php), edit the two existing constants for local development.

```php
const API_URL = 'http://127.0.0.1:8080/api.php';
const DEVELOPMENT = true;
```

Run this from the repository root and leave the terminal open.

```bash
php -S 127.0.0.1:8080 -t backend
```

Check [API health](http://127.0.0.1:8080/api.php?action=health) for `"status":"ok"`, then open the [album list](http://127.0.0.1:8080/api.php?action=albums) to confirm that your folder was discovered.

### 3. Start the frontend

In a second terminal, open the repository root and run the following commands.

```bash
cd frontend
npm ci
cp .env.example .env.local
```

Set these two values in `frontend/.env.local`. The other settings can keep their defaults.

```dotenv
VITE_API_BASE_URL=http://127.0.0.1:8080/api.php
VITE_SITE_URL=http://localhost:5173
```

Run `npm run dev` and open **[localhost:5173](http://localhost:5173)**. The development server is for local testing only. PHP’s built-in server does not enforce Apache’s `.htaccess` rules.

## Deployment

The [frontend](./frontend/) builds to static files. The [backend](./backend/) runs independently on a PHP host. Only the frontend build output goes to Cloudflare Pages.

### cPanel

Upload the contents of `backend/` to your PHP host, including hidden protection files. Give PHP read access to the albums and write access to the cache. Adjust the existing constants in `api.php` to match your domains.

```php
const API_URL = 'https://media.example.com/api.php';
const ORIGINS = ['https://photos.example.com', 'https://your-project.pages.dev'];
const DEVELOPMENT = false;
```

Each allowed origin includes the scheme and hostname, with no path or trailing slash. Verify that direct web access to `albums/` and `cache/` is blocked. If the host ignores `.htaccess`, move both directories outside the web root and update `ALBUMS` and `CACHE`.

### Cloudflare Pages

Connect the GitHub repository to Pages and use these settings when building from the repository root.

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Framework preset | React (Vite) |
| Root directory | `frontend` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| `NODE_VERSION` | `24` |
| `VITE_API_BASE_URL` | `https://media.example.com/api.php` |
| `VITE_SITE_URL` | `https://photos.example.com` |

Replace both example domains before deploying. The [environment template](./frontend/.env.example) also controls the gallery name, initial theme, layout, page sizes, downloads, and slideshow. Rebuild after changing build variables.

> [!TIP]
> **Albums load but images are missing?** Check a returned `thumbnailUrl` in the album list. PHP generates every media URL from `API_URL`. In production, use the same HTTPS endpoint for `API_URL` and `VITE_API_BASE_URL` so browsers can load responsive images securely.

> [!IMPORTANT]
> **Gallery is public and read-only.** Anyone with a valid image URL can retrieve the original, which may contain location metadata. CORS controls browser access to responses. Hiding the download button does not restrict access to files. Keep private albums and credentials out of Git, and never put secrets in `VITE_*` variables.

## Publishing notes

- **New photos** appear after the metadata cache refreshes. The default server interval is 60 seconds. Refresh the gallery after that interval.
- **Shared links** depend on folder and file names. Renaming either changes the corresponding identifier.
- **Large files** are subject to the default limits of 50 MiB and 48 megapixels. Available codecs and PHP memory also affect thumbnail generation.

## Development

Run `npm run lint` and `npm run build` from `frontend/` to check the code and create a production build. Use `npm run preview` to inspect it locally. For API access on the preview server, allow its exact origin in your local PHP configuration.

The [test suite](./tests/) includes API, image format, browser, and environment checks. The following guides are written in Arabic.

| Guide | Contents |
| --- | --- |
| [Deployment](./DEPLOYMENT.md) | Hosting, cache maintenance, and troubleshooting |
| [API reference](./API.md) | Endpoints, identifiers, pagination, and error responses |
| [Design system](./DESIGN-SYSTEM.md) | Typography, visual tokens, interaction patterns, and component sources |
| [Test report](./TESTING.md) | Browser coverage, Lighthouse measurements, and verification limits |

---

[MIT License](./LICENSE) · [a9ii](https://github.com/a9ii) · [Preview photography sources](./previews/sources.txt)
