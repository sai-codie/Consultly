<?php
// db.php - Sambungan ke database MySQL (XAMPP)
$host = "localhost";
$user = "root";       // default XAMPP
$pass = "";           // default XAMPP tiada password
$dbname = "consultly";

$conn = new mysqli($host, $user, $pass, $dbname);

// Semak sambungan
if ($conn->connect_error) {
    die("Sambungan database gagal: " . $conn->connect_error);
}

// Set charset kepada utf8mb4 supaya selamat untuk semua karakter
$conn->set_charset("utf8mb4");
?>