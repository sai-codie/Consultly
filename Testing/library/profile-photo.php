<?php
declare(strict_types=1);
session_start();
header('Cache-Control: private, no-store');
header('X-Content-Type-Options: nosniff');
header('Cross-Origin-Resource-Policy: same-origin');
header("Content-Security-Policy: default-src 'none'; sandbox");
require_once __DIR__.'/db-connect.php';
function photo_failure(int $status): void {
    http_response_code($status);
    header('Content-Type: text/plain; charset=utf-8');
    exit('Profile photo unavailable.');
}
if ($_SERVER['REQUEST_METHOD'] !== 'GET') photo_failure(405);
$viewer=(int)($_SESSION['userID']??0);
$role=(string)($_SESSION['role']??'');
$target=filter_input(INPUT_GET,'id',FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]);
session_write_close();
if(!$viewer||!in_array($role,['STUDENT','LECTURER'],true)) photo_failure(401);
if(!$target) photo_failure(404);
try {
    $db=consultly_db();
    $q=$db->prepare('SELECT userID FROM user WHERE userID=? AND role=?');
    $q->execute([$viewer,$role]);
    if(!$q->get_result()->fetch_assoc()) photo_failure(401);
    // Only signed-in users can retrieve photos in their permitted consultation context.
    // Students can see the lecturer directory; lecturers can see their own booking participants.
    if($target!==$viewer){
        if($role==='STUDENT'){
            $q=$db->prepare('SELECT userID FROM lecturer WHERE userID=?');
            $q->execute([$target]);
        } else {
            $q=$db->prepare('SELECT b.studentID FROM booking b JOIN slot s ON s.slotID=b.slotID WHERE s.lecturerID=? AND b.studentID=? LIMIT 1');
            $q->execute([$viewer,$target]);
        }
        if(!$q->get_result()->fetch_assoc()) photo_failure(404);
    }
    $q=$db->prepare('SELECT photoData FROM user_profile_photo WHERE userID=?');
    $q->execute([$target]);
    $row=$q->get_result()->fetch_assoc();
    if(!$row || !$row['photoData']) photo_failure(404);
    header('Content-Type: image/jpeg');
    header('Content-Length: '.strlen($row['photoData']));
    echo $row['photoData'];
} catch(Throwable $e){
    if((int)$e->getCode()===1146) photo_failure(404);
    error_log('Consultly photo: '.$e->getMessage());
    photo_failure(500);
}
