<?php
$host = "sql103.infinityfree.com";
$user = "if0_43771213";
$pass = "e75G8UmSbnNdpt7"; // Tukar kepada password MySQL sebenar awak
$dbname = "if0_43771213_consultly";

$conn = new mysqli($host, $user, $pass, $dbname);

// Semak sambungan
if ($conn->connect_error) {
    die("Sambungan database gagal: " . $conn->connect_error);
}

// Set charset kepada utf8mb4 supaya selamat untuk semua karakter
$conn->set_charset("utf8mb4");
?>