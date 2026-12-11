# Local / On-Premise Deployment Guide

This guide explains how to deploy the SBAHC PMTS application on your company's local server so that it can be accessed by the ICT team on the local network.

## Prerequisites on the Server
1. **Node.js**: Install Node.js (version 18 or higher recommended).
2. **MySQL Server**: Install MySQL (version 8+). You can use a package like XAMPP or WAMP if you prefer a simple Windows setup.

## Step 1: Database Setup
1. Open your MySQL server (via phpMyAdmin or command line).
2. Create a brand new, empty database (e.g., `sbahc_pmts_local`).

## Step 2: Configure Environment Variables
1. Extract the project backup (`SBAHC_PMTS_Backup.zip`) onto your server.
2. Navigate to the `backend` folder.
3. Open the `.env` file (if it doesn't exist, copy `.env.example` and rename it to `.env`).
4. Update the database credentials to match your local MySQL server:
   ```env
   DB_HOST=127.0.0.1
   DB_USER=root
   DB_PASS=your_mysql_password
   DB_NAME=sbahc_pmts_local
   TOKEN_PEPPER=a_random_secure_string_here
   PORT=8080
   ```

## Step 3: Run Database Migrations & Seed Data
Open a terminal (Command Prompt or PowerShell) inside the `backend` folder and run:
```bash
# Install backend dependencies
npm install

# Run migrations to create tables
node migrate.js

# Seed required system data and create the default admin
node seed.js
node set-default-password.js
```

## Step 4: Configure Frontend API Target
Since the frontend needs to know where the backend API is running locally:
1. Open `frontend/src/api.js` in a text editor.
2. Change the `API_BASE` URL at the top of the file to point to your local server's IP address and the port you set in `.env` (e.g., 8080).
   ```javascript
   // Change from the hostinger URL to your local server IP:
   export const API_BASE = 'http://192.168.1.100:8080'; 
   ```
3. Open a terminal inside the `frontend` folder and run:
   ```bash
   npm install
   npm run build
   ```

## Step 5: Start the Local Server
I have created a special unified server script for you! It serves BOTH the backend API and the frontend UI from the same port.

In the `backend` folder, run:
```bash
node local-server.js
```

You will see a message like:
```text
===========================================
🚀 LOCAL SERVER RUNNING!
Access the app from any computer on the network:
http://<YOUR-SERVER-IP>:8080
===========================================
```

The ICT team can now access the app by typing that exact IP address and port into their web browsers from any computer on the company network!
