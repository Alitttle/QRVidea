-- Application DML reference, not a migration. Bind all five values in the API.
-- The existing primary key is (userid, indate); no new table/index is required.
-- Database/table identifiers are taken from TypeORM metadata at runtime.
INSERT INTO `polyv`.`space_stat`
  (`userid`, `indate`, `lmodify`, `diskspace`, `videonum`, `status`, `logintnum`)
VALUES (?, ?, ?, ?, ?, 1, 0)
ON DUPLICATE KEY UPDATE
  `diskspace` = IFNULL(`diskspace`, 0) + VALUES(`diskspace`),
  `videonum` = IFNULL(`videonum`, 0) + VALUES(`videonum`),
  `lmodify` = VALUES(`lmodify`);
