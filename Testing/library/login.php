<?php
session_start();
require_once "db.php";

if ($_SERVER["REQUEST_METHOD"] == "POST") {
    $email = trim($_POST["email"] ?? "");
    $password = trim($_POST["password"] ?? "");

    // Validasi asas (berguna untuk Modification 4 dalam rubrik!)
    if (empty($email) || empty($password)) {
        echo "<script>alert('Sila masukkan email dan kata laluan.'); window.history.back();</script>";
        exit();
    }

    // Guna Prepared Statement supaya selamat daripada SQL Injection
    $stmt = $conn->prepare("SELECT userID, name, email, password, role FROM user WHERE email = ?");
    $stmt->bind_param("s", $email);
    $stmt->execute();
    $result = $stmt->get_result();

    if ($result->num_rows === 1) {
        $user = $result->fetch_assoc();

        // Semak kata laluan (sepadan dengan data plaintext seperti 'aini123', 'lect123')
        if ($password === $user["password"]) {
            $_SESSION["userID"] = $user["userID"];
            $_SESSION["name"]   = $user["name"];
            $_SESSION["email"]  = $user["email"];
            $_SESSION["role"]   = $user["role"];

            // Halakan mengikut peranan (role)
            if ($user["role"] === "STUDENT") {
                header("Location: Student/studentDashboard.html");
                exit();
            } elseif ($user["role"] === "LECTURER") {
                header("Location: Lecturer/lecturerUpcomingConsultations.html");
                exit();
            }
        } else {
            echo "<script>alert('Kata laluan tidak tepat.'); window.history.back();</script>";
            exit();
        }
    } else {
        echo "<script>alert('Email tidak dijumpai dalam sistem.'); window.history.back();</script>";
        exit();
    }

    $stmt->close();
}
$conn->close();
?>