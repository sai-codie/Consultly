<div align="center">
  <img src="./file_000000006fe88211a8a0f5481a97a259.png" width="100%" alt="Consultly Banner">
</div>

# CONSULTLY
Student Consultation Booking System 

## Group Members
| No. | Name | Matric.No |
|:---:|---|:---:|
| 1 | Nuralieya Izzati Binti Noorhisham | 311528 |
| 2 | Nuraini Binti Mohammad Yusoff | 311599 |
| 3 | Saiyidah Nasuha binti Mohd Khuzaili | 312120 |

## Project Description
The Student Consultation Booking System is a web-based project developed by Undefined, a team of Software Engineering students from Universiti Utara Malaysia (UUM), as part of the STIWK2014 Software Engineering (A) course.

The system aims to streamline student–lecturer interactions through centralized appointment scheduling, real-time consultation slot availability, and structured booking management. By improving consultation accessibility, preventing scheduling conflicts, and simplifying appointment coordination, the platform provides a more efficient, transparent, and user-friendly consultation experience.

# Consultly – Consultation Booking System (D3 Submission)

A consultation booking system between students and lecturers built using HTML, CSS, JavaScript, PHP, and MySQL (XAMPP).

## How to Run the System (Localhost)

1. **Place the Project Folder**
   - Put the entire `PROJECTSE` project folder inside `C:\xampp\htdocs\`.

2. **Start XAMPP Services**
   - Open the **XAMPP Control Panel**.
   - Click **Start** for both **Apache** and **MySQL** (ensure both turn green).

3. **Import the Database**
   - Open your browser and go to `http://localhost/phpmyadmin`.
   - Create a new database named **`consultly`**.
   - Select the `consultly` database, click the **Import** tab, choose the **`consultly.sql`** file included in this repository, and click **Import / Go**.

4. **Open the System in Browser**
   - Access the system using the following URL (make sure to use `http://localhost/`, not opening the HTML file directly):
     ```
     http://localhost/PROJECTSE/Consultly/Testing/library/login.html
     ```

## Demo Accounts for Testing

| Role | ID / Email | Password |
| :--- | :--- | :--- |
| **Student** | `311528` | *(insert student password)* |
| **Lecturer** | `STF101` | *(insert lecturer password)* |

> **Note:** This system connects to a local server (`db.php` using default XAMPP credentials: `host = localhost`, `user = root`, `password = ""`, `database = consultly`).
