# Redeployment Guide for SBAHC PMTS

This document serves as a record of the exact steps required to redeploy the SBAHC PMTS application from scratch on a new Hostinger Web App instance. 

## Phase 1: Hostinger Setup (User Actions)
When you are ready to set up the new app, please perform these steps on your Hostinger dashboard:

1. **Create the Web App**: Create a new web application in Hostinger.
2. **Connect to GitHub**: Link the new app to your existing GitHub repository: `your-username/your-repo`.
   - Set the deployment branch to `deploy` (Hostinger serves the root of the deploy branch which contains our compiled frontend).
3. **Create the Database**: Go to your Hostinger Databases section and create a new MySQL database.
4. **Gather Credentials**: Please copy the following 4 pieces of information and provide them to me (the AI) in our chat:
   - **Database Host** (e.g., `your-db-host.example.com` or `localhost`)
   - **Database Name** (e.g., `your_db_name`)
   - **Database Username**
   - **Database Password**

---

## Phase 2: Application Initialization (AI Actions)
Once you provide the credentials, I will execute the following steps to bring the app back online:

### 1. Update Environment Variables
I will update the `backend/.env` file with the new database credentials and ensure `TOKEN_PEPPER` is correctly set.

### 2. Run Database Migrations
I will run the migration script to instantly generate all the necessary tables, columns, and relations.
```bash
node backend/migrate.js
```

### 3. Seed Default Data & Admin User
I will run the seeding scripts to populate essential system data (departments, roles, basic settings) and set up the default admin account.
```bash
node backend/seed.js
node backend/set-default-password.js
```

*(Optional)* If you want dummy data for testing (like sample tasks/projects), I can also run `node backend/seed-data.js`.

### 4. Rebuild and Push the Frontend (If necessary)
If the frontend needs to be explicitly pushed to trigger the new Hostinger deployment, I will run our safe deployment process:
```bash
npm run build --prefix frontend
# The built files in frontend/dist will then be copied to the root of the "deploy" branch and pushed to GitHub.
```

## Summary
You don't need to worry about any of the code or terminal commands. Simply let me know when your Hostinger app and database are ready, provide the database credentials, and I will execute Phase 2 for you!
