<?php
session_start();
header("Content-Type: application/json");
require_once "db.php";

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    echo json_encode(["status" => "error", "message" => "Invalid request method."]);
    exit();
}

$role     = strtoupper(trim($_POST["role"] ?? "STUDENT"));
$userId   = trim($_POST["userId"] ?? "");
$password = trim($_POST["password"] ?? "");

if (empty($userId) || empty($password)) {
    echo json_encode(["status" => "error", "message" => "Please enter your ID/email and password."]);
    exit();
}

// Semak ikut role: boleh guna Email ATAU Matric No / Staff ID
if ($role === "STUDENT") {
    $sql = "SELECT u.userID, u.name, u.email, u.password, u.role
            FROM user u
            LEFT JOIN student s ON u.userID = s.userID
            WHERE u.role = 'STUDENT' AND (u.email = ? OR s.matricNo = ?)
            LIMIT 1";
} else {
    $sql = "SELECT u.userID, u.name, u.email, u.password, u.role
            FROM user u
            LEFT JOIN lecturer l ON u.userID = l.userID
            WHERE u.role = 'LECTURER' AND (u.email = ? OR l.staffID = ?)
            LIMIT 1";
}

$stmt = $conn->prepare($sql);
$stmt->bind_param("ss", $userId, $userId);
$stmt->execute();
$result = $stmt->get_result();

if ($result->num_rows === 1) {
    $user = $result->fetch_assoc();

    if ($password === $user["password"]) {
        $_SESSION["userID"] = $user["userID"];
        $_SESSION["name"]   = $user["name"];
        $_SESSION["email"]  = $user["email"];
        $_SESSION["role"]   = $user["role"];

        $redirect = ($user["role"] === "STUDENT")
            ? "Student/studentDashboard.html"
            : "Lecturer/lecturerUpcomingConsultations.html";

        echo json_encode([
            "status"   => "success",
            "redirect" => $redirect,
            "name"     => $user["name"]
        ]);
    } else {
        echo json_encode(["status" => "error", "message" => "Incorrect ID or password. Please try again."]);
    }
} else {
    echo json_encode(["status" => "error", "message" => "Account not found for the selected role."]);
}

$stmt->close();
$conn->close();
?>