<?php
declare(strict_types=1);
session_start();
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
require_once __DIR__ . '/db-connect.php';
function login_result(array $data): void { echo json_encode($data, JSON_UNESCAPED_SLASHES); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') login_result(['status'=>'error','message'=>'Invalid request method.']);
$role = strtoupper(trim((string)($_POST['role'] ?? '')));
$identifier = trim((string)($_POST['userId'] ?? ''));
$password = (string)($_POST['password'] ?? '');
if (!in_array($role, ['STUDENT','LECTURER'], true) || $identifier === '' || $password === '') login_result(['status'=>'error','message'=>'Please enter your ID/email and password.']);
try {
    $conn = consultly_db();
    $sql = $role === 'STUDENT'
        ? "SELECT u.userID,u.name,u.email,u.password,u.role FROM user u JOIN student s ON s.userID=u.userID WHERE u.role='STUDENT' AND (u.email=? OR s.matricNo=?) LIMIT 1"
        : "SELECT u.userID,u.name,u.email,u.password,u.role FROM user u JOIN lecturer l ON l.userID=u.userID WHERE u.role='LECTURER' AND (u.email=? OR l.staffID=?) LIMIT 1";
    $stmt=$conn->prepare($sql); $stmt->bind_param('ss',$identifier,$identifier); $stmt->execute();
    $u=$stmt->get_result()->fetch_assoc();
    // Accept existing demo passwords and existing password hashes; do not change account credentials.
    if (!$u) login_result(['status'=>'error','message'=>'Account not found for the selected role.']);
    $stored=(string)$u['password'];
    $hashed=(password_get_info($stored)['algoName'] ?? 'unknown') !== 'unknown';
    if (!($hashed ? password_verify($password,$stored) : hash_equals($stored,$password))) login_result(['status'=>'error','message'=>'Incorrect ID or password. Please try again.']);
    session_regenerate_id(true);
    $_SESSION=['userID'=>(int)$u['userID'],'name'=>$u['name'],'email'=>$u['email'],'role'=>$u['role'],'csrf'=>bin2hex(random_bytes(32))];
    login_result(['status'=>'success','redirect'=>$role==='STUDENT'?'Student/studentDashboard.html':'Lecturer/lecturerDashboard.html','name'=>$u['name']]);
} catch (Throwable $e) {
    error_log('Consultly login: '.$e->getMessage());
    login_result(['status'=>'error','message'=>'Unable to connect to the database. Please contact the team.']);
}
