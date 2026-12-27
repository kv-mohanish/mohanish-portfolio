# Mohanish K V — Portfolio in Motion

An interactive portfolio featuring AI engineering, technical training, selected projects, and clearly labelled future concepts. Built with semantic HTML, CSS and vanilla JavaScript using Canvas animation. No build tools, backend, external services or credentials are needed.

## Run locally

```sh
python -m http.server 8000 --directory public
```

Visit http://localhost:8000. The animated experience includes a pause/resume control and respects the system's reduced-motion preference.

## Checks

```sh
python -m unittest discover -s tests
node --check public/motion.js
```

## Deploy with Vercel

1. Create an empty GitHub repository and add the source files in this folder.
2. In Vercel, import that GitHub repository as a new project.
3. Choose the **Other** framework preset, leave Build Command empty, and use the preconfigured `public` output directory.
4. Deploy. No environment variables or database setup are required.

The site was exported from the existing portfolio's published revision 2. All artwork is generated locally in Canvas/CSS; no Site platform identity, account data or credentials are part of this repository.
