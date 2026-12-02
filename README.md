# ABK Content Hub — public login shell

This repository contains only the public sign-in interface. Business content, the private application template, user credentials, and the local database are not stored here.

The Supabase publishable key in app.js is public by design. Access to Hub content requires both a valid user session and an enabled membership checked by the server on every request.

Deployment: GitHub Pages, root of main branch. Do not add private exports, hub.html, seed.json, .env, databases, or service-role keys to this repository.
