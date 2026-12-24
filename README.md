# Ali Ahmed Khoso: portfolio

My portfolio website, live at [aliahmedkhoso.dev](https://aliahmedkhoso.dev). It shows my AI automation, voice agent, CRM and full-stack projects, and it is built with plain HTML, CSS and JavaScript.

## Demo

[![Home screen of the portfolio](screenshots/01-home.jpg)](https://aliahmedkhoso.dev)

Click the picture to open the live site.

## Screenshots

| | |
| --- | --- |
| ![Small jobs that fill the day, shown as chat bubbles](screenshots/02-busywork.jpg) | ![Dashboard with my status and newest projects](screenshots/03-dashboard.jpg) |
| ![Service cards](screenshots/04-services.jpg) | ![Projects sorted by type](screenshots/05-projects.jpg) |
| ![A project window with its demo video, pictures and tools](screenshots/06-project-window.jpg) | ![My journey, year by year](screenshots/07-journey.jpg) |
| ![Contact form with the time in Islamabad](screenshots/08-contact.jpg) | |

On a phone:

<img src="screenshots/09-mobile-home.jpg" width="260" alt="Home screen on a phone"> <img src="screenshots/10-mobile-projects.jpg" width="260" alt="Projects on a phone">

## How to run it

You need [Node.js](https://nodejs.org) 18 or newer. There are no packages to install.

```bash
git clone https://github.com/Ali-Khoso/portfolio.git
cd portfolio
node scripts/preview.mjs
```

Open the address it prints. In VS Code you can press F5 instead.

## How to change it

| To change | Edit |
| --- | --- |
| Text, work history, certificates and questions | `index.html` |
| A project's title, summary and key points | `data/project-details.json` |
| The tools listed on a project | `data/project-stack.json` |
| The group a project is in | `data/project-categories.json` |
| A project's demo video | `data/project-videos.json`, with the files in `videos/` |
| LinkedIn posts | `data/linkedin-posts.json`, or the automatic sync in [LINKEDIN_SETUP.md](LINKEDIN_SETUP.md) |

New public repositories appear on the site by themselves. The page reads them from GitHub, and shows the saved list in `data/github-snapshot.json` when GitHub can't be reached.

Each section's animation has its own file in `js/scenes/`. Shared code is in `js/core/` and the styles are in `css/`.

## Where the pictures are

| Folder | What is in it |
| --- | --- |
| `screenshots/` | Screenshots of the running site, used on this page |
| `public/icons/` | The site icon |
| `public/images/` | The picture shown when someone shares the site |
| `videos/` | The demo video and cover picture of each project |
