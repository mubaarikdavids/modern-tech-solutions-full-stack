# ModernTech Solutions HR Management System — Full-Stack Edition

This project keeps the existing ModernTech HR portal look and feel, but replaces the old JSON dummy-data runtime with a real **Node.js + Express + MySQL** backend.

The application now includes a fully connected **Performance Ratings** page where HR can rate employees from **1.0 to 5.0**, add written feedback, edit existing ratings, and delete ratings. Ratings are saved in the MySQL `employee_reviews` table and are used by the dashboard for live review averages, recent feedback, and department performance.

## Stack

- HTML5
- CSS3
- Vanilla JavaScript
- Fetch API
- Node.js
- Express.js
- MySQL
- `mysql2`
- `dotenv`
- `nodemon` for development

No React, Vue, Angular, Tailwind, or other frontend framework was introduced.

## Project structure

```text
ModernTech-HR-Fullstack/
├── public/
│   ├── index.html
│   ├── dashboard.html
│   ├── attendance.html
│   ├── employees.html
│   ├── payroll.html
│   ├── performance-ratings.html
│   ├── css/
│   ├── js/
│   ├── images/
│   └── media/
├── server/
│   ├── server.js
│   ├── db.js
│   └── routes/
│       ├── employees.js
│       ├── attendance.js
│       ├── leave.js
│       ├── payroll.js
│       ├── reviews.js
│       └── dashboard.js
├── database/
│   └── migrations/
│       └── 001_add_performance_ratings.sql
├── moderntech_hr.sql
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## Database setup

### Fresh installation

1. Install MySQL.
2. Open MySQL Workbench, phpMyAdmin, the MySQL CLI, or another MySQL client.
3. Import the included file:

```text
moderntech_hr.sql
```

That script creates the `moderntech_hr` database and the following tables:

- `employees`
- `attendance`
- `leave_requests`
- `payroll`
- `employee_reviews`

The `employee_reviews` table contains the new `rating` field used by the Performance Ratings page.

### Upgrading a database created from the original SQL

If you already imported the old supplied SQL before this update, run:

```text
database/migrations/001_add_performance_ratings.sql
```

Run the migration once. Do not run it after importing the new `moderntech_hr.sql`, because the new main schema already contains the performance-rating columns.

## Environment configuration

Copy `.env.example` to a new file named `.env`:

```env
PORT=3000
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=moderntech_hr
ADMIN_USERNAME=Modtech
ADMIN_PASSWORD=Tech150
```

Do not commit `.env` to Git. It is already listed in `.gitignore`.

## Install and run

From the project folder:

```bash
npm install
```

Development mode:

```bash
npm run dev
```

Normal mode:

```bash
npm start
```

Then open:

```text
http://localhost:3000
```

Default demo portal login values are taken from `.env.example`:

```text
Username: Modtech
Password: Tech150
```

## What is connected to MySQL

### Employees

The Employee Directory now loads records from MySQL and supports:

- View employees
- Search employees
- Filter by department
- Add employee
- Edit employee
- Delete employee

Deleting an employee also removes their related attendance, leave, payroll, and performance-review records inside a database transaction.

### Attendance

The Attendance page now loads employees, attendance records, and leave requests from the API.

You can select an employee, select a date in the calendar, and create/update/remove a `Present` or `Absent` attendance record. The existing schema only supports `Present` and `Absent`; the visual `Weekend` state is calculated from the calendar and approved leave is shown from the `leave_requests` table.

### Leave requests

Leave requests load from MySQL. Pending requests can be approved or denied directly from the Attendance page, and the status change persists to the database.

### Payroll and payslips

Payroll records are loaded from MySQL and joined with employee information. Payroll totals, average pay, employee names, and downloadable payslips are generated from backend data instead of `payroll_data.json`.

### Dashboard

The dashboard now uses live database calculations for:

- Total employees
- Number of departments
- Attendance rate
- Total payroll
- Pending leave requests
- Average performance rating
- Recent reviews
- Department performance based on ratings

The existing presentation-only content such as the hiring card and quarterly trend remains visual/demo content.

### Performance Ratings

The new Performance Ratings page supports full CRUD:

- Select an employee
- Give a rating from `1.0` to `5.0`
- Add written feedback
- Edit a saved rating
- Delete a saved rating
- See overall average rating
- See total review count
- See top performer
- See how many employees have been rated

All of this is stored in `employee_reviews` and immediately feeds back into the dashboard.

## REST API

### Employees

```text
GET    /api/employees
GET    /api/employees/:id
POST   /api/employees
PUT    /api/employees/:id
DELETE /api/employees/:id
```

### Attendance

```text
GET    /api/attendance
GET    /api/attendance/employee/:employeeId
GET    /api/attendance/:id
POST   /api/attendance
PUT    /api/attendance/:id
DELETE /api/attendance/:id
```

### Leave

```text
GET    /api/leave
GET    /api/leave/employee/:employeeId
GET    /api/leave/:id
POST   /api/leave
PUT    /api/leave/:id
DELETE /api/leave/:id
```

### Payroll

```text
GET    /api/payroll
GET    /api/payroll/employee/:employeeId
GET    /api/payroll/:id
POST   /api/payroll
PUT    /api/payroll/:id
DELETE /api/payroll/:id
```

### Performance ratings / reviews

```text
GET    /api/reviews
GET    /api/reviews/summary/overview
GET    /api/reviews/employee/:employeeId
GET    /api/reviews/:id
POST   /api/reviews
PUT    /api/reviews/:id
DELETE /api/reviews/:id
```

### Dashboard

```text
GET /api/dashboard
```

### Other

```text
GET  /api/health
POST /api/auth/login
```

## API response format

Successful requests return:

```json
{
  "success": true,
  "data": {}
}
```

Errors return:

```json
{
  "success": false,
  "message": "Useful error message"
}
```

Database queries use parameterized placeholders to reduce SQL-injection risk.

## Important schema change for Performance Ratings

The original `employee_reviews` table only stored text. To support actual performance scoring, the table now includes:

```sql
rating DECIMAL(2,1) NOT NULL
```

The only required schema addition is the numeric `rating` column. Rating values are validated by the API to stay between `1.0` and `5.0`.

## Old JSON files

The old runtime dummy-data files are not included in the final project:

- `employee_info.json`
- `attendance.json`
- `payroll_data.json`

The browser now follows this architecture:

```text
HTML / CSS / Vanilla JavaScript
            ↓
         Fetch API
            ↓
      Node.js + Express
            ↓
           MySQL
```

## Quick troubleshooting

If the pages open but show database errors, check that:

1. MySQL is running.
2. `moderntech_hr.sql` was imported.
3. `.env` exists in the project root.
4. `DB_USER`, `DB_PASSWORD`, and `DB_NAME` are correct.
5. You started the app with `npm start` or `npm run dev` rather than opening the HTML files directly.

If port 3000 is already in use, change `PORT` in `.env`.
