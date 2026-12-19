-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Dec 19, 2026 at 11:38 AM
-- Server version: 10.11.16-MariaDB
-- PHP Version: 8.4.27

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `consultly`
--

-- --------------------------------------------------------

--
-- Table structure for table `attendance_record`
--

CREATE TABLE `attendance_record` (
  `attendanceID` int(11) NOT NULL,
  `bookingID` int(11) NOT NULL,
  `checkInTime` datetime DEFAULT NULL,
  `checkInMethod` varchar(50) DEFAULT NULL,
  `qrCodeData` varchar(255) DEFAULT NULL,
  `isPresent` tinyint(1) DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `booking`
--

CREATE TABLE `booking` (
  `bookingID` int(11) NOT NULL,
  `studentID` int(11) NOT NULL,
  `slotID` int(11) NOT NULL,
  `bookingDate` datetime DEFAULT current_timestamp(),
  `reason` text DEFAULT NULL,
  `consultationType` varchar(50) DEFAULT NULL,
  `status` varchar(30) DEFAULT 'PENDING',
  `cancelReason` text DEFAULT NULL,
  `proposedDate` date DEFAULT NULL,
  `proposedTime` time DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `calendar_integration`
--

CREATE TABLE `calendar_integration` (
  `calendarEventID` int(11) NOT NULL,
  `bookingID` int(11) NOT NULL,
  `icsFileContent` longtext DEFAULT NULL,
  `syncedAt` datetime DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `class_schedule`
--

CREATE TABLE `class_schedule` (
  `scheduleID` int(11) NOT NULL,
  `studentID` int(11) NOT NULL,
  `courseCode` varchar(50) NOT NULL,
  `dayOfWeek` varchar(20) NOT NULL,
  `startTime` time NOT NULL,
  `endTime` time NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `consultation_agenda`
--

CREATE TABLE `consultation_agenda` (
  `agendaID` int(11) NOT NULL,
  `bookingID` int(11) NOT NULL,
  `studentQuestion` text DEFAULT NULL,
  `lecturerResponse` text DEFAULT NULL,
  `preparationInstructions` text DEFAULT NULL,
  `materialLink` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `feedback`
--

CREATE TABLE `feedback` (
  `feedbackID` int(11) NOT NULL,
  `bookingID` int(11) NOT NULL,
  `rating` int(11) DEFAULT NULL,
  `comment` text DEFAULT NULL,
  `submittedAt` datetime DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `lecturer`
--

CREATE TABLE `lecturer` (
  `userID` int(11) NOT NULL,
  `staffID` varchar(50) NOT NULL,
  `department` varchar(120) NOT NULL,
  `officeBuilding` varchar(100) DEFAULT NULL,
  `officeFloor` varchar(50) DEFAULT NULL,
  `roomNumber` varchar(50) DEFAULT NULL,
  `locationDetails` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `lecturer`
--

INSERT INTO `lecturer` (`userID`, `staffID`, `department`, `officeBuilding`, `officeFloor`, `roomNumber`, `locationDetails`) VALUES
(4, 'STF101', 'School of Computing', 'SOC Building', 'Level 2', 'B2-04', 'Near main corridor'),
(5, 'STF102', 'School of Computing', 'SOC Building', 'Level 3', 'B3-11', 'Opposite meeting room'),
(6, 'STF103', 'School of Computing', 'SOC Building', 'Level 2', 'B2-18', 'Beside faculty lounge'),
(7, 'STF104', 'School of Computing', 'SOC Building', 'Level 2', 'B2-10', 'Near staircase'),
(8, 'STF105', 'School of Computing', 'SOC Building', 'Level 3', 'B3-05', 'Opposite computer lab'),
(9, 'STF106', 'School of Computing', 'SOC Building', 'Level 2', 'B2-22', 'Beside elevator'),
(10, 'STF107', 'School of Computing', 'SOC Building', 'Level 3', 'B3-15', 'Near pantry');

-- --------------------------------------------------------

--
-- Table structure for table `lecturer_unavailability`
--

CREATE TABLE `lecturer_unavailability` (
  `unavailabilityID` int(11) NOT NULL,
  `lecturerID` int(11) NOT NULL,
  `startDate` date NOT NULL,
  `endDate` date NOT NULL,
  `reason` text DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `notification`
--

CREATE TABLE `notification` (
  `notificationID` int(11) NOT NULL,
  `userID` int(11) NOT NULL,
  `message` text NOT NULL,
  `type` varchar(50) DEFAULT NULL,
  `isRead` tinyint(1) DEFAULT 0,
  `createdAt` datetime DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `slot`
--

CREATE TABLE `slot` (
  `slotID` int(11) NOT NULL,
  `lecturerID` int(11) NOT NULL,
  `date` date NOT NULL,
  `startTime` time NOT NULL,
  `endTime` time NOT NULL,
  `consultationType` varchar(50) DEFAULT NULL,
  `meetingLink` varchar(255) DEFAULT NULL,
  `status` varchar(30) DEFAULT 'AVAILABLE'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Table structure for table `student`
--

CREATE TABLE `student` (
  `userID` int(11) NOT NULL,
  `matricNo` varchar(50) NOT NULL,
  `program` varchar(120) NOT NULL,
  `yearOfStudy` int(11) NOT NULL,
  `subjects` text DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `student`
--

INSERT INTO `student` (`userID`, `matricNo`, `program`, `yearOfStudy`, `subjects`) VALUES
(1, '311599', 'B.IT Software Engineering', 2, 'STIDK2024, STIDK2014, STIJK2014, SCCVK2013, STIWK2014'),
(2, '311528', 'B.IT Software Engineering', 2, 'STIDK2024, STIDK2014, STIJK2014, SCCVK2013, STIWK2014'),
(3, '312120', 'B.IT Software Engineering', 2, 'STIDK2024, STIDK2014, STIJK2014, SCCVK2013, STIWK2014');

-- --------------------------------------------------------

--
-- Table structure for table `user`
--

CREATE TABLE `user` (
  `userID` int(11) NOT NULL,
  `name` varchar(120) NOT NULL,
  `email` varchar(150) NOT NULL,
  `password` varchar(255) NOT NULL,
  `role` enum('STUDENT','LECTURER') NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Dumping data for table `user`
--

INSERT INTO `user` (`userID`, `name`, `email`, `password`, `role`) VALUES
(1, 'Nuraini Binti Mohamad Yusoff', 'aini@student.uum.edu.my', 'aini123', 'STUDENT'),
(2, 'Nuralieya Izzati Binti Noorhisham', 'alieya@student.uum.edu.my', 'alieya123', 'STUDENT'),
(3, 'Saiyidah Nasuha Binti Mohd Khuzaili', 'saiyidah@student.uum.edu.my', 'saiyidah123', 'STUDENT'),
(4, 'Dr. Aisha Rahman', 'aisha.rahman@uum.edu.my', 'lect123', 'LECTURER'),
(5, 'Mr. Daniel Lim', 'daniel.lim@uum.edu.my', 'lect123', 'LECTURER'),
(6, 'Prof. Madya Dr. Mazni Binti Omar', 'mazni@uum.edu.my', 'lect123', 'LECTURER'),
(7, 'Jasni Bin Ahmad', 'jasni@uum.edu.my', 'lect123', 'LECTURER'),
(8, 'Prof. Madya Ts. Dr. Nur Hani Binti Zulkifli Abai', 'nurhani@uum.edu.my', 'lect123', 'LECTURER'),
(9, 'Prof. Madya Dr. Mazida Binti Ahmad', 'mazida@uum.edu.my', 'lect123', 'LECTURER'),
(10, 'Dr. Khuzairi bin Mohd Zaini', 'khuzairi@uum.edu.my', 'lect123', 'LECTURER');

-- --------------------------------------------------------

--
-- Table structure for table `waiting_list`
--

CREATE TABLE `waiting_list` (
  `waitingListID` int(11) NOT NULL,
  `studentID` int(11) NOT NULL,
  `slotID` int(11) NOT NULL,
  `joinedAt` datetime DEFAULT current_timestamp(),
  `status` varchar(30) DEFAULT 'WAITING'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Indexes for dumped tables
--

--
-- Indexes for table `attendance_record`
--
ALTER TABLE `attendance_record`
  ADD PRIMARY KEY (`attendanceID`),
  ADD KEY `fk_attendance_booking` (`bookingID`);

--
-- Indexes for table `booking`
--
ALTER TABLE `booking`
  ADD PRIMARY KEY (`bookingID`),
  ADD KEY `fk_booking_student` (`studentID`),
  ADD KEY `fk_booking_slot` (`slotID`);

--
-- Indexes for table `calendar_integration`
--
ALTER TABLE `calendar_integration`
  ADD PRIMARY KEY (`calendarEventID`),
  ADD KEY `fk_calendar_booking` (`bookingID`);

--
-- Indexes for table `class_schedule`
--
ALTER TABLE `class_schedule`
  ADD PRIMARY KEY (`scheduleID`),
  ADD KEY `fk_schedule_student` (`studentID`);

--
-- Indexes for table `consultation_agenda`
--
ALTER TABLE `consultation_agenda`
  ADD PRIMARY KEY (`agendaID`),
  ADD KEY `fk_agenda_booking` (`bookingID`);

--
-- Indexes for table `feedback`
--
ALTER TABLE `feedback`
  ADD PRIMARY KEY (`feedbackID`),
  ADD KEY `fk_feedback_booking` (`bookingID`);

--
-- Indexes for table `lecturer`
--
ALTER TABLE `lecturer`
  ADD PRIMARY KEY (`userID`),
  ADD UNIQUE KEY `staffID` (`staffID`);

--
-- Indexes for table `lecturer_unavailability`
--
ALTER TABLE `lecturer_unavailability`
  ADD PRIMARY KEY (`unavailabilityID`),
  ADD KEY `fk_unavail_lecturer` (`lecturerID`);

--
-- Indexes for table `notification`
--
ALTER TABLE `notification`
  ADD PRIMARY KEY (`notificationID`),
  ADD KEY `fk_notification_user` (`userID`);

--
-- Indexes for table `slot`
--
ALTER TABLE `slot`
  ADD PRIMARY KEY (`slotID`),
  ADD KEY `fk_slot_lecturer` (`lecturerID`);

--
-- Indexes for table `student`
--
ALTER TABLE `student`
  ADD PRIMARY KEY (`userID`),
  ADD UNIQUE KEY `matricNo` (`matricNo`);

--
-- Indexes for table `user`
--
ALTER TABLE `user`
  ADD PRIMARY KEY (`userID`),
  ADD UNIQUE KEY `email` (`email`);

--
-- Indexes for table `waiting_list`
--
ALTER TABLE `waiting_list`
  ADD PRIMARY KEY (`waitingListID`),
  ADD KEY `fk_waitlist_student` (`studentID`),
  ADD KEY `fk_waitlist_slot` (`slotID`);

--
-- AUTO_INCREMENT for dumped tables
--

--
-- AUTO_INCREMENT for table `attendance_record`
--
ALTER TABLE `attendance_record`
  MODIFY `attendanceID` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `booking`
--
ALTER TABLE `booking`
  MODIFY `bookingID` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `calendar_integration`
--
ALTER TABLE `calendar_integration`
  MODIFY `calendarEventID` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `class_schedule`
--
ALTER TABLE `class_schedule`
  MODIFY `scheduleID` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `consultation_agenda`
--
ALTER TABLE `consultation_agenda`
  MODIFY `agendaID` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `feedback`
--
ALTER TABLE `feedback`
  MODIFY `feedbackID` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `lecturer_unavailability`
--
ALTER TABLE `lecturer_unavailability`
  MODIFY `unavailabilityID` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `notification`
--
ALTER TABLE `notification`
  MODIFY `notificationID` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `slot`
--
ALTER TABLE `slot`
  MODIFY `slotID` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT for table `user`
--
ALTER TABLE `user`
  MODIFY `userID` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=11;

--
-- AUTO_INCREMENT for table `waiting_list`
--
ALTER TABLE `waiting_list`
  MODIFY `waitingListID` int(11) NOT NULL AUTO_INCREMENT;

--
-- Constraints for dumped tables
--

--
-- Constraints for table `attendance_record`
--
ALTER TABLE `attendance_record`
  ADD CONSTRAINT `fk_attendance_booking` FOREIGN KEY (`bookingID`) REFERENCES `booking` (`bookingID`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `booking`
--
ALTER TABLE `booking`
  ADD CONSTRAINT `fk_booking_slot` FOREIGN KEY (`slotID`) REFERENCES `slot` (`slotID`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_booking_student` FOREIGN KEY (`studentID`) REFERENCES `student` (`userID`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `calendar_integration`
--
ALTER TABLE `calendar_integration`
  ADD CONSTRAINT `fk_calendar_booking` FOREIGN KEY (`bookingID`) REFERENCES `booking` (`bookingID`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `class_schedule`
--
ALTER TABLE `class_schedule`
  ADD CONSTRAINT `fk_schedule_student` FOREIGN KEY (`studentID`) REFERENCES `student` (`userID`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `consultation_agenda`
--
ALTER TABLE `consultation_agenda`
  ADD CONSTRAINT `fk_agenda_booking` FOREIGN KEY (`bookingID`) REFERENCES `booking` (`bookingID`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `feedback`
--
ALTER TABLE `feedback`
  ADD CONSTRAINT `fk_feedback_booking` FOREIGN KEY (`bookingID`) REFERENCES `booking` (`bookingID`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `lecturer`
--
ALTER TABLE `lecturer`
  ADD CONSTRAINT `fk_lecturer_user` FOREIGN KEY (`userID`) REFERENCES `user` (`userID`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `lecturer_unavailability`
--
ALTER TABLE `lecturer_unavailability`
  ADD CONSTRAINT `fk_unavail_lecturer` FOREIGN KEY (`lecturerID`) REFERENCES `lecturer` (`userID`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `notification`
--
ALTER TABLE `notification`
  ADD CONSTRAINT `fk_notification_user` FOREIGN KEY (`userID`) REFERENCES `user` (`userID`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `slot`
--
ALTER TABLE `slot`
  ADD CONSTRAINT `fk_slot_lecturer` FOREIGN KEY (`lecturerID`) REFERENCES `lecturer` (`userID`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `student`
--
ALTER TABLE `student`
  ADD CONSTRAINT `fk_student_user` FOREIGN KEY (`userID`) REFERENCES `user` (`userID`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `waiting_list`
--
ALTER TABLE `waiting_list`
  ADD CONSTRAINT `fk_waitlist_slot` FOREIGN KEY (`slotID`) REFERENCES `slot` (`slotID`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_waitlist_student` FOREIGN KEY (`studentID`) REFERENCES `student` (`userID`) ON DELETE CASCADE ON UPDATE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
