# Vijara free cloud deployment guide

Prepared 29 December 2026.

**Contents**

1. [Where to host](#1-where-to-host)
2. [Before you start](#2-before-you-start)
3. [Deploy step by step](#3-deploy-step-by-step)
4. [Public website](#4-public-website-view-site)
5. [Admin site](#5-admin-site)
6. [Updates, backups and problems](#6-updates-backups-and-problems)

---

## 1. Where to host

Use one **Oracle Cloud Always Free** virtual server. It runs the public website, admin screens, backend, database and uploaded files together. The address is a free [DuckDNS](https://www.duckdns.org/) name with HTTPS.

| Option | Fit for this application |
| --- | --- |
| **Oracle Cloud Always Free (recommended)** | A real server with a permanent disk. [Free limits](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm): 2 Arm OCPUs and 12 GB memory, 200 GB storage, 10 TB outbound data a month. |
| Render free | [Uploaded files are lost](https://render.com/docs/free) on restart, the free database expires after 30 days, and the service sleeps after 15 idle minutes. [Gmail sending is blocked](https://render.com/changelog/free-web-services-will-no-longer-allow-outbound-traffic-to-smtp-ports). |

Limits of the free server:

- Oracle may reclaim an idle server: under 20% processor, network and memory use over 7 days. A small website can fall under this, so keep backups off the server.
- Free capacity is sometimes unavailable ("out of host capacity"). Try again later.
- The server must be in the home region you choose at sign-up. Choose an Indian region.
- Free allowances can change. Check the limits page before you sign up.

## 2. Before you start

- [ ] A working local copy: website, admin sign-in and enquiry email all tested
- [ ] An email address and a bank card for the cloud account sign-up
- [ ] A Gmail App Password for enquiry alerts
- [ ] New, strong admin and staff passwords, different from your local ones
- [ ] Correct website content: project descriptions, contact details, WhatsApp link, photos

| Part | On your computer | On the server |
| --- | --- | --- |
| Website and admin screens | `frontend` | `/var/www/vijara` |
| Java backend | `backend` | `/opt/vijara` |
| Private settings | `backend/config/application.properties` | `/opt/vijara/config/application.properties` |
| Photos and brochures | `backend/uploads` | `/opt/vijara/uploads` |
| Database | PostgreSQL 17 | PostgreSQL 17 |

## 3. Deploy step by step

Replace `SERVER_IP` with your server's address, `yourname` with your DuckDNS name and `C:\path\key.key` with your downloaded key file.

> **Fix one security gap first.** Any customer with a portal login can currently read the full customer list. In `SecurityConfig.java`, change `.requestMatchers("/api/**").authenticated()` to `.requestMatchers("/api/**").hasAnyRole("ADMIN", "STAFF")`, then test the admin, staff and customer logins.

### Step 1: Create the server

1. Sign up at [cloud.oracle.com](https://cloud.oracle.com) and choose your home region.
2. Create a compute instance: image **Ubuntu 24.04**, shape **VM.Standard.A1.Flex**, 1 OCPU and 6 GB, marked Always Free.
3. Download the SSH private key and note the public IP address.
4. In the instance's network **Security List**, add incoming rules for TCP ports 80 and 443 from `0.0.0.0/0`.
5. At [duckdns.org](https://www.duckdns.org/), create a name and point it to the server's IP.

### Step 2: Prepare files on your Windows computer

Stop the local backend, then run in PowerShell from the project folder:

```powershell
cd backend
mvn clean package -DskipTests
cd ..\frontend
npm run build
cd ..
& "C:\Program Files\PostgreSQL\17\bin\pg_dump.exe" -h localhost -U postgres -Fc -f vijara.dump Jaggu_Real_Est
scp -i C:\path\key.key backend\target\real-estate-management-1.0.0.jar vijara.dump ubuntu@SERVER_IP:~
scp -i C:\path\key.key -r backend\uploads frontend\dist ubuntu@SERVER_IP:~
```

`vijara.dump` contains your customer data. Delete it from your computer and the server after step 4.

### Step 3: Install software on the server

```bash
ssh -i C:\path\key.key ubuntu@SERVER_IP
# the remaining commands run on the server
sudo apt update && sudo apt upgrade -y
sudo apt install -y openjdk-17-jre-headless nginx postgresql-common certbot python3-certbot-nginx
sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh
sudo apt install -y postgresql-17
sudo iptables -I INPUT -p tcp -m multiport --dports 80,443 -j ACCEPT
sudo netfilter-persistent save
```

### Step 4: Load the database and files

```bash
sudo -u postgres createuser -P vijara        # type a strong database password
sudo -u postgres createdb -O vijara vijara
pg_restore -h localhost -U vijara -d vijara --no-owner ~/vijara.dump

sudo useradd --system --no-create-home vijara
sudo mkdir -p /opt/vijara/config /var/www/vijara
sudo cp ~/real-estate-management-1.0.0.jar /opt/vijara/app.jar
sudo cp -r ~/uploads /opt/vijara/
sudo cp -r ~/dist/. /var/www/vijara/
sudo chown -R vijara:vijara /opt/vijara
```

### Step 5: Add the private settings

Run `sudo nano /opt/vijara/config/application.properties` and enter:

```properties
server.address=127.0.0.1
spring.jpa.show-sql=false
spring.datasource.url=jdbc:postgresql://localhost:5432/vijara
spring.datasource.username=vijara
spring.datasource.password=DATABASE_PASSWORD
app.admin.password=NEW_ADMIN_PASSWORD
app.staff.password=NEW_STAFF_PASSWORD
app.cors.allowed-origins=https://yourname.duckdns.org
spring.mail.host=smtp.gmail.com
spring.mail.port=587
spring.mail.username=YOUR_GMAIL
spring.mail.password=GMAIL_APP_PASSWORD
spring.mail.from=YOUR_GMAIL
app.enquiry.notify-email=ALERT_EMAIL
```

Then protect it:

```bash
sudo chown vijara:vijara /opt/vijara/config/application.properties
sudo chmod 600 /opt/vijara/config/application.properties
```

### Step 6: Run the backend as a service

Run `sudo nano /etc/systemd/system/vijara.service`:

```ini
[Unit]
Description=Vijara backend
After=network.target postgresql.service

[Service]
User=vijara
WorkingDirectory=/opt/vijara
ExecStart=/usr/bin/java -Xmx1g -jar /opt/vijara/app.jar
Restart=always

[Install]
WantedBy=multi-user.target
```

Start it and check the log for **Started RealEstateApplication**:

```bash
sudo systemctl daemon-reload && sudo systemctl enable --now vijara
sudo journalctl -u vijara -n 50
```

### Step 7: Set up the web server and HTTPS

Run `sudo nano /etc/nginx/sites-available/vijara`:

```nginx
server {
    listen 80;
    server_name yourname.duckdns.org;
    root /var/www/vijara;
    client_max_body_size 11M;

    location = / { return 302 /l/vijara; }
    location /api/ {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
    location / { try_files $uri /index.html; }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/vijara /etc/nginx/sites-enabled/
sudo rm /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d yourname.duckdns.org
```

## 4. Public website (view site)

Visitors open `https://yourname.duckdns.org`, which shows the public website at `/l/vijara`.

- [ ] Home page, Projects page and each project page load with photos
- [ ] Refreshing a project page shows the same page
- [ ] Menu and footer links reach their sections, including Core Team
- [ ] A test enquiry and a test site visit show "Thank you"
- [ ] The alert email arrives
- [ ] The WhatsApp and Call buttons reach your number
- [ ] Everything works on a phone using mobile data

## 5. Admin site

Staff open `https://yourname.duckdns.org/admin` and sign in as `admin` or `staff` with the passwords from the server's settings file.

No separate deployment is needed: the admin screens are part of the same website files and backend.

1. Sign in as `admin`.
2. On **Dashboard**, open **Edit name**, then **Public website details**. Set **Website URL** to the new address and check phone, email and **WhatsApp URL** (`https://wa.me/91XXXXXXXXXX`).
3. Add team members with photos in **Core team**.
4. Open each project on **Project**. Check the description, location, plot count, photos and brochure.
5. Open **Enquiries** and confirm your test entries appear. Mark them **Closed**.
6. Sign in as `staff` to confirm that login works, then sign out.

Share the admin address and passwords only with your team. Use it only over `https`.

## 6. Updates, backups and problems

### Releasing a change

Build again as in step 2 and copy the new files to the server.

- **Website change:** `sudo cp -r ~/dist/. /var/www/vijara/`
- **Backend change:** `sudo cp ~/real-estate-management-1.0.0.jar /opt/vijara/app.jar && sudo systemctl restart vijara`

Do not restore `vijara.dump` again: it would clash with live data.

### Daily backup

Run `sudo nano /etc/cron.daily/vijara-backup`:

```bash
#!/bin/sh
mkdir -p /var/backups/vijara
sudo -u postgres pg_dump -Fc vijara > /var/backups/vijara/db-$(date +%a).dump
tar -czf /var/backups/vijara/uploads-$(date +%a).tar.gz -C /opt/vijara uploads
```

Enable it with `sudo chmod +x /etc/cron.daily/vijara-backup`. It keeps seven days. Download a copy to your computer every week.

### Common problems

| Symptom | What to check |
| --- | --- |
| Site does not open | Ports 80 and 443 in both the Security List and `iptables` |
| "502 Bad Gateway" | Backend stopped: `sudo journalctl -u vijara -n 50` |
| Sign-in or forms return 403 | `app.cors.allowed-origins` must match the address exactly, with `https` |
| No enquiry email | Mail lines in the settings file; search the log for "email alert" |
| Photos missing | `/opt/vijara/uploads` copied and owned by `vijara` |
| Photo upload fails | `client_max_body_size 11M` in the web server settings |
