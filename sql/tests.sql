-- =====================================================
-- tests.sql — Demos & Automated Constraint Tests
--
-- Run AFTER sql/schema_eer.sql (and before website_addon.sql,
-- since it uses the base sample IDs 1..7). Every test rolls back
-- its own changes so sample data stays clean.
--
--   mysql -u root -p < sql/schema_eer.sql
--   mysql -u root -p < sql/tests.sql
-- =====================================================

USE hospital_db;

DELIMITER $$

DROP PROCEDURE IF EXISTS sp_expect_error $$
CREATE PROCEDURE sp_expect_error (IN p_label VARCHAR(100), IN p_sql TEXT)
BEGIN
    DECLARE v_msg TEXT DEFAULT NULL;
    DECLARE CONTINUE HANDLER FOR SQLEXCEPTION GET DIAGNOSTICS CONDITION 1 v_msg = MESSAGE_TEXT;
    START TRANSACTION;
        SET @test_sql = p_sql;
        PREPARE test_stmt FROM @test_sql;
        IF v_msg IS NULL THEN
            EXECUTE test_stmt;
            DEALLOCATE PREPARE test_stmt;
        END IF;
    ROLLBACK;
    SELECT p_label AS rule_tested, IFNULL(CONCAT('OK - rejected: ', v_msg), 'FAIL - accepted') AS result;
END $$

DELIMITER ;

-- A) Transactional procedures (demo + rollback cleanup)
CALL sp_hire_employee('Test Nurse', 1, 'MEDICAL', 'Nursing', @test_emp);
SELECT emp_id, full_name, emp_type FROM employee WHERE emp_id = @test_emp;
DELETE FROM employee WHERE emp_id = @test_emp;

CALL sp_transfer_stock(1, 2, 1, 25);
CALL sp_transfer_stock(2, 1, 1, 25);

-- B) SAVEPOINT demo (rolled back at end so sample data stays clean)
START TRANSACTION;
    INSERT INTO visitor (name) VALUES ('Tariq Al-Harbi');
    SAVEPOINT sp1;
    UPDATE warehouse_stock SET quantity = quantity + 100 WHERE warehouse_id = 1 AND med_id = 1;
    ROLLBACK TO SAVEPOINT sp1;
ROLLBACK;

-- C) CASCADE demo
START TRANSACTION;
    INSERT INTO patient (full_name, patient_type) VALUES ('Cascade Test', 'CRITICAL');
    SET @p = LAST_INSERT_ID();
    INSERT INTO critical_patient VALUES (@p, 'ICU-99');
    INSERT INTO visit VALUES (@p, 1, '2026-11-20 18:00:00', 'APPROVED', 2);
    INSERT INTO treatment VALUES (2, @p, '2026-11-20');
    DELETE FROM patient WHERE patient_id = @p;
    SELECT (SELECT COUNT(*) FROM critical_patient WHERE patient_id = @p)
         + (SELECT COUNT(*) FROM visit            WHERE patient_id = @p)
         + (SELECT COUNT(*) FROM treatment        WHERE patient_id = @p) AS rows_left_after_cascade;
ROLLBACK;

-- D) Automated Trigger & Constraint Tests
CALL sp_expect_error('Unapproved critical visit',          'INSERT INTO visit (patient_id, visitor_id, visit_time) VALUES (1, 2, NOW())');
CALL sp_expect_error('Un-approving a critical visit',      'UPDATE visit SET approval = ''PENDING'', approved_by = NULL WHERE patient_id = 1');
CALL sp_expect_error('Non-medical approver',               'INSERT INTO visit VALUES (1, 2, NOW(), ''APPROVED'', 3)');
CALL sp_expect_error('Deleting an approver (RESTRICT)',    'DELETE FROM medical_staff WHERE emp_id = 2');
CALL sp_expect_error('Wrong employee subtype (Disjoint)',  'INSERT INTO medical_staff VALUES (3, ''Pharmacy'')');
CALL sp_expect_error('Over-dispensing medication',         'INSERT INTO dispense (pharmacy_id, patient_id, med_id, quantity) VALUES (1, 2, 3, 1000)');
CALL sp_expect_error('Deleting hospital with depts',       'DELETE FROM hospital WHERE hospital_id = 1');

-- E) Views
SELECT * FROM v_org_chart;
SELECT * FROM v_patient_overview;
SELECT * FROM v_pharmacy_inventory;

DROP PROCEDURE IF EXISTS sp_expect_error;
