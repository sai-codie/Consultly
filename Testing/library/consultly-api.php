<?php
declare(strict_types=1);
session_start();
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
date_default_timezone_set('Asia/Kuala_Lumpur');
require_once __DIR__.'/db-connect.php';
class ClientError extends RuntimeException {}
function fail(string $m): void { throw new ClientError($m); }
function result(array $d,int $code=200): void { http_response_code($code); echo json_encode($d,JSON_UNESCAPED_SLASHES|JSON_INVALID_UTF8_SUBSTITUTE); exit; }
function stmt(string $sql,array $params=[]): mysqli_stmt {
    global $db; $s=$db->prepare($sql); $s->execute($params); return $s;
}
function rows(string $sql,array $params=[]): array { return stmt($sql,$params)->get_result()->fetch_all(MYSQLI_ASSOC); }
function one(string $sql,array $params=[]): ?array { return rows($sql,$params)[0]??null; }
function run(string $sql,array $params=[]): int { return stmt($sql,$params)->affected_rows; }
function photo_ready(): bool {
    try {
        stmt('SELECT userID FROM user_profile_photo LIMIT 0');
        return true;
    } catch(mysqli_sql_exception $e) {
        if((int)$e->getCode()===1146) return false;
        throw $e;
    }
}
function require_role(string $r): void { global $role; if($role!==$r) fail('This action is not available to your role.'); }
function val(string $k,string $default=''): string { global $p; return trim((string)($p[$k]??$default)); }
function num(string $k): int { global $p; return max(0,(int)($p[$k]??0)); }
function dateval(string $v): string { $d=DateTimeImmutable::createFromFormat('!Y-m-d',$v); if(!$d||$d->format('Y-m-d')!==$v) fail('Choose a valid date.'); return $v; }
function timeval(string $v): string { if(!preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/D',$v)) fail('Choose a valid time.'); return strlen($v)===5?$v.':00':$v; }
function future(string $d,string $t): void { if($d.' '.$t<=date('Y-m-d H:i:s')) fail('Choose a date and time in the future.'); }
function validurl(string $s): bool { return strlen($s)<=255 && filter_var($s,FILTER_VALIDATE_URL)!==false && in_array(strtolower((string)parse_url($s,PHP_URL_SCHEME)),['http','https'],true); }
function notice(int $uid,string $message,string $type): void { run('INSERT INTO notification(userID,message,type,isRead) VALUES(?,?,?,0)',[$uid,$message,$type]); }
function lock_lecturer(int $id): void { if(!one('SELECT userID FROM lecturer WHERE userID=? FOR UPDATE',[$id])) fail('Lecturer not found.'); }
function lock_student(int $id): void { if(!one('SELECT userID FROM student WHERE userID=? FOR UPDATE',[$id])) fail('Student not found.'); }
function blocked(int $lect,string $date): bool { return one('SELECT unavailabilityID FROM lecturer_unavailability WHERE lecturerID=? AND startDate<=? AND endDate>=? LIMIT 1',[$lect,$date,$date])!==null; }
function overlap_slot(int $lect,string $d,string $start,string $end,int $except=0): bool { return one('SELECT slotID FROM slot WHERE lecturerID=? AND date=? AND startTime<? AND endTime>? AND slotID<>? LIMIT 1',[$lect,$d,$end,$start,$except])!==null; }
function active_conflict(array $slot,int $student,int $except=0): bool {
    return one("SELECT b.bookingID FROM booking b JOIN slot s ON s.slotID=b.slotID WHERE b.bookingID<>? AND b.status IN ('PENDING','APPROVED','PROPOSED','RESCHEDULE_REQUESTED') AND (s.lecturerID=? OR b.studentID=?) AND s.date=? AND s.startTime<? AND s.endTime>? LIMIT 1",[$except,$slot['lecturerID'],$student,$slot['date'],$slot['endTime'],$slot['startTime']])!==null;
}
function clashes(array $s,int $student): array {
    $day=(new DateTimeImmutable($s['date']))->format('l');
    return rows('SELECT courseCode,dayOfWeek,startTime,endTime FROM class_schedule WHERE studentID=? AND (LOWER(dayOfWeek)=LOWER(?) OR LOWER(dayOfWeek)=LOWER(?)) AND startTime<? AND endTime>?',[$student,$day,substr($day,0,3),$s['endTime'],$s['startTime']]);
}
function check_available(array $s,int $student,int $except=0): void {
    future($s['date'],$s['startTime']);
    if(strtoupper((string)$s['status'])!=='AVAILABLE'||blocked((int)$s['lecturerID'],$s['date'])) fail('This slot is not available anymore. Refresh and choose another.');
    if(active_conflict($s,$student,$except)) fail('This time overlaps an existing consultation.');
}
function reserve(int $id): void { if(run("UPDATE slot SET status='BOOKED' WHERE slotID=? AND status='AVAILABLE'",[$id])!==1) fail('This slot was just reserved by another student.'); }
function release(int $id): void {
    if(one("SELECT bookingID FROM booking WHERE slotID=? AND status IN ('PENDING','APPROVED','PROPOSED','RESCHEDULE_REQUESTED') LIMIT 1",[$id])) return;
    run("UPDATE slot SET status='AVAILABLE' WHERE slotID=?",[$id]);
    $s=one('SELECT lecturerID,date,startTime FROM slot WHERE slotID=?',[$id]);
    if(!$s||$s['date'].' '.$s['startTime']<=date('Y-m-d H:i:s')||blocked((int)$s['lecturerID'],$s['date'])) return;
    foreach(rows("SELECT waitingListID,studentID FROM waiting_list WHERE slotID=? AND status='WAITING'",[$id]) as $w){
        notice((int)$w['studentID'],'A consultation slot has opened on '.$s['date'].' at '.substr($s['startTime'],0,5).'. Open Find consultation to request it.','SLOT_AVAILABLE');
        run("UPDATE waiting_list SET status='NOTIFIED' WHERE waitingListID=?",[$w['waitingListID']]);
    }
}
function my_booking(int $id): array {
    global $uid,$role;
    $b=one('SELECT b.*,s.lecturerID,s.date,s.startTime,s.endTime,s.meetingLink,s.status AS slotStatus FROM booking b JOIN slot s ON s.slotID=b.slotID WHERE b.bookingID=?',[$id]);
    if(!$b||($role==='STUDENT'?(int)$b['studentID']!==$uid:(int)$b['lecturerID']!==$uid)) fail('Booking not found.');
    lock_lecturer((int)$b['lecturerID']); lock_student((int)$b['studentID']);
    $b=one('SELECT b.*,s.lecturerID,s.date,s.startTime,s.endTime,s.meetingLink,s.status AS slotStatus FROM booking b JOIN slot s ON s.slotID=b.slotID WHERE b.bookingID=? FOR UPDATE',[$id]);
    if(!$b||($role==='STUDENT'?(int)$b['studentID']!==$uid:(int)$b['lecturerID']!==$uid)) fail('Booking not found.');
    return $b;
}
$uid=(int)($_SESSION['userID']??0); $role=(string)($_SESSION['role']??'');
if(!$uid||!in_array($role,['STUDENT','LECTURER'],true)) result(['ok'=>false,'error'=>'Please sign in again.'],401);
if(!isset($_SESSION['csrf'])) $_SESSION['csrf']=bin2hex(random_bytes(32));
$csrf=$_SESSION['csrf'];
$action=(string)($_GET['action']??'state'); $p=[];
if($_SERVER['REQUEST_METHOD']==='POST'){
    if(!hash_equals($csrf,(string)($_SERVER['HTTP_X_CSRF_TOKEN']??''))) result(['ok'=>false,'error'=>'Session expired. Refresh the page.'],403);
    $p=json_decode(file_get_contents('php://input'),true);
    if(!is_array($p)) result(['ok'=>false,'error'=>'Invalid request.'],400);
    $action=(string)($p['action']??'');
} elseif($_SERVER['REQUEST_METHOD']!=='GET') result(['ok'=>false,'error'=>'Invalid request method.'],405);
if($action==='logout' && $_SERVER['REQUEST_METHOD']==='POST'){
    $_SESSION=[]; if(ini_get('session.use_cookies')) { $c=session_get_cookie_params(); setcookie(session_name(),'',time()-3600,$c['path'],$c['domain'],$c['secure'],$c['httponly']); } session_destroy(); result(['ok'=>true]);
}
$db=null; $tx=false;
try {
    $db=consultly_db();
    if($action==='state' && $_SERVER['REQUEST_METHOD']==='GET'){
        $profile=one('SELECT userID,name,email,role FROM user WHERE userID=? AND role=?',[$uid,$role]);
        if(!$profile) result(['ok'=>false,'error'=>'Account no longer available.'],401);
        $profile=array_merge($profile,one('SELECT * FROM '.($role==='STUDENT'?'student':'lecturer').' WHERE userID=?',[$uid])??[]);
        $bookings=rows("SELECT b.*,s.lecturerID,s.date,s.startTime,s.endTime,CASE WHEN b.status IN ('APPROVED','COMPLETED') THEN s.meetingLink ELSE NULL END AS meetingLink,
            lu.name AS lecturerName,su.name AS studentName,l.department,l.officeBuilding,l.officeFloor,l.roomNumber,l.locationDetails,
            st.program AS studentProgram,st.yearOfStudy AS studentYear,st.subjects AS studentSubjects,
            (SELECT studentQuestion FROM consultation_agenda WHERE bookingID=b.bookingID ORDER BY agendaID LIMIT 1) AS studentQuestion,
            (SELECT lecturerResponse FROM consultation_agenda WHERE bookingID=b.bookingID ORDER BY agendaID LIMIT 1) AS lecturerResponse,
            (SELECT preparationInstructions FROM consultation_agenda WHERE bookingID=b.bookingID ORDER BY agendaID LIMIT 1) AS preparationInstructions,
            (SELECT materialLink FROM consultation_agenda WHERE bookingID=b.bookingID ORDER BY agendaID LIMIT 1) AS materialLink,
            (SELECT isPresent FROM attendance_record WHERE bookingID=b.bookingID ORDER BY attendanceID DESC LIMIT 1) AS isPresent,
            (SELECT checkInMethod FROM attendance_record WHERE bookingID=b.bookingID ORDER BY attendanceID DESC LIMIT 1) AS checkInMethod,
            (SELECT rating FROM feedback WHERE bookingID=b.bookingID ORDER BY feedbackID DESC LIMIT 1) AS rating,
            (SELECT comment FROM feedback WHERE bookingID=b.bookingID ORDER BY feedbackID DESC LIMIT 1) AS feedbackComment
            FROM booking b JOIN slot s ON s.slotID=b.slotID JOIN lecturer l ON l.userID=s.lecturerID JOIN user lu ON lu.userID=l.userID JOIN user su ON su.userID=b.studentID LEFT JOIN student st ON st.userID=b.studentID WHERE ".($role==='STUDENT'?'b.studentID':'s.lecturerID')."=? ORDER BY s.date,s.startTime,b.bookingID",[$uid]);
        $slots=rows("SELECT s.slotID,s.lecturerID,s.date,s.startTime,s.endTime,s.consultationType,s.status,
            CASE WHEN EXISTS(SELECT 1 FROM lecturer_unavailability x WHERE x.lecturerID=s.lecturerID AND s.date BETWEEN x.startDate AND x.endDate) THEN 1 ELSE 0 END AS blocked,
            CASE WHEN EXISTS(SELECT 1 FROM booking b WHERE b.slotID=s.slotID) THEN 1 ELSE 0 END AS hasHistory,
            CASE WHEN EXISTS(SELECT 1 FROM waiting_list w WHERE w.slotID=s.slotID) THEN 1 ELSE 0 END AS hasWaitlist,
            CASE WHEN EXISTS(SELECT 1 FROM booking b JOIN slot x ON x.slotID=b.slotID WHERE b.status IN ('PENDING','APPROVED','PROPOSED','RESCHEDULE_REQUESTED') AND x.lecturerID=s.lecturerID AND x.date=s.date AND x.startTime<s.endTime AND x.endTime>s.startTime) THEN 1 ELSE 0 END AS overlapsBooking,
            ".($role==='LECTURER'?'s.meetingLink':'NULL AS meetingLink')."
            FROM slot s WHERE ".($role==='LECTURER'?'s.lecturerID=?':'s.date>=?')." ORDER BY s.date,s.startTime",[$role==='LECTURER'?$uid:date('Y-m-d')]);
        $lecturers=$role==='STUDENT'?rows('SELECT l.userID,u.name,l.department,l.officeBuilding,l.officeFloor,l.roomNumber,l.locationDetails FROM lecturer l JOIN user u ON u.userID=l.userID ORDER BY u.name'): [];
        $unavailable=$role==='LECTURER'?rows('SELECT * FROM lecturer_unavailability WHERE lecturerID=? ORDER BY startDate',[$uid]):rows('SELECT lecturerID,startDate,endDate FROM lecturer_unavailability WHERE endDate>=?',[date('Y-m-d')]);
        $schedule=$role==='STUDENT'?rows('SELECT * FROM class_schedule WHERE studentID=? ORDER BY dayOfWeek,startTime',[$uid]):[];
        $waiting=$role==='STUDENT'?rows('SELECT w.*,s.date,s.startTime,u.name AS lecturerName FROM waiting_list w JOIN slot s ON s.slotID=w.slotID JOIN user u ON u.userID=s.lecturerID WHERE w.studentID=? ORDER BY w.joinedAt DESC',[$uid]):[];
        $notifications=rows('SELECT notificationID,message,type,isRead,createdAt FROM notification WHERE userID=? ORDER BY createdAt DESC,notificationID DESC LIMIT 100',[$uid]);
        $photosEnabled=photo_ready(); $photoVersions=[];
        if($photosEnabled){
            $visible=$role==='STUDENT'
                ? rows("SELECT p.userID,p.photoVersion FROM user_profile_photo p WHERE p.userID=? OR p.userID IN (SELECT userID FROM lecturer)",[$uid])
                : rows("SELECT p.userID,p.photoVersion FROM user_profile_photo p WHERE p.userID=? OR p.userID IN (SELECT b.studentID FROM booking b JOIN slot s ON s.slotID=b.slotID WHERE s.lecturerID=?)",[$uid,$uid]);
            foreach($visible as $photo) $photoVersions[(int)$photo['userID']]=$photo['photoVersion'];
        }
        result(['ok'=>true,'photosEnabled'=>$photosEnabled,'photoVersions'=>(object)$photoVersions,'csrf'=>$csrf,'today'=>date('Y-m-d'),'now'=>date('Y-m-d H:i:s'),'profile'=>$profile,'bookings'=>$bookings,'slots'=>$slots,'lecturers'=>$lecturers,'unavailable'=>$unavailable,'schedule'=>$schedule,'waiting'=>$waiting,'notifications'=>$notifications]);
    }
    if($_SERVER['REQUEST_METHOD']!=='POST') result(['ok'=>false,'error'=>'Use POST for changes.'],405);
    $db->query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
    $db->begin_transaction(); $tx=true; $message='Saved.';
    switch($action){
        case 'slot_save':
        case 'slot_publish':
            require_role('LECTURER'); lock_lecturer($uid);
            $start=timeval(val('startTime')); $end=timeval(val('endTime')); if($start>=$end) fail('End time must be after start time.');
            $type=val('consultationType'); if(!in_array($type,['Face-to-face','Online'],true)) fail('Choose a consultation type.');
            $link=$type==='Online'?val('meetingLink'):''; if($type==='Online'&&!validurl($link)) fail('Enter a valid https:// or http:// meeting link.');
            $id=$action==='slot_save'?num('slotID'):0;
            $dates=[];
            if($action==='slot_publish'){
                $from=dateval(val('from')); $to=dateval(val('to')); $day=num('weekday');
                if($day<1||$day>7||$from>$to||(new DateTimeImmutable($from))->diff(new DateTimeImmutable($to))->days>200) fail('Choose a valid semester period of at most 200 days.');
                for($d=new DateTimeImmutable($from);$d->format('Y-m-d')<=$to;$d=$d->modify('+1 day')) if((int)$d->format('N')===$day&&$d->format('Y-m-d').' '.$start>date('Y-m-d H:i:s')) $dates[]=$d->format('Y-m-d');
                if(!$dates) fail('No future dates match this weekday.');
            } else { $dates=[dateval(val('date'))]; future($dates[0],$start); }
            if($id){
                $s=one('SELECT * FROM slot WHERE slotID=? AND lecturerID=? FOR UPDATE',[$id,$uid]);
                if(!$s||$s['status']!=='AVAILABLE'||one('SELECT bookingID FROM booking WHERE slotID=? LIMIT 1',[$id])||one('SELECT waitingListID FROM waiting_list WHERE slotID=? LIMIT 1',[$id])) fail('Only unused available slots can be edited.');
            }
            $count=0; $skipped=0;
            foreach($dates as $d){
                if(blocked($uid,$d)||overlap_slot($uid,$d,$start,$end,$id)){if($action==='slot_publish'){ $skipped++; continue; } fail('The lecturer is unavailable or this time overlaps another slot.');}
                if($id) run('UPDATE slot SET date=?,startTime=?,endTime=?,consultationType=?,meetingLink=? WHERE slotID=?',[$d,$start,$end,$type,$link,$id]);
                else run("INSERT INTO slot(lecturerID,date,startTime,endTime,consultationType,meetingLink,status) VALUES(?,?,?,?,?,?,'AVAILABLE')",[$uid,$d,$start,$end,$type,$link]);
                $count++;
            }
            $message=$action==='slot_publish'?"Published $count slots; skipped $skipped conflicts.":($id?'Slot updated.':'Slot created.'); break;
        case 'slot_remove':
            require_role('LECTURER'); lock_lecturer($uid); $id=num('slotID');
            $s=one('SELECT * FROM slot WHERE slotID=? AND lecturerID=? FOR UPDATE',[$id,$uid]);
            if(!$s||$s['status']!=='AVAILABLE'||one('SELECT bookingID FROM booking WHERE slotID=? LIMIT 1',[$id])||one('SELECT waitingListID FROM waiting_list WHERE slotID=? LIMIT 1',[$id])) fail('This slot has bookings or waiting-list records and cannot be removed.');
            run('DELETE FROM slot WHERE slotID=? AND lecturerID=?',[$id,$uid]); $message='Slot removed.'; break;
        case 'book':
        case 'waitlist':
            require_role('STUDENT'); $sid=num('slotID'); $s=one('SELECT * FROM slot WHERE slotID=?',[$sid]); if(!$s) fail('Slot not found.');
            lock_lecturer((int)$s['lecturerID']); lock_student($uid); $s=one('SELECT * FROM slot WHERE slotID=? FOR UPDATE',[$sid]); if(!$s) fail('Slot no longer exists.');
            future($s['date'],$s['startTime']);
            if($action==='waitlist'){
                if(blocked((int)$s['lecturerID'],$s['date'])||$s['status']!=='BOOKED') fail('Only booked, unblocked slots can be waitlisted.');
                if(one("SELECT bookingID FROM booking WHERE studentID=? AND slotID=? AND status IN ('PENDING','APPROVED','PROPOSED','RESCHEDULE_REQUESTED')",[$uid,$sid])) fail('You already have this booking.');
                if(!one("SELECT waitingListID FROM waiting_list WHERE slotID=? AND studentID=? AND status IN ('WAITING','NOTIFIED')",[$sid,$uid])) run("INSERT INTO waiting_list(studentID,slotID,status) VALUES(?,?,'WAITING')",[$uid,$sid]);
                $message='Added to waiting list.'; break;
            }
            // A published window may be divided into smaller appointments, without changing the schema.
            $original=$s;
            $requestedStart=val('requestedStart'); $requestedEnd=val('requestedEnd');
            if($requestedStart!==''||$requestedEnd!==''){
                $start=timeval($requestedStart); $end=timeval($requestedEnd);
                if($start<$s['startTime']||$end>$s['endTime']||$start>=$end) fail('The requested time must be inside the published availability window.');
                if($start!==$s['startTime']||$end!==$s['endTime']){
                    if(one('SELECT bookingID FROM booking WHERE slotID=? LIMIT 1',[$sid])||one('SELECT waitingListID FROM waiting_list WHERE slotID=? LIMIT 1',[$sid])) fail('This slot has history and cannot be split. Choose its full time.');
                    $s['startTime']=$start; $s['endTime']=$end;
                }
            }
            check_available($s,$uid);
            $reason=val('reason'); $question=val('question'); $material=val('materialLink'); $note=val('clashNote'); 
            if($reason===''||strlen($reason)>2000||strlen($question)>4000||strlen($note)>1000) fail('Enter a reason (up to 2,000 characters).');
            if($material!==''&&!validurl($material)) fail('Enter a valid material link.');
            if(clashes($s,$uid)&&(!(bool)($p['acceptClash']??false)||$note==='')) fail('This time clashes with your class schedule. Acknowledge it and add a note.');
            if($s['startTime']!==$original['startTime']||$s['endTime']!==$original['endTime']){
                run('UPDATE slot SET startTime=?,endTime=? WHERE slotID=?',[$s['startTime'],$s['endTime'],$sid]);
                foreach([[$original['startTime'],$s['startTime']],[$s['endTime'],$original['endTime']]] as $range){
                    if($range[0]<$range[1]) run("INSERT INTO slot(lecturerID,date,startTime,endTime,consultationType,meetingLink,status) VALUES(?,?,?,?,?,?,'AVAILABLE')",[$original['lecturerID'],$original['date'],$range[0],$range[1],$original['consultationType'],$original['meetingLink']]);
                }
            }
            reserve($sid);
            $reason.= $note!==''?"\nSchedule note: ".$note:'';
            run("INSERT INTO booking(studentID,slotID,reason,consultationType,status) VALUES(?,?,?,?,'PENDING')",[$uid,$sid,$reason,$s['consultationType']]);
            $bid=(int)$db->insert_id;
            run('INSERT INTO consultation_agenda(bookingID,studentQuestion,materialLink) VALUES(?,?,?)',[$bid,$question,$material]);
            run("UPDATE waiting_list SET status='BOOKED' WHERE slotID=? AND studentID=?",[$sid,$uid]);
            notice((int)$s['lecturerID'],'New consultation request #'.$bid.' for '.$s['date'].' '.substr($s['startTime'],0,5).'.','BOOKING_REQUEST');
            notice($uid,'Consultation request #'.$bid.' submitted. Awaiting lecturer approval.','BOOKING_PENDING');
            $message='Request submitted. Awaiting lecturer approval.'; break;
        case 'decision':
            $b=my_booking(num('bookingID')); $id=(int)$b['bookingID']; $decision=val('decision'); $student=(int)$b['studentID']; $lect=(int)$b['lecturerID']; $status=$b['status'];
            if($decision==='approve'||$decision==='reject'){
                require_role('LECTURER'); if($status!=='PENDING') fail('This request is no longer pending.');
                if($decision==='approve'){
                    future($b['date'],$b['startTime']); if(blocked($lect,$b['date'])||active_conflict($b,$student,$id)) fail('This appointment conflicts with another booking or unavailability.');
                    run("UPDATE booking SET status='APPROVED' WHERE bookingID=?",[$id]); notice($student,'Consultation #'.$id.' approved.','BOOKING_APPROVED'); $message='Request approved.';
                } else {
                    $reason=val('reason'); if($reason===''||strlen($reason)>1000) fail('Enter a rejection reason.');
                    run("UPDATE booking SET status='REJECTED',cancelReason=? WHERE bookingID=?",[$reason,$id]); release((int)$b['slotID']); notice($student,'Consultation #'.$id.' rejected: '.$reason,'BOOKING_REJECTED'); $message='Request rejected.';
                }
            } elseif($decision==='cancel'){
                if(!in_array($status,['PENDING','APPROVED','PROPOSED','RESCHEDULE_REQUESTED'],true)) fail('This appointment cannot be cancelled.');
                $reason=val('reason'); if($reason===''||strlen($reason)>1000) fail('Enter a cancellation reason.');
                run("UPDATE booking SET status='CANCELLED',cancelReason=? WHERE bookingID=?",[$reason,$id]); release((int)$b['slotID']); notice($role==='STUDENT'?$lect:$student,'Consultation #'.$id.' cancelled: '.$reason,'BOOKING_CANCELLED'); $message='Consultation cancelled.';
            } elseif($decision==='propose'){
                if(!in_array($status,['PENDING','APPROVED'],true)) fail('Only pending or approved consultations can be rescheduled.');
                $new=one('SELECT * FROM slot WHERE slotID=? AND lecturerID=? FOR UPDATE',[num('slotID'),$lect]); if(!$new) fail('Choose an alternative published slot.');
                check_available($new,$student,$id); if($role==='STUDENT'&&clashes($new,$student)) fail('The proposed time clashes with your class schedule.');
                $next=$role==='LECTURER'?'PROPOSED':'RESCHEDULE_REQUESTED';
                run('UPDATE booking SET status=?,proposedDate=?,proposedTime=? WHERE bookingID=?',[$next,$new['date'],$new['startTime'],$id]);
                notice($role==='LECTURER'?$student:$lect,'Alternative consultation time proposed for #'.$id.': '.$new['date'].' '.substr($new['startTime'],0,5).'.','RESCHEDULE');
                $message='Alternative time sent. The original reservation is held until confirmation.';
            } elseif($decision==='accept_proposal'||$decision==='decline_proposal'){
                if(($role==='STUDENT'&&$status!=='PROPOSED')||($role==='LECTURER'&&$status!=='RESCHEDULE_REQUESTED')) fail('No proposal awaiting your decision.');
                if($decision==='decline_proposal'){
                    // Keep original slot reserved and return it to pending review, avoiding an accidental approval.
                    run("UPDATE booking SET status='PENDING',proposedDate=NULL,proposedTime=NULL WHERE bookingID=?",[$id]); notice($role==='STUDENT'?$lect:$student,'Alternative time for #'.$id.' declined. Original time is pending review.','RESCHEDULE'); $message='Alternative declined. Original time is pending review.';
                } else {
                    $new=one("SELECT * FROM slot WHERE lecturerID=? AND date=? AND startTime=? AND status='AVAILABLE' ORDER BY slotID LIMIT 1 FOR UPDATE",[$lect,$b['proposedDate'],$b['proposedTime']]); if(!$new) fail('The proposed time is no longer available.');
                    check_available($new,$student,$id); if(clashes($new,$student)) fail('The proposed time clashes with the student schedule.');
                    reserve((int)$new['slotID']); run("UPDATE booking SET slotID=?,consultationType=?,status='APPROVED',proposedDate=NULL,proposedTime=NULL WHERE bookingID=?",[$new['slotID'],$new['consultationType'],$id]); release((int)$b['slotID']);
                    notice($role==='STUDENT'?$lect:$student,'Rescheduled consultation #'.$id.' confirmed.','RESCHEDULE'); $message='New time confirmed.';
                }
            } elseif($decision==='complete'){
                require_role('LECTURER'); if($status!=='APPROVED') fail('Only approved consultations can be completed.');
                if($b['date'].' '.$b['startTime']>date('Y-m-d H:i:s')) fail('The consultation has not started yet.');
                run("UPDATE booking SET status='COMPLETED' WHERE bookingID=?",[$id]); notice($student,'Consultation #'.$id.' completed. You can now submit feedback.','COMPLETED'); $message='Consultation completed.';
            } else fail('Unknown booking action.');
            break;
        case 'agenda_reply':
            require_role('LECTURER'); $b=my_booking(num('bookingID')); $reply=val('reply'); $prep=val('preparation'); $link=val('materialLink');
            if($reply===''||strlen($reply)>4000||strlen($prep)>4000||($link!==''&&!validurl($link))) fail('Enter a reply and a valid optional material link.');
            $a=one('SELECT agendaID FROM consultation_agenda WHERE bookingID=? ORDER BY agendaID LIMIT 1',[$b['bookingID']]);
            if($a) run('UPDATE consultation_agenda SET lecturerResponse=?,preparationInstructions=?,materialLink=CASE WHEN ?=\'\' THEN materialLink ELSE ? END WHERE agendaID=?',[$reply,$prep,$link,$link,$a['agendaID']]);
            else run('INSERT INTO consultation_agenda(bookingID,lecturerResponse,preparationInstructions,materialLink) VALUES(?,?,?,?)',[$b['bookingID'],$reply,$prep,$link]);
            notice((int)$b['studentID'],'Lecturer replied to your consultation #'.$b['bookingID'].'.','AGENDA'); $message='Reply sent.'; break;
        case 'unavailable_add':
            require_role('LECTURER'); lock_lecturer($uid); $from=dateval(val('from')); $to=dateval(val('to')); $reason=val('reason');
            if($from>$to||$reason===''||strlen($reason)>1000||$to<date('Y-m-d')) fail('Enter a valid date range and reason.');
            $affected=rows("SELECT b.bookingID,b.studentID,b.slotID FROM booking b JOIN slot s ON s.slotID=b.slotID WHERE s.lecturerID=? AND s.date BETWEEN ? AND ? AND b.status IN ('PENDING','APPROVED','PROPOSED','RESCHEDULE_REQUESTED')",[$uid,$from,$to]);
            if($affected&&!(bool)($p['confirmCancel']??false)) fail('There are active bookings during this period. Confirm cancellation before publishing.');
            run('INSERT INTO lecturer_unavailability(lecturerID,startDate,endDate,reason) VALUES(?,?,?,?)',[$uid,$from,$to,$reason]);
            foreach($affected as $a){run("UPDATE booking SET status='CANCELLED',cancelReason=? WHERE bookingID=?",['Lecturer unavailable: '.$reason,$a['bookingID']]); release((int)$a['slotID']); notice((int)$a['studentID'],'Consultation #'.$a['bookingID'].' cancelled due to lecturer unavailability: '.$reason,'UNAVAILABLE');}
            $message='Unavailability published. '.count($affected).' affected appointments cancelled.'; break;
        case 'unavailable_remove':
            require_role('LECTURER'); lock_lecturer($uid); run('DELETE FROM lecturer_unavailability WHERE unavailabilityID=? AND lecturerID=?',[num('id'),$uid]); $message='Unavailability removed. Cancelled bookings remain cancelled.'; break;
        case 'notification_read':
            if(num('id')) run('UPDATE notification SET isRead=1 WHERE notificationID=? AND userID=?',[num('id'),$uid]);
            else run('UPDATE notification SET isRead=1 WHERE userID=?',[$uid]); $message='Notifications marked as read.'; break;
        case 'profile_photo_save':
            if(!photo_ready()) fail('Profile photos are not set up yet. Ask your team to import migration 001.');
            if(!function_exists('imagecreatefromstring')||!function_exists('imagejpeg')) fail('Photo processing requires the PHP GD extension. Ask your developer to enable GD.');
            $encoded=val('photo');
            if($encoded===''||strlen($encoded)>700000) fail('Choose a smaller image.');
            $raw=base64_decode($encoded,true);
            if($raw===false||strlen($raw)>512000) fail('Choose a valid image (up to 500 KB after resizing).');
            $size=@getimagesizefromstring($raw);
            if(!$size||$size[2]!==IMAGETYPE_JPEG||$size[0]!==512||$size[1]!==512) fail('Invalid photo. Choose a JPG, PNG or WebP image again.');
            $img=@imagecreatefromstring($raw);
            if(!$img) fail('Could not read this image.');
            // Re-encode on the server: remove metadata and never retain the original upload.
            ob_start();
            try { $ok=imagejpeg($img,null,86); $jpeg=ob_get_contents(); } finally { ob_end_clean(); imagedestroy($img); }
            if(!$ok||!is_string($jpeg)||strlen($jpeg)>512000) fail('Could not prepare this image.');
            $version=bin2hex(random_bytes(16));
            run('INSERT INTO user_profile_photo(userID,photoData,photoVersion) VALUES(?,?,?) ON DUPLICATE KEY UPDATE photoData=VALUES(photoData),photoVersion=VALUES(photoVersion)',[$uid,$jpeg,$version]);
            $message='Profile photo updated.'; break;
        case 'profile_photo_remove':
            if(!photo_ready()) fail('Profile photos are not set up yet.');
            run('DELETE FROM user_profile_photo WHERE userID=?',[$uid]); $message='Profile photo removed.'; break;
        case 'profile_save':
            $name=val('name'); $email=val('email'); if($name===''||strlen($name)>120||strlen($email)>150||!filter_var($email,FILTER_VALIDATE_EMAIL)) fail('Enter a valid name and email.');
            if(one('SELECT userID FROM user WHERE email=? AND userID<>?',[$email,$uid])) fail('That email is already registered.');
            if($role==='LECTURER'){
                if(val('department')===''||strlen(val('department'))>120||strlen(val('officeBuilding'))>100||strlen(val('officeFloor'))>50||strlen(val('roomNumber'))>50||strlen(val('locationDetails'))>255) fail('Check the department and office fields.');
                run('UPDATE lecturer SET department=?,officeBuilding=?,officeFloor=?,roomNumber=?,locationDetails=? WHERE userID=?',[val('department'),val('officeBuilding'),val('officeFloor'),val('roomNumber'),val('locationDetails'),$uid]);
            } else {
                if(val('program')===''||strlen(val('program'))>120||num('yearOfStudy')<1||num('yearOfStudy')>8||strlen(val('subjects'))>4000) fail('Check your academic details.');
                run('UPDATE student SET program=?,yearOfStudy=?,subjects=? WHERE userID=?',[val('program'),num('yearOfStudy'),val('subjects'),$uid]);
            }
            run('UPDATE user SET name=?,email=? WHERE userID=?',[$name,$email,$uid]); $_SESSION['name']=$name; $_SESSION['email']=$email; $message='Profile updated.'; break;
        case 'schedule_add':
            require_role('STUDENT'); lock_student($uid); $course=val('courseCode'); $day=val('dayOfWeek'); $start=timeval(val('startTime')); $end=timeval(val('endTime'));
            if($course===''||strlen($course)>50||!in_array($day,['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'],true)||$start>=$end) fail('Enter a valid course, weekday and time.');
            run('INSERT INTO class_schedule(studentID,courseCode,dayOfWeek,startTime,endTime) VALUES(?,?,?,?,?)',[$uid,$course,$day,$start,$end]); $message='Class schedule saved.'; break;
        case 'schedule_remove':
            require_role('STUDENT'); lock_student($uid); run('DELETE FROM class_schedule WHERE scheduleID=? AND studentID=?',[num('id'),$uid]); $message='Class removed.'; break;
        case 'checkin':
            $b=my_booking(num('bookingID')); if($b['status']!=='APPROVED'||$b['consultationType']!=='Face-to-face') fail('Check-in is for approved face-to-face consultations.');
            $now=time(); $start=strtotime($b['date'].' '.$b['startTime']); $end=strtotime($b['date'].' '.$b['endTime']);
            if($now<$start-900||$now>$end) fail('Check-in opens 15 minutes before the consultation and closes at its end.');
            $a=one('SELECT * FROM attendance_record WHERE bookingID=? ORDER BY attendanceID DESC LIMIT 1',[$b['bookingID']]);
            if($a&&(int)$a['isPresent']===1) fail('Attendance is already confirmed.');
            if($role==='STUDENT'){
                if($a) fail('Manual check-in is already awaiting confirmation.');
                run("INSERT INTO attendance_record(bookingID,checkInTime,checkInMethod,isPresent) VALUES(?,NOW(),'MANUAL_REQUEST',0)",[$b['bookingID']]); notice((int)$b['lecturerID'],'Student requests manual check-in for #'.$b['bookingID'].'.','CHECK_IN'); $message='Check-in requested. Await lecturer confirmation.';
            } else {
                if($a) run("UPDATE attendance_record SET checkInTime=NOW(),checkInMethod='MANUAL',isPresent=1 WHERE attendanceID=?",[$a['attendanceID']]);
                else run("INSERT INTO attendance_record(bookingID,checkInTime,checkInMethod,isPresent) VALUES(?,NOW(),'MANUAL',1)",[$b['bookingID']]);
                notice((int)$b['studentID'],'Attendance confirmed for #'.$b['bookingID'].'.','CHECK_IN'); $message='Attendance confirmed.';
            } break;
        case 'feedback':
            require_role('STUDENT'); $b=my_booking(num('bookingID')); $rating=num('rating'); $comment=val('comment');
            if($b['status']!=='COMPLETED'||$rating<1||$rating>5||strlen($comment)>2000) fail('Only completed consultations can be rated, from 1 to 5.');
            if(one('SELECT feedbackID FROM feedback WHERE bookingID=?',[$b['bookingID']])) fail('Feedback has already been submitted.');
            run('INSERT INTO feedback(bookingID,rating,comment) VALUES(?,?,?)',[$b['bookingID'],$rating,$comment]); notice((int)$b['lecturerID'],'Feedback received for consultation #'.$b['bookingID'].'.','FEEDBACK'); $message='Feedback submitted.'; break;
        default: fail('Unknown action.');
    }
    $db->commit(); $tx=false; result(['ok'=>true,'message'=>$message]);
} catch(ClientError $e) {
    if($tx&&$db) $db->rollback(); result(['ok'=>false,'error'=>$e->getMessage()],400);
} catch(Throwable $e) {
    if($tx&&$db) $db->rollback(); error_log('Consultly API: '.$e->getMessage()); result(['ok'=>false,'error'=>'Cannot complete this request. Please refresh or check the database configuration.'],500);
}
