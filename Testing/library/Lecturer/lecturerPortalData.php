<?php
// Lecturer dashboard and notification data. Uses existing login session and schema.
session_start();
date_default_timezone_set('Asia/Kuala_Lumpur');
ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, private');
function respond($payload, $status = 200) {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}
if (empty($_SESSION['userID']) || ($_SESSION['role'] ?? '') !== 'LECTURER') {
    respond(['error' => 'Authentication required'], 401);
}
$lecturer = (int) $_SESSION['userID'];
if (empty($_SESSION['lecturer_portal_csrf'])) {
    $_SESSION['lecturer_portal_csrf'] = bin2hex(random_bytes(32));
}
$csrf = $_SESSION['lecturer_portal_csrf'];
$method = $_SERVER['REQUEST_METHOD'];
$action = '';
if ($method === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input) || !is_string($input['csrf'] ?? null) || !hash_equals($csrf, $input['csrf'])) {
        respond(['error' => 'Invalid request token'], 403);
    }
    $action = $input['action'] ?? '';
    if ($action === 'logout') {
        $_SESSION = [];
        if (ini_get('session.use_cookies')) {
            $p = session_get_cookie_params();
            setcookie(session_name(), '', time() - 42000, $p['path'], $p['domain'], $p['secure'], $p['httponly']);
        }
        session_destroy();
        respond(['ok' => true]);
    }
    if ($action !== 'mark_read') respond(['error' => 'Unknown action'], 400);
} elseif ($method !== 'GET') {
    respond(['error' => 'Method not allowed'], 405);
}
function rows($conn, $sql, $types, ...$params) {
    $stmt = $conn->prepare($sql);
    $stmt->bind_param($types, ...$params);
    $stmt->execute();
    $result = $stmt->get_result();
    $rows = $result->fetch_all(MYSQLI_ASSOC);
    $stmt->close();
    return $rows;
}
try {
    mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);
    require_once __DIR__ . '/../db.php';
    if ($action === 'mark_read') {
        $stmt = $conn->prepare('UPDATE notification SET isRead = 1 WHERE userID = ? AND isRead = 0');
        $stmt->bind_param('i', $lecturer);
        $stmt->execute();
        $stmt->close();
        respond(['ok' => true]);
    }
    $profile = rows($conn, "SELECT u.name, u.email, l.staffID, l.department, l.officeBuilding, l.officeFloor, l.roomNumber, l.locationDetails FROM user u JOIN lecturer l ON l.userID = u.userID WHERE u.userID = ? AND u.role = 'LECTURER'", 'i', $lecturer);
    if (!$profile) respond(['error' => 'Lecturer account not found'], 401);
    $p = $profile[0];
    $today = date('Y-m-d');
    $now = date('H:i:s');
    $stats = rows($conn, "SELECT COALESCE(SUM(b.status='PENDING'),0) AS pending, COALESCE(SUM(b.status='APPROVED' AND s.date=?),0) AS today, COALESCE(SUM(b.status='COMPLETED'),0) AS completed FROM booking b JOIN slot s ON s.slotID=b.slotID WHERE s.lecturerID=?", 'si', $today, $lecturer)[0];
    $available = rows($conn, "SELECT COUNT(*) AS available FROM slot s WHERE s.lecturerID=? AND s.status='AVAILABLE' AND (s.date>? OR (s.date=? AND s.startTime>=?)) AND NOT EXISTS (SELECT 1 FROM lecturer_unavailability u WHERE u.lecturerID=s.lecturerID AND s.date BETWEEN u.startDate AND u.endDate) AND NOT EXISTS (SELECT 1 FROM booking b WHERE b.slotID=s.slotID AND b.status IN ('PENDING','APPROVED'))", 'isss', $lecturer, $today, $today, $now)[0];
    $stats['available'] = $available['available'];
    $stats = array_map('intval', $stats);
    $upcoming = rows($conn, "SELECT b.bookingID, u.name AS studentName, s.date, s.startTime, s.endTime, COALESCE(b.consultationType,s.consultationType) AS consultationType FROM booking b JOIN slot s ON s.slotID=b.slotID JOIN student st ON st.userID=b.studentID JOIN user u ON u.userID=st.userID WHERE s.lecturerID=? AND b.status='APPROVED' AND (s.date>? OR (s.date=? AND s.endTime>=?)) ORDER BY s.date,s.startTime LIMIT 6", 'isss', $lecturer, $today, $today, $now);
    $notifications = rows($conn, 'SELECT notificationID,message,type,isRead,createdAt FROM notification WHERE userID=? ORDER BY createdAt DESC,notificationID DESC LIMIT 20', 'i', $lecturer);
    $unread = rows($conn, 'SELECT COUNT(*) AS unread FROM notification WHERE userID=? AND isRead=0', 'i', $lecturer)[0]['unread'];
    respond([
        'account'=>[
            'userId'=>$lecturer,'name'=>$p['name'],'email'=>$p['email'],'staffId'=>$p['staffID'],
            'department'=>$p['department'],'building'=>$p['officeBuilding'],'floor'=>$p['officeFloor'],
            'room'=>$p['roomNumber'],'details'=>$p['locationDetails']
        ],
        'csrf'=>$csrf,'stats'=>$stats,'upcoming'=>$upcoming,'notifications'=>$notifications,'unread'=>(int)$unread
    ]);
} catch (Throwable $e) {
    // Do not expose connection details or SQL errors to the browser.
    error_log('Consultly lecturer portal data request failed.');
    respond(['error' => 'Unable to load lecturer data', 'csrf' => $csrf, 'account' => ['userId'=>$lecturer, 'name'=>$_SESSION['name'] ?? 'Lecturer', 'email'=>$_SESSION['email'] ?? '']], 500);
}
