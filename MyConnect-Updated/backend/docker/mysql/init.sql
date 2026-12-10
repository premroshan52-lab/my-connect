CREATE DATABASE IF NOT EXISTS `myconnect_db` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE DATABASE IF NOT EXISTS `myconnect_test` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
GRANT ALL PRIVILEGES ON `myconnect_db`.* TO 'myconnect'@'%';
GRANT ALL PRIVILEGES ON `myconnect_test`.* TO 'myconnect'@'%';
FLUSH PRIVILEGES;
