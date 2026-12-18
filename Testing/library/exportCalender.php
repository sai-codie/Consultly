<?php
// Ambil data dari URL (contoh: export_calendar.php?title=Thesis+check&date=20261209&start=100000&end=103000&location=Room+304)
$title    = isset($_GET['title']) ? $_GET['title'] : 'Consultly Session';
$date     = isset($_GET['date']) ? $_GET['date'] : '20261209'; // Format: YYYYMMDD
$start    = isset($_GET['start']) ? $_GET['start'] : '100000'; // Format: HHMMSS
$end      = isset($_GET['end']) ? $_GET['end'] : '103000';     // Format: HHMMSS
$location = isset($_GET['location']) ? $_GET['location'] : 'Online / Office';
$desc     = isset($_GET['desc']) ? $_GET['desc'] : 'Consultation session booked via Consultly';

// Format tarikh & masa iCalendar (Waktu Malaysia +0800)
$dtStart = $date . 'T' . $start;
$dtEnd   = $date . 'T' . $end;
$uid     = uniqid() . '@consultly.local';

// Set header supaya browser muat turun sebagai fail .ics
header('Content-Type: text/calendar; charset=utf-8');
header('Content-Disposition: attachment; filename="consultation.ics"');

echo "BEGIN:VCALENDAR\r\n";
echo "VERSION:2.0\r\n";
echo "PRODID:-//Consultly//Student Consultation Booking System//EN\r\n";
echo "CALSCALE:GREGORIAN\r\n";
echo "METHOD:PUBLISH\r\n";
echo "BEGIN:VEVENT\r\n";
echo "UID:$uid\r\n";
echo "DTSTAMP:" . gmdate('Ymd\THis\Z') . "\r\n";
echo "DTSTART;TZID=Asia/Kuala_Lumpur:$dtStart\r\n";
echo "DTEND;TZID=Asia/Kuala_Lumpur:$dtEnd\r\n";
echo "SUMMARY:$title\r\n";
echo "DESCRIPTION:$desc\r\n";
echo "LOCATION:$location\r\n";
echo "END:VEVENT\r\n";
echo "END:VCALENDAR\r\n";
exit;
?>