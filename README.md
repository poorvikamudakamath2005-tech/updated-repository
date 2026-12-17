# SkillBridge with real OTP emails

Uses the Brevo email API (HTTPS), which works on free hosting such as Render.
Settings (environment variables): BREVO_API_KEY, MAIL_FROM_EMAIL (a sender verified in Brevo), MAIL_FROM_NAME, OTP_SECRET.

Run locally: npm install, copy .env.example to .env and fill it in, npm start, open http://localhost:3000
Deploy: push this folder to GitHub, create a Render Web Service (build: npm install, start: npm start), add the same variables.
Check /health after deploy: it should show provider "brevo-api".

Limits: users, workshops and bookings are still stored per browser; pending OTPs are kept in server memory and reset on restart.
