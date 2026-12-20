/**
 * Site settings. Edit these two values when you run your own copy.
 *
 * publicUrl: your own domain, such as "https://reviews.example.com". It is
 *   used in every copied link and in the page's share tags. Leave it empty
 *   and links use the address the app is served from.
 * salesEmail: the inbox for plan questions. Leave it empty and the app hides
 *   the contact buttons.
 *
 * This file has no browser code, so the build can read it too.
 */
export const SITE_SETTINGS = {
  publicUrl: "",
  salesEmail: "",
};

// VITE_PUBLIC_APP_URL belongs to one backend only. A copy of this project gets
// a new backend, so it never inherits that address. See src/lib/site.ts.
export const PINNED_BACKEND = "7hpe8hx3j1";
