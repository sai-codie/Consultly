-- Consultly profile photo migration, additive and safe to run again.
-- Select the intended Consultly database in phpMyAdmin before importing.
-- Does not modify existing users, passwords, booking records, or schedules.
CREATE TABLE IF NOT EXISTS `user_profile_photo` (
  `userID` INT(11) NOT NULL,
  `photoData` MEDIUMBLOB NOT NULL,
  `photoVersion` CHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `updatedAt` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`userID`),
  CONSTRAINT `fk_profile_photo_user` FOREIGN KEY (`userID`) REFERENCES `user` (`userID`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
